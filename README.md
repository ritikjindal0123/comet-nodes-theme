# Comet Nodes — Pterodactyl Panel v1.11+ Theme

Deep Midnight Obsidian + Ice-Cyan Pterodactyl Panel v1.11+ theme with animated starfield & 1-second comet loader, inbuilt `MC` / `JS` / `PY` egg banners, Minecraft-only **Players**, **Worlds**, and **Plugins (Modrinth)** management modules, and dynamic Admin Logo/Favicon controls (`/admin/comet`).

## One-Line VPS Master Install

Run on your Pterodactyl VPS as root / sudo:

```bash
curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-install.sh | sudo bash
```

If your panel is installed outside `/var/www/pterodactyl` (for example `/var/www/panel`):

```bash
curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-install.sh | sudo bash -s -- /var/www/panel
```

## Admin Panel & OAuth Customization

After installation, open **`https://<your-panel>/admin/comet`** to customize:
- Panel Brand Text & Logo (URL or PNG/SVG/WebP upload)
- Dynamic Favicon (Panel + Admin Panel)
- **Google & Discord OAuth Login** (Enable toggles, Client ID/Secret, Auto-Register option, and Account Page linking — zero Composer packages required!)
- Custom Egg Banners (with built-in `Minecraft`, `Node.js / JS`, and `Python / PY` banners active automatically)
- 1-Second Comet Loader toggle & Accent color

## Rollback / Uninstall

```bash
curl -fsSL https://raw.githubusercontent.com/ritikjindal0123/comet-nodes-theme/main/vps-uninstall.sh | sudo bash
```

See [pterodactyl/THEME-INSTALL-GUIDE.md](pterodactyl/THEME-INSTALL-GUIDE.md) for full technical details.

---

## Paymenter v1 Billing Theme (`paymenter/`)

A matching **Carbon Matte Obsidian + Ice-Cyan** theme (`themes/comet`) for **Paymenter v1**, built with prebuilt Vite bundle fallback (zero Node.js build required on VPS).

### Install on Paymenter VPS

```bash
git clone --depth 1 https://github.com/ritikjindal0123/comet-nodes-theme.git /tmp/comet-nodes-theme
sudo bash /tmp/comet-nodes-theme/paymenter/install.sh /var/www/paymenter
rm -rf /tmp/comet-nodes-theme
```

Configure theme text, Discord/Panel links, section visibility, loader toggle, and palette colors in Paymenter **Admin -> Settings -> Theme -> Comet Nodes**.

### Uninstall Paymenter Theme

```bash
sudo bash /path/to/comet-nodes-theme/paymenter/uninstall.sh /var/www/paymenter
```
