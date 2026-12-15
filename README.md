# Antigravity Local Themes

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

---

## Arsitektur dan Prinsip Keamanan

Perangkat lunak ini dirancang dengan pembatasan akses sistem yang ketat:

* **Berjalan luring sepenuhnya:** Tidak terdapat koneksi ke server eksternal maupun mekanisme pembaruan otomatis dari internet. Pada mode Plugin Sidecar, komunikasi jaringan hanya dilakukan secara lokal ke alamat loopback `127.0.0.1` (`DevToolsActivePort`) melalui Chrome DevTools Protocol.
* **Tidak memodifikasi proses utama:** Berkas `dist/main.js` dan `dist/utils.js` tidak diubah. Mode Plugin Sidecar bahkan tidak menyentuh arsip `app.asar` sama sekali.
* **Tanpa eksekusi proses eksternal:** Pengelola dan sidecar hanya menggunakan modul bawaan Node.js (`fs`, `http`, `path`, `crypto`, `vm`, dan `os`) tanpa `child_process` dan tanpa kompilasi berkas biner `.exe`.
* **Pemeriksaan pra-instalasi:** Pada mode patch `app.asar`, utilitas memeriksa *fuse* Electron `EnableEmbeddedAsarIntegrityValidation` serta memvalidasi sintaks CommonJS hasil gabungan menggunakan `vm.Script`.
* **Pencadangan dan pemulihan SHA-256:** Pada mode patch `app.asar`, berkas asli disalin ke `~/.gemini/antigravity-local-themes/backups/app.asar.stock.bak` beserta metadata hash pada `app.asar.stock.json`, dan pemulihan memverifikasi kecocokan nilai SHA-256 secara identik bita demi bita.

---

## Tema dan Fitur Visual

Modul tampilan (`theme-preload.js`) merender kanvas animasi di atas jendela aplikasi menggunakan mode pencampuran `mix-blend-mode: screen` sehingga warna gelap tidak menutupi teks, sementara bilah sisi (*sidebar*), bilah atas (*topbar*), dan area utama disatukan menggunakan warna latar yang seragam.

Tersedia empat pilihan tampilan melalui panel pengatur:

| Nama Tema | Deskripsi |
| :--- | :--- |
| **Bioluminescent Aurora** | Latar biru gelap dengan pita aurora bergerak, geometri *wireframe* berotasi pelan, dan partikel bercahaya sian dan magenta. |
| **Black Hole Eclipse** | Inti gerhana di tepi kanan layar dengan piringan akresi partikel emas dan merah yang berputar lebih cepat saat agen sedang memproses jawaban. |
| **Kinetic Aurora Minimal** | Variasi pita aurora dan *wireframe* dengan intensitas lebih rendah untuk penggunaan jangka panjang. |
| **Off (Stock)** | Menonaktifkan animasi kanvas dan penimpaan CSS tanpa mencopot pemasangan. |

Fitur tambahan pada antarmuka:

* **Garis batas gelombang meliuk:** Menggantikan garis tepi statis di antara bilah sisi dan bilah atas dengan tiga untaian gelombang sinus beranimasi serta bintang empat sisi (`✦`).
* **Latar bintang bergerak:** Menampilkan partikel bintang berkelip dan lintasan meteor berkala di seluruh jendela, termasuk bilah sisi dan bilah atas.
* **Panel pengatur terisolasi:** Dibungkus dalam *Shadow DOM* dan dapat dibuka melalui tombol **Themes** di pojok kanan bawah atau pintasan papan ketik `Ctrl + Alt + T`. Panel ini menyediakan pengaturan **Animation Dimming**, **Animation Speed**, **Animated Wave Border**, dan **FPS Cap** (`24`, `30`, atau `60` FPS). Animasi berhenti otomatis saat jendela diminimalkan atau tidak aktif.

---

## Struktur Berkas

```text
antigravity-local-themes/
├── README.md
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

* **Node.js** versi `18` atau lebih baru (disarankan `22.13+` karena menggunakan `WebSocket` bawaan pada mode Plugin Sidecar).
* **Google Antigravity** versi desktop yang sudah terpasang.
* Untuk **Mode Plugin Sidecar (disarankan):** Antigravity harus dijalankan dengan flag `--remote-debugging-port=0` (sudah aktif otomatis apabila menggunakan Agy Powertools, atau dapat ditambahkan pada pintasan peluncur aplikasi).
* Untuk **Mode Patch `app.asar`:** Aplikasi Antigravity harus **ditutup sepenuhnya** (termasuk ikon pada *system tray*) sebelum menjalankan perintah `install` atau `restore`.

---

## Cara Penggunaan

### Metode 1: Plugin Sidecar (Disarankan, tahan pembaruan aplikasi)

Metode ini memasang plugin ke `~/.gemini/config/plugins/antigravity-local-themes/` dan mengaktifkannya di `~/.gemini/config/config.json` tanpa mengubah `app.asar`.

Memasang dan mengaktifkan plugin sidecar:

```powershell
node theme-manager.mjs install-plugin
```

Mencopot plugin sidecar:

```powershell
node theme-manager.mjs uninstall-plugin
```

Setelah pemasangan selesai, tutup dan buka kembali Antigravity, lalu tekan **`Ctrl + Alt + T`** (atau klik tombol **Themes** di pojok kanan bawah).

### Metode 2: Patch `app.asar` (Alternatif tanpa flag debug)

Memeriksa status dan kompatibilitas secara baca-saja:

```powershell
node theme-manager.mjs status
node theme-manager.mjs verify
```

Memasang ke `app.asar` (tutup Antigravity terlebih dahulu):

```powershell
node theme-manager.mjs install
```

Mengembalikan berkas `app.asar` ke kondisi awal (*Restore*):

```powershell
node theme-manager.mjs restore
```

Menentukan lokasi `app.asar` secara manual apabila berada di direktori khusus:

```powershell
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

* Pada **Mode Plugin Sidecar**, pembaruan resmi Google Antigravity tidak menghapus direktori `~/.gemini/config/plugins/` sehingga tema tetap aktif secara otomatis tanpa perlu pemasangan ulang.
* Pada **Mode Patch `app.asar`**, pembaruan resmi menggantikan berkas `app.asar` dengan versi terbaru sehingga pengguna perlu menjalankan kembali `node theme-manager.mjs install` setelah pembaruan selesai.
* Preferensi tema pengguna disimpan secara lokal di `localStorage` peramban internal (`agy_local_theme_prefs_v1`).
