#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Fix Paymenter v1.6.0 built-in Pterodactyl v1 Extension Egg Lookup Bug
# Fixes: "The route api/application/eggs could not be found." when nest_id is empty
# Usage: sudo bash fix-pterodactyl-extension.sh [/var/www/paymenter]
# ==============================================================================

PAY_DIR="${1:-/var/www/paymenter}"
TARGET="${PAY_DIR}/extensions/Servers/Pterodactyl/Pterodactyl.php"

if [[ ! -f "${TARGET}" ]]; then
    echo "[ERROR] Pterodactyl extension not found at: ${TARGET}"
    exit 1
fi

PHP_BIN="php"
if command -v php8.3 >/dev/null 2>&1; then
    PHP_BIN="php8.3"
elif command -v php8.2 >/dev/null 2>&1; then
    PHP_BIN="php8.2"
fi

if [[ ! -f "${TARGET}.bak" ]]; then
    cp -a "${TARGET}" "${TARGET}.bak"
fi

python3 - "${TARGET}" << 'PYEOF'
import sys

path = sys.argv[1]
src = open(path, 'r', encoding='utf-8').read()

old_block = """        $eggList = [];
        if (count($nestList) > 0 && isset($values['nest_id']) && $values['nest_id'] !== '') {
            // Pterodactyl V1
            try {
                $eggs = $this->request('/api/application/nests/' . $values['nest_id'] . '/eggs');
                foreach ($eggs['data'] as $egg) {
                    $eggList[$egg['attributes']['id']] = $egg['attributes']['name'];
                }
            } catch (Exception $e) {
            }
        } else {
            // Pterodactyl V2
            $eggs = $this->request('/api/application/eggs');
            foreach ($eggs['data'] as $egg) {
                $eggList[$egg['attributes']['id']] = $egg['attributes']['name'];
            }
        }"""

new_block = """        $eggList = [];
        if (count($nestList) > 0) {
            // Pterodactyl V1: fetch eggs for selected nest (or first nest before selection)
            $selectedNestId = !empty($values['nest_id']) ? $values['nest_id'] : array_key_first($nestList);
            if ($selectedNestId) {
                try {
                    $eggs = $this->request('/api/application/nests/' . $selectedNestId . '/eggs');
                    foreach ($eggs['data'] ?? [] as $egg) {
                        $eggList[$egg['attributes']['id']] = $egg['attributes']['name'];
                    }
                } catch (Exception $e) {
                }
            }
        } else {
            // Pterodactyl V2 (guarded so missing v2 endpoint or restricted API keys never crash admin UI)
            try {
                $eggs = $this->request('/api/application/eggs');
                foreach ($eggs['data'] ?? [] as $egg) {
                    $eggList[$egg['attributes']['id']] = $egg['attributes']['name'];
                }
            } catch (Exception $e) {
            }
        }"""

if new_block in src:
    print("Already patched.")
elif old_block in src:
    open(path, 'w', encoding='utf-8').write(src.replace(old_block, new_block, 1))
    print("Patched Pterodactyl.php cleanly.")
else:
    raise SystemExit("Unexpected Pterodactyl.php format; manual check needed.")
PYEOF

"${PHP_BIN}" -l "${TARGET}"
(cd "${PAY_DIR}" && "${PHP_BIN}" artisan cache:clear && "${PHP_BIN}" artisan view:clear)

echo "[DONE] Pterodactyl extension patched. Also ensure your Pterodactyl Application API Key has Read permission on Nests, Nodes, Locations, Users, Servers, and Allocations."
