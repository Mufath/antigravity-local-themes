# Antigravity Local Themes

<p>
  <a href="./README.md">English</a> · <strong>Bahasa Indonesia</strong>
</p>

<p>
  <a href="https://github.com/Mufath/antigravity-local-themes/actions/workflows/ci.yml"><img src="https://github.com/Mufath/antigravity-local-themes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-18%2B%20(22.13%2B%20disarankan)-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Luring-0F172A" alt="Offline" />
</p>

**Antigravity Local Themes** adalah perangkat lunak utilitas sumber terbuka untuk memodifikasi tampilan antarmuka aplikasi desktop **Google Antigravity** secara luring (*offline*). Perangkat lunak ini mendukung dua metode pemasangan: sebagai **Plugin Sidecar** di direktori konfigurasi pengguna (tidak mengubah `app.asar` dan bertahan saat Antigravity diperbarui) atau sebagai injeksi statis ke `dist/preload.js` di dalam arsip `app.asar` dengan pencadangan dan pemulihan **SHA-256**.

---

## Daftar Isi

1. [Arsitektur dan Prinsip Keamanan](#arsitektur-dan-prinsip-keamanan)
2. [Tema dan Fitur Visual](#tema-dan-fitur-visual)
3. [Struktur Berkas](#struktur-berkas)
4. [Prasyarat](#prasyarat)
5. [Cara Penggunaan](#cara-penggunaan)
6. [Pengujian](#pengujian)
7. [Pemulihan dan Pembaruan Aplikasi](#pemulihan-dan-pembaruan-aplikasi)
8. [Lisensi](#lisensi)

---

## Arsitektur dan Prinsip Keamanan

Perangkat lunak ini dirancang dengan pembatasan akses sistem yang ketat:

- **Berjalan luring sepenuhnya:** Tidak terdapat koneksi ke server eksternal maupun mekanisme pembaruan otomatis dari internet. Pada mode Plugin Sidecar, komunikasi jaringan hanya dilakukan secara lokal ke alamat loopback `127.0.0.1` (`DevToolsActivePort`) melalui Chrome DevTools Protocol.
- **Tidak memodifikasi proses utama:** Berkas `dist/main.js` dan `dist/utils.js` tidak diubah. Mode Plugin Sidecar bahkan tidak menyentuh arsip `app.asar` sama sekali.
- **Tanpa eksekusi proses eksternal:** Pengelola dan sidecar hanya menggunakan modul bawaan Node.js (`fs`, `http`, `path`, `crypto`, `vm`, dan `os`) tanpa `child_process` dan tanpa kompilasi berkas biner `.exe`.
- **Pemeriksaan pra-instalasi:** Pada mode patch `app.asar`, utilitas memeriksa *fuse* Electron `EnableEmbeddedAsarIntegrityValidation` serta memvalidasi sintaks CommonJS hasil gabungan menggunakan `vm.Script`.
- **Pencadangan dan pemulihan SHA-256:** Pada mode patch `app.asar`, berkas asli disalin ke `~/.gemini/antigravity-local-themes/backups/app.asar.stock.bak` beserta metadata hash pada `app.asar.stock.json`, dan pemulihan memverifikasi kecocokan nilai SHA-256 secara identik bita demi bita.

---

## Arsitektur

**Antigravity Local Themes** berjalan 100% luring tanpa dependensi runtime eksternal. Utilitas ini menyediakan **Mode Plugin Sidecar** yang tahan pembaruan (menyuntikkan `theme-preload.js` melalui loopback CDP `127.0.0.1`) serta **Mode Patch ASAR Statis** yang dijaga oleh pemeriksaan *fuse* Electron dan `vm.Script` dengan pencadangan/pemulihan **SHA-256** bita demi bita. Buka [penjelajah arsitektur interaktif](./docs/architecture-diagram.html) di browser untuk fitur pan/zoom, pencarian node, tampilan **L1/L2/L3** (Overview, alur Install & Patch, Siklus State), mode Terang/Gelap, dan ekspor **SVG/PNG/PDF**.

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

| Komponen | Lapisan | Path Repositori | Peran |
| :--- | :--- | :--- | :--- |
| Pengelola CLI & Gate Keamanan | Backend / Security | [`theme-manager.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/theme-manager.mjs) | Pemasang plugin, cek fuse Electron, validasi `vm.Script`, repack ASAR atomik, backup/restore SHA-256 |
| Manifes Plugin | Infra | [`plugin.json`](https://github.com/Mufath/antigravity-local-themes/blob/main/plugin.json) | Metadata plugin Antigravity yang disalin ke `~/.gemini/config/plugins/` |
| Konfigurasi Sidecar | Infra | [`sidecars/theme-injector/sidecar.json`](https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/sidecar.json) | Menjalankan proses sidecar `node main.mjs` dengan `restart_policy: always` |
| Sidecar Injektor CDP | Backend | [`sidecars/theme-injector/main.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/sidecars/theme-injector/main.mjs) | Memantau `DevToolsActivePort` di `127.0.0.1` dan menyuntikkan overlay via `WebSocket` bawaan |
| Payload Overlay Tema | Backend | [`theme-preload.js`](https://github.com/Mufath/antigravity-local-themes/blob/main/theme-preload.js) | Animasi kanvas, penimpaan CSS, batas gelombang, bintang, panel pengaturan Shadow DOM |
| Rangkaian Pengujian Otomatis | Infra | [`tests/theme-manager.test.mjs`](https://github.com/Mufath/antigravity-local-themes/blob/main/tests/theme-manager.test.mjs) | Uji `node:test` untuk kompilasi CommonJS, patch/restore ASAR, dan preservasi `config.json` |
| Workflow CI | Infra | [`.github/workflows/ci.yml`](https://github.com/Mufath/antigravity-local-themes/blob/main/.github/workflows/ci.yml) | Menjalankan pengujian otomatis pada Node.js 22 untuk push dan PR ke `main` |

---

## Tema dan Fitur Visual

Modul tampilan (`theme-preload.js`) merender kanvas animasi di atas jendela aplikasi menggunakan mode pencampuran `mix-blend-mode: screen` sehingga warna gelap tidak menutupi teks, sementara bilah sisi (*sidebar*), bilah atas (*topbar*), dan area utama disatukan menggunakan warna latar yang seragam.

| Nama Tema | Deskripsi |
| :--- | :--- |
| **Bioluminescent Aurora** | Latar biru gelap dengan pita aurora bergerak, geometri *wireframe* berotasi pelan, dan partikel bercahaya sian dan magenta. |
| **Black Hole Eclipse** | Inti gerhana di tepi kanan layar dengan piringan akresi partikel emas dan merah yang berputar lebih cepat saat agen sedang memproses jawaban. |
| **Kinetic Aurora Minimal** | Variasi pita aurora dan *wireframe* dengan intensitas lebih rendah untuk penggunaan jangka panjang. |
| **Off (Stock)** | Menonaktifkan animasi kanvas dan penimpaan CSS tanpa mencopot pemasangan. |

Fitur tambahan pada antarmuka:

- **Garis batas gelombang meliuk:** Menggantikan garis tepi statis di antara bilah sisi dan bilah atas dengan tiga untaian gelombang sinus beranimasi serta bintang empat sisi (`✦`).
- **Latar bintang bergerak:** Menampilkan partikel bintang berkelip dan lintasan meteor berkala di seluruh jendela, termasuk bilah sisi dan bilah atas.
- **Panel pengatur terisolasi:** Dibungkus dalam *Shadow DOM* dan dapat dibuka melalui tombol **Themes** di pojok kanan bawah atau pintasan papan ketik `Ctrl + Alt + T`. Panel ini menyediakan pengaturan **Animation Dimming**, **Animation Speed**, **Animated Wave Border**, **FPS Cap** (`24`, `30`, atau `60` FPS), serta tombol **Save Theme** (mode pratinjau manual: perubahan langsung terlihat dan baru menjadi default permanen setelah diklik **Save Theme**). Animasi berhenti otomatis saat jendela diminimalkan atau tidak aktif.
- **Default `Off (Stock)`:** Pada pemasangan baru atau sebelum pengguna menyimpan preferensi, tema otomatis berada pada status **Off (Stock)** agar tampilan bawaan Antigravity tidak langsung berubah.

---

## Struktur Berkas

```text
antigravity-local-themes/
├── README.md
├── README.id.md
├── LICENSE
├── plugin.json                        # Manifes plugin resmi Antigravity
├── theme-manager.mjs                  # Pengelola plugin sidecar, patch ASAR, backup, dan restore
├── theme-preload.js                   # Modul tema kanvas, CSS, dan panel Shadow DOM
├── sidecars/
│   └── theme-injector/
│       ├── sidecar.json               # Konfigurasi sidecar Antigravity
│       └── main.mjs                   # Sidecar loopback CDP (127.0.0.1) tanpa mengubah app.asar
└── tests/
    └── theme-manager.test.mjs         # Pengujian otomatis untuk plugin sidecar, patch, dan pemulihan ASAR
```

---

## Prasyarat

- **Node.js** versi `18` atau lebih baru (disarankan `22.13+` karena menggunakan `WebSocket` bawaan pada mode Plugin Sidecar).
- **Google Antigravity** versi desktop yang sudah terpasang.
- Untuk **Mode Plugin Sidecar (disarankan):** Antigravity harus dijalankan dengan flag `--remote-debugging-port=0` (sudah aktif otomatis apabila menggunakan Agy Powertools, atau dapat ditambahkan pada pintasan peluncur aplikasi).
- Untuk **Mode Patch `app.asar`:** Aplikasi Antigravity harus **ditutup sepenuhnya** (termasuk ikon pada *system tray*) sebelum menjalankan perintah `install` atau `restore`.

---

## Cara Penggunaan

### Metode 1: Plugin Sidecar (Disarankan, tahan pembaruan aplikasi)

Metode ini memasang plugin ke `~/.gemini/config/plugins/antigravity-local-themes/` dan mengaktifkannya di `~/.gemini/config/config.json` tanpa mengubah `app.asar`.

```powershell
# Memasang dan mengaktifkan plugin sidecar
node theme-manager.mjs install-plugin

# Mencopot plugin sidecar
node theme-manager.mjs uninstall-plugin
```

Setelah pemasangan selesai, tutup dan buka kembali Antigravity, lalu tekan **`Ctrl + Alt + T`** (atau klik tombol **Themes** di pojok kanan bawah).

### Metode 2: Patch `app.asar` (Alternatif tanpa flag debug)

```powershell
# Memeriksa status dan kompatibilitas secara baca-saja
node theme-manager.mjs status
node theme-manager.mjs verify

# Memasang ke app.asar (tutup Antigravity terlebih dahulu)
node theme-manager.mjs install

# Mengembalikan berkas app.asar ke kondisi awal (Restore)
node theme-manager.mjs restore

# Menentukan lokasi app.asar secara manual apabila berada di direktori khusus
node theme-manager.mjs install --path "D:\Apps\Antigravity\resources\app.asar"
```

---

## Pengujian

Pengujian otomatis menggunakan modul bawaan `node:test` untuk memverifikasi kompilasi CommonJS, pemasangan dan pencopotan plugin sidecar, pembuatan cadangan SHA-256, idempotensi pemasangan ulang, serta pemulihan bita per bita:

```powershell
node --test tests/theme-manager.test.mjs
```

---

## Pemulihan dan Pembaruan Aplikasi

- Pada **Mode Plugin Sidecar**, pembaruan resmi Google Antigravity tidak menghapus direktori `~/.gemini/config/plugins/` sehingga tema tetap aktif secara otomatis tanpa perlu pemasangan ulang.
- Pada **Mode Patch `app.asar`**, pembaruan resmi menggantikan berkas `app.asar` dengan versi terbaru sehingga pengguna perlu menjalankan kembali `node theme-manager.mjs install` setelah pembaruan selesai.
- Preferensi tema pengguna disimpan secara manual ketika tombol **Save Theme** diklik:
  - Pada **Mode Plugin Sidecar**, preferensi disimpan secara atomik ke `~/.gemini/antigravity-local-themes/prefs.json` melalui binding CDP lokal (`Runtime.addBinding`) sehingga tetap bertahan meskipun Antigravity dibuka ulang pada port `localhost` yang berbeda.
  - Pada **Mode Patch `app.asar`**, preferensi disimpan di `localStorage` peramban internal (`agy_local_theme_prefs_v1`).
  - Jika belum ada preferensi tersimpan, default tema adalah **`Off (Stock)`**.

---

## Lisensi

Dirilis di bawah [Lisensi MIT](./LICENSE).
