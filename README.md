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

## Architecture

**Antigravity Local Themes** runs 100% offline with zero external runtime dependencies. It offers a recommended update-safe **Sidecar Plugin Mode** that injects `theme-preload.js` over loopback `127.0.0.1` CDP, alongside a **Static ASAR Patch Mode** gated by Electron fuse and `vm.Script` checks with byte-for-byte **SHA-256** backup and restore. Open the standalone [interactive architecture explorer](./docs/architecture-diagram.html) in a browser for pan/zoom, live node search, **L1/L2/L3** views (Overview, Install & Patch sequence, State Lifecycle), Light/Dark mode, and **SVG/PNG/PDF** export.

```mermaid
flowchart TB
  actor_user(("Desktop User"))

  subgraph layer_cli ["CLI & Safety Gates"]
    cli_mgr["CLI Manager (theme-manager.mjs)"]
    gate_verify["Fuse & VM Gate (theme-manager.mjs)"]
  end

  subgraph layer_sidecar ["Sidecar Plugin Mode"]
    plugin_manifest["Plugin Manifest (plugin.json)"]
    sidecar_cfg["Sidecar Spec (sidecar.json)"]
    sidecar_main["CDP Injector (main.mjs)"]
  end

  subgraph layer_renderer ["Renderer Payload"]
    preload_mod["Theme Overlay (theme-preload.js)"]
  end

  subgraph layer_storage ["Local Host State & Storage"]
    config_store[("Plugin Config (config.json)")]
    backup_store[("SHA-256 Backup (stock.bak)")]
    app_asar[("Electron Archive (app.asar)")]
  end

  subgraph layer_ci ["Verification & CI"]
    test_suite["Unit Tests (theme-manager.test.mjs)"]
    ci_wf["GitHub Actions (ci.yml)"]
  end

  cdp_loopback["Loopback CDP (127.0.0.1)"]
  desktop_ui["Antigravity Window & localStorage"]

  actor_user -->|"Runs CLI"| cli_mgr
  actor_user -->|"Ctrl+Alt+T / Themes"| desktop_ui

  cli_mgr -->|"install/uninstall-plugin"| config_store
  cli_mgr -->|"Copies bundle"| plugin_manifest
  cli_mgr -->|"status / verify / install"| gate_verify
  cli_mgr -->|"restore (SHA-256)"| backup_store

  gate_verify -.->|"Validates vm.Script"| preload_mod
  gate_verify -->|"Saves stock hash"| backup_store
  gate_verify -->|"Repacks dist/preload.js"| app_asar
  backup_store -.->|"Restores exact bytes"| app_asar

  plugin_manifest -.->|"Declares sidecar"| sidecar_cfg
  sidecar_cfg -->|"Runs node main.mjs"| sidecar_main
  sidecar_main -->|"Reads payload"| preload_mod
  sidecar_main -.->|"Polls /json/list + WS"| cdp_loopback
  cdp_loopback -->|"Injects on load"| desktop_ui
  app_asar -->|"Loads dist/preload.js"| desktop_ui

  test_suite -->|"Tests exports"| cli_mgr
  test_suite -->|"Checks CommonJS"| preload_mod
  ci_wf -->|"node --test"| test_suite

  class actor_user client
  class cli_mgr,sidecar_main,preload_mod backend
  class gate_verify security
  class config_store,backup_store,app_asar data
  class plugin_manifest,sidecar_cfg,test_suite,ci_wf infra
  class cdp_loopback,desktop_ui external

  classDef client fill:#E0F2FE,stroke:#0284C7,stroke-width:1.5px,color:#0C4A6E
  classDef backend fill:#E0E7FF,stroke:#4F46E5,stroke-width:1.5px,color:#1E1B4B
  classDef data fill:#DCFCE7,stroke:#16A34A,stroke-width:1.5px,color:#14532D
  classDef external fill:#FEF3C7,stroke:#D97706,stroke-width:1.5px,color:#78350F
  classDef security fill:#FFE4E6,stroke:#E11D48,stroke-width:1.5px,color:#881337
  classDef infra fill:#F1F5F9,stroke:#475569,stroke-width:1.5px,color:#0F172A

  click cli_mgr "https://github.com/Mufath/antigravity-local-themes/blob/main/theme-manager.mjs" "Open theme-manager.mjs"
  click gate_verify "https://github.com/Mufath/antigravity-local-themes/blob/main/theme-manager.mjs" "Inspect fuse and VM checks"
  click plugin_manifest "https://github.com/Mufath/antigravity-local-themes/blob/main/plugin.json" "Open plugin.json"
  click sidecar_cfg "https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/sidecar.json" "Open sidecar.json"
  click sidecar_main "https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/main.mjs" "Open sidecar main.mjs"
  click preload_mod "https://github.com/Mufath/antigravity-local-themes/blob/main/theme-preload.js" "Open theme-preload.js"
  click test_suite "https://github.com/Mufath/antigravity-local-themes/blob/main/tests/theme-manager.test.mjs" "Open unit test suite"
  click ci_wf "https://github.com/Mufath/antigravity-local-themes/blob/main/.github/workflows/ci.yml" "Open GitHub Actions CI"
```

