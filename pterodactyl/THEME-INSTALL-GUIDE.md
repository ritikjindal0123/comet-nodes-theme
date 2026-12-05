# Comet Nodes — Pterodactyl Panel v1.11+ Real Theme Package

Complete installable theme package for **Pterodactyl Panel v1.11.x** (Laravel + Wings), including:

1. **Deep Midnight Obsidian UI (`comet-master.css` & `comet-panel.js`)**
   - 1-second Comet loading screen (`partials/comet-body.blade.php`).
   - Animated cosmic starfield & passing comets canvas (`#cn-space-bg`).
   - Unified Obsidian + Ice-Cyan styling across **Auth**, **Server List** (with Egg banners), **Server Dashboard**, and **Account Settings**.
   - Front-facing Minecraft player head avatar (`mc-heads.net` + SVG fallback) in navbar.

2. **Admin Panel Theme Branding & Favicon Settings (`/admin/comet`)**
   - `app/Http/Controllers/Admin/CometThemeController.php`
   - `resources/views/admin/comet/index.blade.php`
   - Accessible from **Admin Panel Sidebar → COMET THEME → Comet Branding**:
     - Change **Brand Text** (default `COMET NODES`)
     - Upload custom **Brand Logo (PNG/SVG/WebP)** or set Logo URL, or switch between Default 2D Comet Glyph / Custom Logo / Text Only
     - Upload custom **Favicon (ICO/PNG/SVG)** or set Favicon URL (auto-applied to Panel, Auth, and Admin `<head>`)
     - Configure custom per-Egg Banner URLs JSON map & toggle 1s Comet Loading Screen

3. **Real Minecraft-Only Extensions (`Players`, `Worlds`, `Plugins`)**
   - **Auto Egg Gating (`app/Services/CometMinecraftHelper.php`):** Automatically detects Minecraft eggs (Paper, Purpur, Spigot, Forge, Fabric, Velocity, Bedrock, etc.) via `/api/client/servers/{server}/comet/status`. **Non-Minecraft servers (Discord bots, Node.js, Python, etc.) never display these tabs.**
   - **Players (`/comet/players`, `/comet/players/action`):** Live Server List Ping (SLP 1.7+) player query + reads/updates `whitelist.json`, `ops.json`, `banned-players.json`, `banned-ips.json`, and `server.properties`, plus dispatches real console commands (`gamemode`, `op`, `deop`, `kick`, `ban`, `pardon`, `whitelist on/off/add/remove`).
   - **Worlds (`/comet/worlds`, `/configure`, `/backup`, `/delete`):** Scans `level.dat` directories via Wings, updates `server.properties` (`level-name`, `difficulty`, `pvp`, `enable-command-block`), sends live `difficulty`/`gamerule` commands, and compresses `.tar.gz` world snapshots via Wings.
   - **Plugins (`/comet/plugins/installed`, `/browse`, `/install`, `/toggle`, `/delete`):** Reads `/plugins` `.jar` / `.jar.disabled` files via Wings, toggles `.jar` <-> `.jar.disabled`, searches **live Modrinth API v2**, and downloads real plugin `.jar` files directly into `/plugins` via Wings `pull()`.

## Quick Installation

```bash
cd /path/to/pterodactyl-asteroid-theme/pterodactyl
sudo bash install.sh /var/www/pterodactyl
```

Then open your Admin Panel at `https://your-panel.com/admin/comet` to customize your Logo, Brand Name, Favicon, and Egg Banners.

## Uninstall / Rollback

```bash
sudo bash uninstall.sh /var/www/pterodactyl
```
