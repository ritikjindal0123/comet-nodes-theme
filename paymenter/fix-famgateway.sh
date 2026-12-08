#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Fix FamGateway Paymenter Extension (Restores Missing FamGatewayClient Class,
# Merges verifyPaymentStatus(), and Fixes Livewire Modal Redirect)
# Usage: sudo bash fix-famgateway.sh [/var/www/paymenter]
# ==============================================================================

PAY_DIR="${1:-/var/www/paymenter}"
FG_DIR="${PAY_DIR}/extensions/Gateways/FamGateway"

if [[ ! -d "${FG_DIR}" ]]; then
    echo "[ERROR] FamGateway extension not found at: ${FG_DIR}"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

mkdir -p "${FG_DIR}/Includes" "${FG_DIR}/views"

if [[ -f "${FG_DIR}/FamGateway.php" && ! -f "${FG_DIR}/FamGateway.php.bak" ]]; then
    cp -a "${FG_DIR}/FamGateway.php" "${FG_DIR}/FamGateway.php.bak"
fi
if [[ -f "${FG_DIR}/Includes/FamGatewayClient.php" && ! -f "${FG_DIR}/Includes/FamGatewayClient.php.bak" ]]; then
    cp -a "${FG_DIR}/Includes/FamGatewayClient.php" "${FG_DIR}/Includes/FamGatewayClient.php.bak"
fi

# 1. Restore the real FamGatewayClient class (upstream repo accidentally overwrote it with FamGateway.php)
cat << 'PHPCLIENT' > "${FG_DIR}/Includes/FamGatewayClient.php"
<?php

namespace Paymenter\Extensions\Gateways\FamGateway\Includes;

class FamGatewayClient
{
    private $apiKey;
    private $baseUrl = 'https://famgateway.in';

    public function __construct($apiKey)
    {
        if (empty($apiKey) || !is_string($apiKey)) {
            throw new \InvalidArgumentException('A valid FamGateway API Key string is required.');
        }
        $this->apiKey = trim($apiKey);
    }

    private function makeRequest($url)
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 15,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_USERAGENT => 'FamGateway-PHP-SDK/2.0',
                CURLOPT_HTTPHEADER => ['Accept: application/json'],
            ]);
            $response = curl_exec($ch);
            $curlErr = curl_error($ch);
            curl_close($ch);
            if ($response !== false) {
                return $response;
            }
            if ($curlErr) {
                throw new \Exception('FamGateway cURL Error: ' . $curlErr);
            }
        }

        $ctx = stream_context_create([
            'http' => [
                'timeout' => 15,
                'header' => "User-Agent: FamGateway-PHP-SDK/2.0\r\nAccept: application/json\r\n",
            ],
        ]);
        $response = @file_get_contents($url, false, $ctx);
        if ($response === false) {
            throw new \Exception('FamGateway Error: Failed to connect to API server.');
        }

        return $response;
    }

    public function createOrder($amount, $params = [])
    {
        $query = [
            'api_key' => $this->apiKey,
            'amount' => (string) $amount,
        ];
        foreach (['redirect_url', 'webhook_url', 'customer_name', 'customer_email', 'customer_phone'] as $key) {
            if (!empty($params[$key])) {
                $query[$key] = $params[$key];
            }
        }

        $url = $this->baseUrl . '/api/qr.php?' . http_build_query($query);
        $response = $this->makeRequest($url);

        $data = json_decode($response, true);
        if (isset($data['status']) && $data['status'] === 'success' && !empty($data['data'])) {
            return $data['data'];
        }

        throw new \Exception('FamGateway Error: ' . ($data['message'] ?? 'Unknown API error'));
    }

    public function getOrderStatus($orderId)
    {
        if (empty($orderId)) {
            throw new \InvalidArgumentException('Order ID is required to fetch status.');
        }

        $url = $this->baseUrl . '/api/verify-order.php?' . http_build_query([
            'api_key' => $this->apiKey,
            'order_id' => trim($orderId),
        ]);
        $response = $this->makeRequest($url);

        return json_decode($response, true) ?? [];
    }

    public function verifyWebhook($rawPostData, $signature)
    {
        if (!$rawPostData || !$signature) {
            return false;
        }

        $expectedSignature = hash_hmac('sha256', $rawPostData, $this->apiKey);

        if (hash_equals($expectedSignature, trim($signature))) {
            return json_decode($rawPostData, true);
        }

        return false;
    }
}
PHPCLIENT