| Component | Layer | Repository Path | Role |
| :--- | :--- | :--- | :--- |
| CLI Manager & Safety Gate | Backend / Security | [`theme-manager.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/theme-manager.mjs) | Sidecar installer, Electron fuse check, `vm.Script` gate, atomic ASAR repack, SHA-256 backup/restore |
| Plugin Manifest | Infra | [`plugin.json`](https://github.com/Mufath/antigravity-local-themes/blob/main/plugin.json) | Antigravity plugin metadata copied to `~/.gemini/config/plugins/` |
| Sidecar Configuration | Infra | [`sidecars/theme-injector/sidecar.json`](https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/sidecar.json) | Declares persistent `node main.mjs` sidecar process |
| CDP Injector Sidecar | Backend | [`sidecars/theme-injector/main.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/main.mjs) | Polls `127.0.0.1` `DevToolsActivePort` and injects overlay via built-in `WebSocket` |
| Theme Overlay Payload | Backend | [`theme-preload.js`](https://github.com/Mufath/antigravity-local-themes/blob/main/theme-preload.js) | Canvas animations, CSS overrides, wave borders, starfield, Shadow DOM settings panel |
| Automated Test Suite | Infra | [`tests/theme-manager.test.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/tests/theme-manager.test.mjs) | `node:test` coverage for CommonJS compile, ASAR patch/restore, and plugin config |
| CI Workflow | Infra | [`.github/workflows/ci.yml`](https://github.com/Mufath/antigravity-local-themes/blob/main/.github/workflows/ci.yml) | Runs unit tests on Node.js 22 for pushes and PRs to `main` |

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
- **Isolated Settings Panel (Shadow DOM):** Trigger via the **Themes** button at the bottom-right corner or **`Ctrl + Alt + T`**. Supports **Animation Dimming**, **Animation Speed**, **Animated Wave Border**, **FPS Cap** (`24`, `30`, or `60` FPS), and **Save Theme** (manual preview mode: changes preview live immediately and only persist as your default after clicking **Save Theme**). Animations automatically pause when the window is minimized or unfocused.
- **Default `Off (Stock)`:** Fresh installs start on **Off (Stock)** until you choose and save a theme.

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
- User theme preferences are saved manually when clicking **Save Theme**:
  - **Sidecar Plugin Mode:** Persisted atomically to `~/.gemini/antigravity-local-themes/prefs.json` through a local CDP binding (`Runtime.addBinding`), so your saved theme survives restarts even when Antigravity runs on a different `localhost` port.
  - **`app.asar` Patch Mode:** Stored in the renderer's `localStorage` (`agy_local_theme_prefs_v1`).
  - With no saved preferences, the theme defaults to **`Off (Stock)`**.

---

## License

Licensed under the [MIT License](./LICENSE).
