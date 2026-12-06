#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Fix FamGateway Paymenter Extension Redirect & Livewire Modal Compatibility
# Usage: sudo bash fix-famgateway.sh [/var/www/paymenter]
# ==============================================================================

PAY_DIR="${1:-/var/www/paymenter}"
FG_DIR="${PAY_DIR}/extensions/Gateways/FamGateway"

if [[ ! -f "${FG_DIR}/FamGateway.php" ]]; then
    echo "[ERROR] FamGateway extension not found at: ${FG_DIR}"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

if [[ ! -f "${FG_DIR}/FamGateway.php.bak" ]]; then
    cp -a "${FG_DIR}/FamGateway.php" "${FG_DIR}/FamGateway.php.bak"
fi
if [[ -f "${FG_DIR}/views/pay.blade.php" && ! -f "${FG_DIR}/views/pay.blade.php.bak" ]]; then
    cp -a "${FG_DIR}/views/pay.blade.php" "${FG_DIR}/views/pay.blade.php.bak"
fi

python3 - "${FG_DIR}/FamGateway.php" << 'PYEOF'
import sys

path = sys.argv[1]
src = open(path, 'r', encoding='utf-8').read()

target = """            return view('extensions.gateways.famgateway::pay', [
                'checkoutUrl' => $order['checkout_url'] ?? null,
                'qrUrl' => $order['qr_url'] ?? null,
                'upiIntent' => $order['upi_intent'] ?? null,
                'orderId' => $order['order_id'] ?? null,
                'invoiceId' => $invoice->id,
            ]);"""

replacement = """            if (!empty($order['checkout_url'])) {
                return $order['checkout_url'];
            }

            return view('extensions.gateways.famgateway::pay', [
                'checkoutUrl' => $order['checkout_url'] ?? null,
                'qrUrl' => $order['qr_url'] ?? null,
                'upiIntent' => $order['upi_intent'] ?? null,
                'orderId' => $order['order_id'] ?? null,
                'invoiceId' => $invoice->id,
            ]);"""

if "if (!empty($order['checkout_url'])) {" in src:
    print("FamGateway.php already patched.")
elif target in src:
    open(path, 'w', encoding='utf-8').write(src.replace(target, replacement, 1))
    print("Patched FamGateway.php to return checkout_url string for native Paymenter redirect.")
else:
    raise SystemExit("Unexpected FamGateway.php format; manual review required.")
PYEOF

cat << 'BLADE' > "${FG_DIR}/views/pay.blade.php"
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
BLADE

"${PHP_BIN}" -l "${FG_DIR}/FamGateway.php"
chown -R www-data:www-data "${FG_DIR}" 2>/dev/null || true
chmod -R 755 "${FG_DIR}" 2>/dev/null || true
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear && "${PHP_BIN}" artisan route:clear)

echo "[DONE] FamGateway redirect & modal view fixed!"