# 2. Write complete FamGateway.php with native redirect + callback verification
cat << 'PHPGATEWAY' > "${FG_DIR}/FamGateway.php"
<?php

namespace Paymenter\Extensions\Gateways\FamGateway;

use App\Classes\Extension\Gateway;
use App\Helpers\ExtensionHelper;
use App\Models\Invoice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\View;
use Paymenter\Extensions\Gateways\FamGateway\Includes\FamGatewayClient;

const FAMGATEWAY_ORDER_TTL_SECONDS = 3600;

class FamGateway extends Gateway
{
    public function boot()
    {
        require __DIR__ . '/routes/web.php';
        View::addNamespace('extensions.gateways.famgateway', __DIR__ . '/views');
    }

    public function getConfig($values = [])
    {
        return [
            [
                'name' => 'api_key',
                'label' => 'API Key',
                'description' => 'Your FamGateway Secret API Key (sk_live_...) from https://famgateway.in/dashboard.php',
                'type' => 'text',
                'required' => true,
            ],
        ];
    }

    public function canUseGateway($total, $currency, $type, $items = [])
    {
        return strtoupper((string) $currency) === 'INR' && (float) $total > 0;
    }

    public function pay($invoice, $total)
    {
        if (strtoupper((string) $invoice->currency_code) !== 'INR') {
            return view('extensions.gateways.famgateway::error', [
                'error' => 'The product currency code must be "INR" to make payments with FamGateway!',
            ]);
        }

        $apiKey = $this->config('api_key');
        if (empty($apiKey)) {
            return view('extensions.gateways.famgateway::error', [
                'error' => 'FamGateway API Key is not configured in Admin -> Extensions -> Gateways -> FamGateway.',
            ]);
        }

        try {
            $client = new FamGatewayClient($apiKey);

            $params = [
                'redirect_url' => route('extensions.gateways.famgateway.callback', ['invoiceId' => $invoice->id]),
                'webhook_url' => route('extensions.gateways.famgateway.webhook', ['invoiceId' => $invoice->id]),
            ];

            if (!empty($invoice->user)) {
                if (!empty($invoice->user->name)) {
                    $params['customer_name'] = $invoice->user->name;
                }
                if (!empty($invoice->user->email)) {
                    $params['customer_email'] = $invoice->user->email;
                }
            }

            $order = $client->createOrder($total, $params);

            if (!empty($order['order_id'])) {
                Cache::put(
                    'famgateway_order:' . $invoice->id,
                    $order['order_id'],
                    now()->addSeconds(FAMGATEWAY_ORDER_TTL_SECONDS)
                );
            }

            if (!empty($order['checkout_url'])) {
                return $order['checkout_url'];
            }

            return view('extensions.gateways.famgateway::pay', [
                'checkoutUrl' => $order['checkout_url'] ?? null,
                'qrUrl' => $order['qr_url'] ?? null,
                'upiIntent' => $order['upi_intent'] ?? null,
                'orderId' => $order['order_id'] ?? null,
                'invoiceId' => $invoice->id,
            ]);
        } catch (\Throwable $e) {
            Log::error('FamGateway pay error on invoice ' . $invoice->id . ': ' . $e->getMessage());

            return view('extensions.gateways.famgateway::error', [
                'error' => 'Failed to create order: ' . $e->getMessage(),
            ]);
        }
    }

