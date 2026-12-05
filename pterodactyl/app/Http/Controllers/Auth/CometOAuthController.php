<?php

namespace Pterodactyl\Http\Controllers\Auth;

use Illuminate\Support\Str;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Crypt;
use Pterodactyl\Models\User;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Services\Users\UserCreationService;
use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class CometOAuthController extends Controller
{
    public function __construct(
        private SettingsRepositoryInterface $settings,
        private UserCreationService $userCreationService
    ) {
    }

    /**
     * Redirect user to Google or Discord OAuth2 consent screen.
     */
    public function redirect(Request $request, string $provider): RedirectResponse
    {
        if (!in_array($provider, ['google', 'discord'], true)) {
            abort(404);
        }

        $cfg = $this->getProviderConfig($provider);
        if (!$cfg['enabled'] || empty($cfg['client_id']) || empty($cfg['client_secret'])) {
            $dest = Auth::check() ? '/account' : '/auth/login';
            return redirect($dest . '?comet_oauth_error=' . urlencode(ucfirst($provider) . ' OAuth is not configured by the panel administrator yet.'));
        }

        $state = Str::random(40);
        $intent = Auth::check() ? 'link' : 'login';

        $request->session()->put('comet_oauth_state', $state);
        $request->session()->put('comet_oauth_provider', $provider);
        $request->session()->put('comet_oauth_intent', $intent);

        $callbackUrl = url("/comet-oauth/{$provider}/callback");

        if ($provider === 'google') {
            $query = http_build_query([
                'client_id' => $cfg['client_id'],
                'redirect_uri' => $callbackUrl,
                'response_type' => 'code',
                'scope' => 'openid email profile',
                'state' => $state,
                'prompt' => 'select_account',
            ]);

            return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?' . $query);
        }

        $query = http_build_query([
            'client_id' => $cfg['client_id'],
            'redirect_uri' => $callbackUrl,
            'response_type' => 'code',
            'scope' => 'identify email',
            'state' => $state,
        ]);

        return redirect()->away('https://discord.com/api/oauth2/authorize?' . $query);
    }

    /**
     * Handle OAuth2 provider callback for login or account linking.
     */
    public function callback(Request $request, string $provider): RedirectResponse
    {
        if (!in_array($provider, ['google', 'discord'], true)) {
            abort(404);
        }

        $expectedState = (string) $request->session()->pull('comet_oauth_state', '');
        $expectedProvider = (string) $request->session()->pull('comet_oauth_provider', '');
        $intent = (string) $request->session()->pull('comet_oauth_intent', Auth::check() ? 'link' : 'login');

        $fallbackDest = ($intent === 'link' || Auth::check()) ? '/account' : '/auth/login';

        if ($request->filled('error')) {
            $errMsg = (string) $request->query('error_description', $request->query('error', 'Authorization cancelled.'));
            return redirect($fallbackDest . '?comet_oauth_error=' . urlencode($errMsg));
        }

        $state = (string) $request->query('state', '');
        $code = (string) $request->query('code', '');

        if ($expectedState === '' || $state === '' || !hash_equals($expectedState, $state) || $expectedProvider !== $provider || $code === '') {
            return redirect($fallbackDest . '?comet_oauth_error=' . urlencode('Invalid or expired OAuth state. Please try again.'));
        }

        $cfg = $this->getProviderConfig($provider);
        if (!$cfg['enabled'] || empty($cfg['client_id']) || empty($cfg['client_secret'])) {
            return redirect($fallbackDest . '?comet_oauth_error=' . urlencode(ucfirst($provider) . ' OAuth is currently disabled.'));
        }

        try {
            $profile = $this->fetchOAuthProfile($provider, $cfg['client_id'], $cfg['client_secret'], $code);
        } catch (\Throwable $e) {
            return redirect($fallbackDest . '?comet_oauth_error=' . urlencode($e->getMessage()));
        }

        if (empty($profile['verified']) || empty($profile['email'])) {
            return redirect($fallbackDest . '?comet_oauth_error=' . urlencode('Your ' . ucfirst($provider) . ' account must have a verified email address.'));
        }

        $providerId = (string) $profile['id'];
        $providerKey = "settings::comet:oauth_link:{$provider}:{$providerId}";
        $existingLinkRaw = (string) $this->settings->get($providerKey, '');
        $existingLink = $existingLinkRaw !== '' ? json_decode($existingLinkRaw, true) : null;

        // Branch A: Logged-in user linking their account from /account
        if ($intent === 'link' && Auth::check()) {
            /** @var User $currentUser */
            $currentUser = Auth::user();

            if (is_array($existingLink) && !empty($existingLink['user_id']) && (int) $existingLink['user_id'] !== (int) $currentUser->id) {
                return redirect('/account?comet_oauth_error=' . urlencode('This ' . ucfirst($provider) . ' account is already linked to another panel user.'));
            }

            $this->saveUserLink($currentUser->id, $provider, $profile);
            return redirect('/account?comet_oauth_linked=' . urlencode($provider));
        }

        // Branch B: Guest Login / Auto-Register
        $user = null;

        if (is_array($existingLink) && !empty($existingLink['user_id'])) {
            $user = User::query()->find((int) $existingLink['user_id']);
        }

        if (!$user) {
            $user = User::query()->where('email', strtolower($profile['email']))->first();
        }

        if (!$user) {
            $autoRegister = $this->settings->get('settings::comet:oauth_auto_register', '1') === '1';
            if (!$autoRegister) {
                return redirect('/auth/login?comet_oauth_error=' . urlencode('No existing panel account matches ' . $profile['email'] . '. Self-registration via OAuth is disabled.'));
            }

            $user = $this->createPanelUser($profile);
        }

        // Prevent silent bypass of 2FA-protected accounts
        if ($user->use_totp) {
            return redirect('/auth/login?comet_oauth_error=' . urlencode('This account has Two-Factor Authentication enabled. Please sign in with your password and 2FA code.'));
        }

        $this->saveUserLink($user->id, $provider, $profile);

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect('/');
    }

    /**
     * GET /comet-oauth/account — Linked OAuth summary for /account page.
     */
    public function accountStatus(): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $providers = [];

        foreach (['google', 'discord'] as $provider) {
            $cfg = $this->getProviderConfig($provider);
            $raw = (string) $this->settings->get("settings::comet:oauth_user:{$user->id}:{$provider}", '');
            $data = $raw !== '' ? json_decode($raw, true) : null;

            $providers[] = [
                'key' => $provider,
                'name' => ucfirst($provider),
                'enabled' => $cfg['enabled'] && !empty($cfg['client_id']) && !empty($cfg['client_secret']),
                'linked' => is_array($data) && !empty($data['provider_id']),
                'handle' => is_array($data) ? ($data['handle'] ?? $data['email'] ?? null) : null,
            ];
        }

        return new JsonResponse([
            'providers' => $providers,
            'user' => [
                'username' => $user->username,
                'email' => $user->email,
                'name' => trim($user->name_first . ' ' . $user->name_last),
                'root_admin' => (bool) $user->root_admin,
                'two_factor' => (bool) $user->use_totp,
                'created_at' => $user->created_at ? $user->created_at->format('M Y') : null,
            ],
        ]);
    }

    /**
     * POST /comet-oauth/{provider}/unlink — Unlink Google or Discord from logged-in user.
     */
    public function unlink(string $provider): JsonResponse
    {
        if (!in_array($provider, ['google', 'discord'], true)) {
            return new JsonResponse(['error' => 'Unsupported provider'], 404);
        }

        /** @var User $user */
        $user = Auth::user();
        $userKey = "settings::comet:oauth_user:{$user->id}:{$provider}";
        $raw = (string) $this->settings->get($userKey, '');
        $data = $raw !== '' ? json_decode($raw, true) : null;

        if (is_array($data) && !empty($data['provider_id'])) {
            $this->settings->set("settings::comet:oauth_link:{$provider}:{$data['provider_id']}", '');
        }
        $this->settings->set($userKey, '');

        return new JsonResponse(['ok' => true]);
    }

    /**
     * Step 1 of 3-step self-registration: validate email/password (+ optional reCAPTCHA) and email a 6-digit OTP.
     */
    public function sendRegistrationCode(Request $request): JsonResponse
    {
        if (Auth::check()) {
            return new JsonResponse(['error' => 'You are already signed in.'], 400);
        }

        if ($this->settings->get('settings::comet:oauth_self_register', '1') !== '1') {
            return new JsonResponse(['error' => 'Account registration is currently disabled by the administrator.'], 403);
        }

        $validated = $request->validate([
            'email' => 'required|email:rfc|max:191',
            'password' => 'required|string|min:8|max:191',
        ]);

        if (config('recaptcha.enabled') && !empty(config('recaptcha.secret_key'))) {
            $token = (string) $request->input('g-recaptcha-response', '');
            if ($token === '') {
                return new JsonResponse(['error' => 'Please complete the security verification check.'], 422);
            }
            $verify = Http::timeout(8)->asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => (string) config('recaptcha.secret_key'),
                'response' => $token,
                'remoteip' => $request->ip(),
            ]);
            if (!$verify->ok() || !$verify->json('success')) {
                return new JsonResponse(['error' => 'Security verification failed. Please try again.'], 422);
            }
        }

        $email = strtolower(trim($validated['email']));
        if (User::query()->where('email', $email)->exists()) {
            return new JsonResponse(['error' => 'An account with this email address already exists.'], 422);
        }

        $existing = $request->session()->get('comet_reg_pending');
        $resend = $request->boolean('resend');
        if ($resend && is_array($existing) && !empty($existing['email']) && ($existing['email'] === $email)) {
            if (!empty($existing['sent_at']) && (time() - (int) $existing['sent_at']) < 45) {
                $wait = 45 - (time() - (int) $existing['sent_at']);
                return new JsonResponse(['error' => "Please wait {$wait}s before requesting a new code."], 429);
            }
        } elseif (!$resend && is_array($existing) && !empty($existing['sent_at']) && (time() - (int) $existing['sent_at']) < 20 && $existing['email'] === $email) {
            $wait = 20 - (time() - (int) $existing['sent_at']);
            return new JsonResponse(['error' => "Verification email already sent. Wait {$wait}s or enter your code."], 429);
        }

        $code = (string) random_int(100000, 999999);
        $brand = (string) $this->settings->get('settings::comet:brand_text', 'COMET NODES');

        try {
            Mail::raw(
                "Your {$brand} email verification code is: {$code}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.",
                function ($msg) use ($email, $brand) {
                    $msg->to($email)->subject("{$brand} — Verification Code");
                }
            );
        } catch (\Throwable $e) {
            return new JsonResponse([
                'error' => 'Unable to send verification email. Please check panel SMTP mail configuration or sign in with Google/Discord.',
            ], 422);
        }

        $request->session()->put('comet_reg_pending', [
            'email' => $email,
            'password' => $validated['password'],
            'code_hash' => Hash::make($code),
            'sent_at' => time(),
            'expires_at' => time() + 600,
        ]);

        return new JsonResponse([
            'ok' => true,
            'email' => $email,
            'message' => "We sent a 6-digit verification code to {$email}.",
        ]);
    }

    /**
     * Step 2 of self-registration: verify 6-digit email OTP before proceeding to profile step.
     */
    public function verifyRegistrationCode(Request $request): JsonResponse
    {
        if (Auth::check()) {
            return new JsonResponse(['error' => 'You are already signed in.'], 400);
        }

        $validated = $request->validate([
            'code' => 'required|string|size:6',
        ]);

        $pending = $request->session()->get('comet_reg_pending');
        if (!is_array($pending) || empty($pending['email']) || empty($pending['code_hash'])) {
            return new JsonResponse(['error' => 'Registration session expired. Please start again.'], 422);
        }

        if (time() > (int) ($pending['expires_at'] ?? 0)) {
            $request->session()->forget('comet_reg_pending');
            return new JsonResponse(['error' => 'Verification code has expired. Please request a new code.'], 422);
        }

        if (!Hash::check(trim($validated['code']), (string) $pending['code_hash'])) {
            return new JsonResponse(['error' => 'Invalid 6-digit verification code.'], 422);
        }

        $pending['verified'] = true;
        $request->session()->put('comet_reg_pending', $pending);

        return new JsonResponse(['ok' => true, 'email' => $pending['email']]);
    }

    /**
     * Step 3 of self-registration: complete profile details and create real Pterodactyl account.
     */
    public function completeRegistration(Request $request): JsonResponse
    {
        if (Auth::check()) {
            return new JsonResponse(['error' => 'You are already signed in.'], 400);
        }

        if ($this->settings->get('settings::comet:oauth_self_register', '1') !== '1') {
            return new JsonResponse(['error' => 'Account registration is currently disabled by the administrator.'], 403);
        }

        $validated = $request->validate([
            'code' => 'required|string|size:6',
            'first_name' => 'required|string|min:1|max:60',
            'last_name' => 'required|string|min:1|max:60',
            'username' => ['required', 'string', 'min:3', 'max:40', 'regex:/^[a-zA-Z0-9._-]+$/'],
        ]);

        $pending = $request->session()->get('comet_reg_pending');
        if (!is_array($pending) || empty($pending['email']) || empty($pending['code_hash'])) {
            return new JsonResponse(['error' => 'Registration session expired. Please start again.'], 422);
        }

        if (time() > (int) ($pending['expires_at'] ?? 0)) {
            $request->session()->forget('comet_reg_pending');
            return new JsonResponse(['error' => 'Verification code has expired. Please request a new code.'], 422);
        }

        if (!Hash::check(trim($validated['code']), (string) $pending['code_hash'])) {
            return new JsonResponse(['error' => 'Invalid 6-digit verification code.'], 422);
        }

        $email = (string) $pending['email'];
        $username = trim($validated['username']);

        if (User::query()->where('email', $email)->exists()) {
            return new JsonResponse(['error' => 'An account with this email already exists.'], 422);
        }
        if (User::query()->where('username', $username)->exists()) {
            return new JsonResponse(['error' => 'That username is already taken. Please choose another.'], 422);
        }

        $user = $this->userCreationService->handle([
            'email' => $email,
            'username' => $username,
            'name_first' => trim($validated['first_name']),
            'name_last' => trim($validated['last_name']),
            'password' => (string) $pending['password'],
            'root_admin' => false,
            'language' => 'en',
        ]);

        $request->session()->forget('comet_reg_pending');
        Auth::login($user, true);
        $request->session()->regenerate();

        return new JsonResponse([
            'ok' => true,
            'redirect' => '/',
        ]);
    }

    private function fetchOAuthProfile(string $provider, string $clientId, string $clientSecret, string $code): array
    {
        $callbackUrl = url("/comet-oauth/{$provider}/callback");

        if ($provider === 'google') {
            $tokenRes = Http::timeout(10)->asForm()->post('https://oauth2.googleapis.com/token', [
                'client_id' => $clientId,
                'client_secret' => $clientSecret,
                'code' => $code,
                'redirect_uri' => $callbackUrl,
                'grant_type' => 'authorization_code',
            ]);

            if (!$tokenRes->ok() || empty($tokenRes->json('access_token'))) {
                throw new \RuntimeException('Failed to exchange Google authorization code.');
            }

            $userRes = Http::timeout(10)
                ->withToken((string) $tokenRes->json('access_token'))
                ->get('https://openidconnect.googleapis.com/v1/userinfo');

            if (!$userRes->ok() || empty($userRes->json('sub'))) {
                throw new \RuntimeException('Failed to retrieve Google user profile.');
            }

            $g = $userRes->json();
            return [
                'id' => (string) $g['sub'],
                'email' => (string) ($g['email'] ?? ''),
                'verified' => (bool) ($g['email_verified'] ?? false),
                'first_name' => (string) ($g['given_name'] ?? ''),
                'last_name' => (string) ($g['family_name'] ?? ''),
                'username_hint' => explode('@', (string) ($g['email'] ?? 'user'))[0],
                'handle' => (string) ($g['email'] ?? $g['name'] ?? 'Google User'),
            ];
        }

        // Discord OAuth2
        $tokenRes = Http::timeout(10)->asForm()->post('https://discord.com/api/oauth2/token', [
            'client_id' => $clientId,
            'client_secret' => $clientSecret,
            'grant_type' => 'authorization_code',
            'code' => $code,
            'redirect_uri' => $callbackUrl,
        ]);

        if (!$tokenRes->ok() || empty($tokenRes->json('access_token'))) {
            throw new \RuntimeException('Failed to exchange Discord authorization code.');
        }

        $userRes = Http::timeout(10)
            ->withToken((string) $tokenRes->json('access_token'))
            ->get('https://discord.com/api/users/@me');

        if (!$userRes->ok() || empty($userRes->json('id'))) {
            throw new \RuntimeException('Failed to retrieve Discord user profile.');
        }

        $d = $userRes->json();
        $display = (string) ($d['global_name'] ?? $d['username'] ?? 'Discord User');
        $parts = preg_split('/\s+/', trim($display), 2) ?: [];

        return [
            'id' => (string) $d['id'],
            'email' => (string) ($d['email'] ?? ''),
            'verified' => (bool) ($d['verified'] ?? false),
            'first_name' => $parts[0] ?? 'Discord',
            'last_name' => $parts[1] ?? 'User',
            'username_hint' => (string) ($d['username'] ?? 'discord_user'),
            'handle' => '@' . (string) ($d['username'] ?? $display),
        ];
    }

    private function createPanelUser(array $profile): User
    {
        $baseUser = preg_replace('/[^a-zA-Z0-9._-]/', '_', (string) $profile['username_hint']);
        $baseUser = trim((string) $baseUser, '._-');
        if ($baseUser === '' || strlen($baseUser) < 3) {
            $baseUser = 'comet_' . Str::lower(Str::random(5));
        }
        $baseUser = substr($baseUser, 0, 28);

        $username = $baseUser;
        $suffix = 1;
        while (User::query()->where('username', $username)->exists()) {
            $username = substr($baseUser, 0, 22) . '_' . $suffix;
            $suffix++;
        }

        $first = trim((string) $profile['first_name']) ?: 'Comet';
        $last = trim((string) $profile['last_name']) ?: 'User';

        return $this->userCreationService->handle([
            'email' => strtolower((string) $profile['email']),
            'username' => $username,
            'name_first' => substr($first, 0, 60),
            'name_last' => substr($last, 0, 60),
            'password' => Str::random(32),
            'root_admin' => false,
            'language' => 'en',
        ]);
    }

    private function saveUserLink(int $userId, string $provider, array $profile): void
    {
        $providerId = (string) $profile['id'];
        $payload = json_encode([
            'user_id' => $userId,
            'provider_id' => $providerId,
            'email' => (string) $profile['email'],
            'handle' => (string) $profile['handle'],
            'linked_at' => now()->toIso8601String(),
        ]);

        $this->settings->set("settings::comet:oauth_link:{$provider}:{$providerId}", $payload);
        $this->settings->set("settings::comet:oauth_user:{$userId}:{$provider}", $payload);
    }

    private function getProviderConfig(string $provider): array
    {
        $enabled = $this->settings->get("settings::comet:oauth_{$provider}_enabled", '0') === '1';
        $clientId = trim((string) $this->settings->get("settings::comet:oauth_{$provider}_client_id", ''));
        $encSecret = (string) $this->settings->get("settings::comet:oauth_{$provider}_client_secret", '');

        $clientSecret = '';
        if ($encSecret !== '') {
            try {
                $clientSecret = Crypt::decryptString($encSecret);
            } catch (\Throwable $e) {
                $clientSecret = '';
            }
        }

        return [
            'enabled' => $enabled,
            'client_id' => $clientId,
            'client_secret' => $clientSecret,
        ];
    }
}
