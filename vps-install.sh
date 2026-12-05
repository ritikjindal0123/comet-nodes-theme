#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Comet Nodes Theme — One-Line Master VPS Installer (Pterodactyl Panel v1.11+)
# Run on VPS:
#   curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-install.sh | sudo bash
# Or with custom panel path:
#   curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-install.sh | sudo bash -s -- /var/www/pterodactyl
# ==============================================================================

REPO_OWNER="ritikjindal0123"
REPO_NAME="comet-nodes-theme"
BRANCH="main"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
    echo "[ERROR] Please run this installer as root (with sudo)."
    echo "Example: curl -fsSL https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${BRANCH}/vps-install.sh | sudo bash"
    exit 1
fi

for cmd in curl tar python3 php; do
    if ! command -v "${cmd}" >/dev/null 2>&1; then
        echo "[ERROR] Required dependency missing: ${cmd}. Please install ${cmd} and re-run."
        exit 1
    fi
done

PTERO_DIR="${1:-}"
if [[ -z "${PTERO_DIR}" ]]; then
    for candidate in "/var/www/pterodactyl" "/var/www/panel" "/var/www/html"; do
        if [[ -f "${candidate}/artisan" && -f "${candidate}/routes/api-client.php" ]]; then
            PTERO_DIR="${candidate}"
            break
        fi
    done
fi

if [[ -z "${PTERO_DIR}" || ! -f "${PTERO_DIR}/artisan" ]]; then
    echo "[ERROR] Could not locate Pterodactyl v1 panel directory automatically."
    echo "Pass your panel directory manually:"
    echo "  curl -fsSL https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${BRANCH}/vps-install.sh | sudo bash -s -- /path/to/pterodactyl"
    exit 1
fi

WORK_DIR="$(mktemp -d)"
cleanup() {
    rm -rf "${WORK_DIR}"
}
trap cleanup EXIT

TARBALL_URL="https://github.com/${REPO_OWNER}/${REPO_NAME}/archive/refs/heads/${BRANCH}.tar.gz"
echo "==> Downloading Comet Nodes Theme from github.com/${REPO_OWNER}/${REPO_NAME} (${BRANCH})..."
curl -fsSL "${TARBALL_URL}" -o "${WORK_DIR}/theme.tar.gz"

echo "==> Extracting theme package..."
tar -xzf "${WORK_DIR}/theme.tar.gz" -C "${WORK_DIR}"

INSTALL_SH="$(find "${WORK_DIR}" -maxdepth 3 -path "*/pterodactyl/install.sh" | head -n 1)"
if [[ -z "${INSTALL_SH}" || ! -f "${INSTALL_SH}" ]]; then
    echo "[ERROR] pterodactyl/install.sh not found inside downloaded archive."
    exit 1
fi

bash "${INSTALL_SH}" "${PTERO_DIR}"