    public function webhook(Request $request, $invoiceId)
    {
        $content = $request->getContent();
        $signature = $request->header('X-FamGateway-Signature');
        $apiKey = $this->config('api_key');

        $client = new FamGatewayClient($apiKey);
        $data = $client->verifyWebhook($content, $signature);

        if ($data === false) {
            return response('Signature verification failed', 401);
        }

        $event = $data['event'] ?? ($data['status'] ?? null);
        $amount = $data['amount'] ?? null;
        $transactionId = $data['transaction_id'] ?? ($data['utr'] ?? null);

        if ($event === 'payment.success' || $event === 'success') {
            if (!$this->invoiceAlreadyPaid($invoiceId)) {
                ExtensionHelper::addPayment($invoiceId, 'FamGateway', $amount, null, $transactionId);
            }
            Cache::forget('famgateway_order:' . $invoiceId);
        }

        return response('Webhook received and processed successfully');
    }

    public function verifyPaymentStatus($invoiceId)
    {
        if ($this->invoiceAlreadyPaid($invoiceId)) {
            return;
        }

        $orderId = Cache::get('famgateway_order:' . $invoiceId);
        if (empty($orderId)) {
            return;
        }

        $apiKey = $this->config('api_key');

        try {
            $client = new FamGatewayClient($apiKey);
            $status = $client->getOrderStatus($orderId);
        } catch (\Throwable $e) {
            Log::warning('FamGateway: status check failed for invoice ' . $invoiceId . ': ' . $e->getMessage());
            return;
        }

        $state = strtolower((string) ($status['status'] ?? ''));

        if (in_array($state, ['success', 'paid', 'completed'], true)) {
            $amount = $status['amount'] ?? null;
            $transactionId = $status['transaction_id'] ?? ($status['utr'] ?? null);
            ExtensionHelper::addPayment($invoiceId, 'FamGateway', $amount, null, $transactionId);
            Cache::forget('famgateway_order:' . $invoiceId);
        }
    }

    protected function invoiceAlreadyPaid($invoiceId): bool
    {
        try {
            $invoice = Invoice::find($invoiceId);
            if (!$invoice) {
                return false;
            }
            return in_array(strtolower((string) $invoice->status), ['paid', 'completed'], true);
        } catch (\Throwable $e) {
            return false;
        }
    }
}
PHPGATEWAY

# 3. Clean Obsidian modal views (no nested <body> or Livewire-only @script)
cat << 'BLADE_PAY' > "${FG_DIR}/views/pay.blade.php"
<div class="flex flex-col items-center gap-4 p-4 text-center"
    @if(!empty($checkoutUrl))
        x-data x-init="setTimeout(() => { window.location.assign(@js($checkoutUrl)); }, 80)"
    @endif
>
    <div class="text-sm font-semibold text-white">
        Redirecting you to FamGateway to complete your payment...
    </div>

    @if (!empty($qrUrl))
        <div class="p-3 rounded-2xl bg-white inline-block">
            <img src="{{ $qrUrl }}" alt="Scan to pay with UPI" class="w-44 h-44 object-contain" />
        </div>
        <p class="text-xs text-slate-400">Scan this QR code with any UPI app to pay securely</p>
    @endif

    @if (!empty($checkoutUrl))
        <a href="{{ $checkoutUrl }}"
            class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-300 text-[#06111c] font-bold text-xs hover:bg-sky-200 transition">
            <span>Continue to FamGateway</span>
        </a>
    @endif

    @if (!empty($upiIntent))
        <a href="{{ $upiIntent }}"
            class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#232a38] bg-[#141821] text-slate-200 text-xs font-semibold hover:border-sky-400/50 transition">
            <span>Open UPI App</span>
        </a>
    @endif
</div>
BLADE_PAY

cat << 'BLADE_ERR' > "${FG_DIR}/views/error.blade.php"
<div class="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 text-xs text-rose-300 text-center">
    {{ $error ?? 'Unable to initialize FamGateway payment.' }}
</div>
BLADE_ERR

"${PHP_BIN}" -l "${FG_DIR}/Includes/FamGatewayClient.php"
"${PHP_BIN}" -l "${FG_DIR}/FamGateway.php"
chown -R www-data:www-data "${FG_DIR}" 2>/dev/null || true
chmod -R 755 "${FG_DIR}" 2>/dev/null || true
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear && "${PHP_BIN}" artisan route:clear)

echo "[DONE] FamGatewayClient restored, FamGateway.php updated, and redirect fixed!"
