#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes Theme — One-Line Master VPS Uninstaller
# Run on VPS:
#   curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-uninstall.sh | sudo bash
# ==============================================================================

REPO_OWNER="ritikjindal0123"
REPO_NAME="comet-nodes-theme"
BRANCH="main"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
    echo "[ERROR] Please run this uninstaller as root (with sudo)."
    exit 1
fi

PTERO_DIR="${1:-}"
if [[ -z "${PTERO_DIR}" ]]; then
    for candidate in "/var/www/pterodactyl" "/var/www/panel" "/var/www/html"; do
        if [[ -f "${candidate}/artisan" ]]; then
            PTERO_DIR="${candidate}"
            break
        fi
    done
fi

if [[ -z "${PTERO_DIR}" || ! -f "${PTERO_DIR}/artisan" ]]; then
    echo "[ERROR] Could not locate Pterodactyl panel directory."
    exit 1
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

curl -fsSL "https://github.com/${REPO_OWNER}/${REPO_NAME}/archive/refs/heads/${BRANCH}.tar.gz" -o "${WORK_DIR}/theme.tar.gz"
tar -xzf "${WORK_DIR}/theme.tar.gz" -C "${WORK_DIR}"

UNINSTALL_SH="$(find "${WORK_DIR}" -maxdepth 3 -path "*/pterodactyl/uninstall.sh" | head -n 1)"
if [[ -z "${UNINSTALL_SH}" || ! -f "${UNINSTALL_SH}" ]]; then
    echo "[ERROR] pterodactyl/uninstall.sh not found inside archive."
    exit 1
fi

bash "${UNINSTALL_SH}" "${PTERO_DIR}"
