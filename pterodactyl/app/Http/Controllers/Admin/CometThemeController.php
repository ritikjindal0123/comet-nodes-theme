<?php

namespace Pterodactyl\Http\Controllers\Admin;

use Illuminate\View\View;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\File;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class CometThemeController extends Controller
{
    public const DEFAULTS = [
        'comet:brand_text' => 'COMET NODES',
        'comet:logo_mode' => 'default_glyph', // default_glyph | custom_image | text_only
        'comet:logo_url' => '',
        'comet:favicon_url' => '',
        'comet:loader_enabled' => '1',
        'comet:accent_color' => '#38bdf8',
        'comet:egg_banners' => '{}',
    ];

    public function __construct(private SettingsRepositoryInterface $settings)
    {
    }

    public function index(): View
    {
        return view('admin.comet.index', [
            'comet' => $this->getConfigArray(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'brand_text' => 'required|string|max:48',
            'logo_mode' => 'required|string|in:default_glyph,custom_image,text_only',
            'logo_url' => 'nullable|string|max:500',
            'favicon_url' => 'nullable|string|max:500',
            'loader_enabled' => 'nullable|boolean',
            'accent_color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'egg_banners' => 'nullable|string|max:12000',
            'logo_file' => 'nullable|file|mimes:png,jpg,jpeg,svg,webp|max:2048',
            'favicon_file' => 'nullable|file|mimes:ico,png,svg,webp|max:1024',
        ]);

        $uploadDir = public_path('themes/comet/uploads');
        if (!File::isDirectory($uploadDir)) {
            File::makeDirectory($uploadDir, 0755, true);
        }

        $logoUrl = trim((string) ($validated['logo_url'] ?? ''));
        if ($request->hasFile('logo_file')) {
            $file = $request->file('logo_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = 'brand-logo-' . time() . '.' . $ext;
            $file->move($uploadDir, $filename);
            $logoUrl = '/themes/comet/uploads/' . $filename;
        }

        $faviconUrl = trim((string) ($validated['favicon_url'] ?? ''));
        if ($request->hasFile('favicon_file')) {
            $file = $request->file('favicon_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = 'favicon-' . time() . '.' . $ext;
            $file->move($uploadDir, $filename);
            $faviconUrl = '/themes/comet/uploads/' . $filename;
        }

        $bannersJson = trim((string) ($validated['egg_banners'] ?? '{}'));
        if ($bannersJson === '' || json_decode($bannersJson, true) === null) {
            $bannersJson = '{}';
        }

        $this->settings->set('settings::comet:brand_text', $validated['brand_text']);
        $this->settings->set('settings::comet:logo_mode', $logoUrl !== '' && $request->hasFile('logo_file') ? 'custom_image' : $validated['logo_mode']);
        $this->settings->set('settings::comet:logo_url', $logoUrl);
        $this->settings->set('settings::comet:favicon_url', $faviconUrl);
        $this->settings->set('settings::comet:loader_enabled', $request->boolean('loader_enabled') ? '1' : '0');
        $this->settings->set('settings::comet:accent_color', $validated['accent_color'] ?? '#38bdf8');
        $this->settings->set('settings::comet:egg_banners', $bannersJson);

        return redirect()->route('admin.comet')->with('success', 'Comet Nodes branding & favicon updated across the entire panel.');
    }

    public function reset(): RedirectResponse
    {
        foreach (self::DEFAULTS as $k => $v) {
            $this->settings->set('settings::' . $k, $v);
        }

        return redirect()->route('admin.comet')->with('success', 'Comet theme branding reset to defaults.');
    }

    public function getConfigArray(): array
    {
        return [
            'brand_text' => (string) $this->settings->get('settings::comet:brand_text', self::DEFAULTS['comet:brand_text']),
            'logo_mode' => (string) $this->settings->get('settings::comet:logo_mode', self::DEFAULTS['comet:logo_mode']),
            'logo_url' => (string) $this->settings->get('settings::comet:logo_url', ''),
            'favicon_url' => (string) $this->settings->get('settings::comet:favicon_url', ''),
            'loader_enabled' => $this->settings->get('settings::comet:loader_enabled', '1') === '1',
            'accent_color' => (string) $this->settings->get('settings::comet:accent_color', '#38bdf8'),
            'egg_banners' => json_decode((string) $this->settings->get('settings::comet:egg_banners', '{}'), true) ?: [],
        ];
    }
}
