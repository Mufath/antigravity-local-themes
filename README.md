# Antigravity Local Themes

<p>
  <strong>English</strong> · <a href="./README.id.md">Bahasa Indonesia</a>
</p>

<p>
  <a href="https://github.com/Mufath/antigravity-local-themes/actions/workflows/ci.yml"><img src="https://github.com/Mufath/antigravity-local-themes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-18%2B%20(22.13%2B%20recommended)-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline-0F172A" alt="Offline" />
</p>

**Antigravity Local Themes** is an open-source desktop utility for customizing the **Google Antigravity** desktop UI completely offline. It supports two installation modes:

1. **Sidecar Plugin Mode (Recommended):** Installs into the user config directory without modifying `app.asar` and survives Antigravity application updates.
2. **Static ASAR Patch Mode:** Injects directly into `dist/preload.js` inside `app.asar` with byte-for-byte **SHA-256 backup and restore**.

---

## Table of Contents

1. [Architecture & Security Principles](#architecture--security-principles)
2. [Themes & Visual Features](#themes--visual-features)
3. [Repository Structure](#repository-structure)
4. [Prerequisites](#prerequisites)
5. [Usage](#usage)
6. [Automated Testing](#automated-testing)
7. [Recovery & App Updates](#recovery--app-updates)
8. [License](#license)

---

## Architecture & Security Principles

This utility enforces strict system boundaries:

- **100% Offline Execution:** Zero external server calls or internet auto-updaters. In Sidecar Plugin mode, local communication is strictly bound to loopback `127.0.0.1` (`DevToolsActivePort`) over the Chrome DevTools Protocol.
- **Untouched Main Process:** `dist/main.js` and `dist/utils.js` are never modified. Sidecar Plugin mode does not touch `app.asar` at all.
- **Zero External Process Execution:** Built exclusively on Node.js built-in modules (`fs`, `http`, `path`, `crypto`, `vm`, `os`), with no `child_process`, no third-party runtime dependencies, and no compiled `.exe` binaries.
- **Pre-Install Verification:** In ASAR patch mode, checks the Electron `EnableEmbeddedAsarIntegrityValidation` fuse and validates the merged CommonJS output using `vm.Script` before writing.
- **SHA-256 Backup & Restore:** Copies the stock archive to `~/.gemini/antigravity-local-themes/backups/app.asar.stock.bak` alongside hash metadata in `app.asar.stock.json`, verifying exact SHA-256 parity on restore.

---

## Themes & Visual Features

The renderer module (`theme-preload.js`) draws an animated canvas overlay using `mix-blend-mode: screen` so dark surfaces never obscure UI text, while unifying the sidebar, topbar, and workspace surfaces with a cohesive palette.

| Theme | Description |
| :--- | :--- |
| **Bioluminescent Aurora** | Deep navy backdrop with flowing aurora ribbons, slowly rotating wireframe geometry, and glowing cyan/magenta particles. |
| **Black Hole Eclipse** | Eclipse core anchored to the right edge with a golden-red accretion disk that accelerates while the agent is actively generating responses. |
| **Kinetic Aurora Minimal** | Subtler aurora ribbons and wireframe density tuned for long coding sessions. |
| **Off (Stock)** | Disables canvas animations and CSS overrides without uninstalling the mod. |

Additional visual controls:
- **Animated Wave Borders:** Replaces static sidebar/topbar dividers with three animated sine wave strands and four-point stars (`✦`).
- **Dynamic Starfield:** Twinkling star particles and periodic meteors across the entire window, including sidebar and topbar.
- **Isolated Settings Panel (Shadow DOM):** Trigger via the **Themes** button at the bottom-right corner or **`Ctrl + Alt + T`**. Supports **Animation Dimming**, **Animation Speed**, **Animated Wave Border**, and **FPS Cap** (`24`, `30`, or `60` FPS). Animations automatically pause when the window is minimized or unfocused.

---

## Repository Structure

```text
antigravity-local-themes/
├── README.md
├── README.id.md
├── LICENSE
├── plugin.json                        # Antigravity plugin manifest
├── theme-manager.mjs                  # CLI manager for sidecar plugin, ASAR patch, backup & restore
├── theme-preload.js                   # Canvas renderer, CSS theme overrides & Shadow DOM control panel
├── sidecars/
│   └── theme-injector/
│       ├── sidecar.json               # Antigravity sidecar configuration
│       └── main.mjs                   # Loopback CDP (127.0.0.1) injector without modifying app.asar
└── tests/
    └── theme-manager.test.mjs         # Automated node:test suite for sidecar, ASAR patch & SHA-256 restore
```

---

## Prerequisites

- **Node.js** `18+` (`22.13+` recommended for built-in `WebSocket` in Sidecar Plugin mode).
- **Google Antigravity** desktop application installed.
- **For Sidecar Plugin Mode (Recommended):** Launch Antigravity with `--remote-debugging-port=0` (enabled automatically if using Agy Powertools, or add it to your app shortcut).
- **For `app.asar` Patch Mode:** Fully quit Antigravity (including the system tray icon) before running `install` or `restore`.

---

## Usage

### Method 1: Sidecar Plugin (Recommended, Survives App Updates)

Installs the plugin into `~/.gemini/config/plugins/antigravity-local-themes/` and enables it in `~/.gemini/config/config.json` without touching `app.asar`:

```powershell
# Install and enable sidecar plugin
node theme-manager.mjs install-plugin

# Uninstall sidecar plugin
node theme-manager.mjs uninstall-plugin
```

Restart Antigravity, then press **`Ctrl + Alt + T`** (or click **Themes** in the bottom-right corner).

### Method 2: Static `app.asar` Patch (No Debug Flag Required)

```powershell
# Read-only status and compatibility check
node theme-manager.mjs status
node theme-manager.mjs verify

# Patch app.asar (quit Antigravity completely first)
node theme-manager.mjs install

# Restore original app.asar byte-for-byte
node theme-manager.mjs restore

# Specify a custom app.asar path if installed in a non-default directory
node theme-manager.mjs install --path "D:\Apps\Antigravity\resources\app.asar"
```

---

## Automated Testing

Run the built-in `node:test` suite to verify CommonJS compilation, sidecar install/uninstall, SHA-256 backup generation, install idempotency, and byte-for-byte restore:

```bash
node --test tests/theme-manager.test.mjs
```

---

## Recovery & App Updates

- **Sidecar Plugin Mode:** Official Antigravity updates do not remove `~/.gemini/config/plugins/`, so themes remain active automatically.
- **`app.asar` Patch Mode:** Official updates replace `app.asar` with a fresh build; re-run `node theme-manager.mjs install` after updating.
- User theme preferences are stored locally in the app's `localStorage` (`agy_local_theme_prefs_v1`).

---

## License

Licensed under the [MIT License](./LICENSE).
