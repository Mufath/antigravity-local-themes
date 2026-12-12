# Antigravity Local Themes

**Antigravity Local Themes** adalah perangkat lunak utilitas sumber terbuka untuk memodifikasi tampilan antarmuka aplikasi desktop **Google Antigravity** secara luring (*offline*). Utilitas ini menyuntikkan modul tema berbasis HTML5 Canvas dan CSS ke dalam skrip `dist/preload.js` di dalam arsip `app.asar`, tanpa mengubah proses utama Electron (`dist/main.js`), tanpa koneksi jaringan, serta dilengkapi mekanisme pencadangan (*backup*) dan pemulihan (*restore*) yang diverifikasi menggunakan fungsi hash **SHA-256**.

---

## Daftar Isi

1. [Arsitektur dan Prinsip Keamanan](#arsitektur-dan-prinsip-keamanan)
2. [Tema dan Fitur Visual](#tema-dan-fitur-visual)
3. [Struktur Berkas](#struktur-berkas)
4. [Prasyarat](#prasyarat)
5. [Cara Penggunaan](#cara-penggunaan)
6. [Pengujian](#pengujian)
7. [Pemulihan dan Pembaruan Aplikasi](#pemulihan-dan-pembaruan-aplikasi)
8. [Screenshot Tampilan](#screenshot-tampilan)

---

## Arsitektur dan Prinsip Keamanan

Perangkat lunak ini dirancang dengan pembatasan akses sistem yang ketat:

* **Berjalan luring sepenuhnya:** Tidak terdapat pemanggilan API jaringan (`fetch`, `http`, atau `https`) maupun mekanisme pembaruan otomatis dari internet.
* **Tidak memodifikasi proses utama:** Skrip hanya menyisipkan blok kode terisolasi di antara penanda `// BEGIN LOCAL THEME MOD` dan `// END LOCAL THEME MOD` pada berkas `dist/preload.js`. Berkas `dist/main.js` dan `dist/utils.js` tidak diubah.
* **Tanpa eksekusi proses eksternal:** Pengelola paket hanya menggunakan modul bawaan Node.js (`fs`, `path`, `crypto`, `vm`, dan `os`) tanpa `child_process` dan tanpa kompilasi berkas biner `.exe`.
* **Pemeriksaan pra-instalasi:** Sebelum memodifikasi `app.asar`, utilitas memeriksa *fuse* Electron `EnableEmbeddedAsarIntegrityValidation` pada berkas eksekusi Antigravity serta memvalidasi sintaks CommonJS hasil gabungan menggunakan `vm.Script`.
* **Pencadangan dan pemulihan SHA-256:** Sebelum penimpaan pertama kali dilakukan, berkas `app.asar` asli disalin secara utuh ke direktori `~/.gemini/antigravity-local-themes/backups/app.asar.stock.bak` beserta metadata hash pada `app.asar.stock.json`. Proses pemulihan memverifikasi kecocokan nilai SHA-256 secara identik bita demi bita.

---

## Tema dan Fitur Visual

Modul tampilan (`theme-preload.js`) merender kanvas animasi di atas jendela aplikasi menggunakan mode pencampuran `mix-blend-mode: screen` sehingga warna gelap tidak menutupi teks, sementara bilah sisi (*sidebar*), bilah atas (*topbar*), dan area utama disatukan menggunakan warna latar yang seragam.

Tersedia empat pilihan tampilan melalui panel pengatur:

| Nama Tema | Deskripsi |
| :--- | :--- |
| **Bioluminescent Aurora** | Latar biru gelap dengan pita aurora bergerak, geometri *wireframe* berotasi pelan, dan partikel bercahaya sian dan magenta. |
| **Black Hole Eclipse** | Inti gerhana di tepi kanan layar dengan piringan akresi partikel emas dan merah yang berputar lebih cepat saat agen sedang memproses jawaban. |
| **Kinetic Aurora Minimal** | Variasi pita aurora dan *wireframe* dengan intensitas lebih rendah untuk penggunaan jangka panjang. |
| **Off (Stock)** | Menonaktifkan animasi kanvas dan penimpaan CSS tanpa mencopot pemasangan dari `app.asar`. |

Fitur tambahan pada antarmuka:

* **Garis batas gelombang meliuk:** Menggantikan garis tepi statis di antara bilah sisi dan bilah atas dengan tiga untaian gelombang sinus beranimasi serta bintang empat sisi (`✦`).
* **Latar bintang bergerak:** Menampilkan partikel bintang berkelip dan lintasan meteor berkala di seluruh jendela, termasuk bilah sisi dan bilah atas.
* **Panel pengatur terisolasi:** Dibungkus dalam *Shadow DOM* dan dapat dibuka melalui tombol **Themes** di pojok kanan bawah atau pintasan papan ketik `Ctrl + Alt + T`. Panel ini menyediakan pengaturan **Animation Dimming**, **Animation Speed**, **Animated Wave Border**, dan **FPS Cap** (`24`, `30`, atau `60` FPS). Animasi berhenti otomatis saat jendela diminimalkan atau tidak aktif.

---

## Struktur Berkas

```text
antigravity-local-themes/
├── README.md
├── theme-manager.mjs          # Skrip pengelola ASAR, backup, restore, dan verifikasi
├── theme-preload.js           # Modul tema kanvas, CSS, dan panel Shadow DOM
└── tests/
    └── theme-manager.test.mjs # Pengujian otomatis untuk patch dan pemulihan ASAR
```

---

## Prasyarat

* **Node.js** versi `18` atau lebih baru (disarankan `22.13+`).
* **Google Antigravity** versi desktop yang sudah terpasang.
* Aplikasi Antigravity harus **ditutup sepenuhnya** (termasuk ikon pada *system tray*) sebelum menjalankan perintah `install` atau `restore`.

---

## Cara Penggunaan

### 1. Memeriksa status dan kompatibilitas

Perintah ini bersifat baca-saja (*read-only*) dan aman dijalankan meskipun Antigravity sedang terbuka:

```powershell
node theme-manager.mjs status
```

Untuk memvalidasi kesiapan paket dan sintaks sebelum pemasangan:

```powershell
node theme-manager.mjs verify
```

### 2. Memasang tema

Pastikan aplikasi Antigravity sudah ditutup sepenuhnya, lalu jalankan:

```powershell
node theme-manager.mjs install
```

Setelah proses selesai, buka kembali Antigravity dan tekan **`Ctrl + Alt + T`** (atau klik tombol **Themes** di pojok kanan bawah) untuk memilih tema dan menyesuaikan pengaturan visual.

### 3. Menentukan lokasi `app.asar` secara manual

Apabila lokasi instalasi Antigravity berada di direktori khusus, tambahkan argumen `--path`:

```powershell
node theme-manager.mjs install --path "D:\Apps\Antigravity\resources\app.asar"
```

### 4. Mengembalikan ke kondisi awal (*Restore*)

Untuk mengembalikan berkas `app.asar` persis seperti semula sebelum modifikasi, tutup Antigravity terlebih dahulu lalu jalankan:

```powershell
node theme-manager.mjs restore
```

---

## Pengujian

Pengujian otomatis menggunakan modul bawaan `node:test` pada arsip ASAR sintetis untuk memverifikasi kompilasi CommonJS, pembuatan cadangan SHA-256, idempotensi pemasangan ulang, serta pemulihan bita per bita:

```powershell
node --test tests/theme-manager.test.mjs
```

---

## Pemulihan dan Pembaruan Aplikasi

* Ketika aplikasi Google Antigravity diperbarui ke versi baru melalui penginstal resmi, berkas `app.asar` akan digantikan oleh versi terbaru. Pengguna dapat menjalankan kembali `node theme-manager.mjs install` setelah pembaruan selesai agar cadangan versi baru tersimpan dan tema kembali aktif.
* Preferensi tema pengguna disimpan secara lokal di `localStorage` peramban internal (`agy_local_theme_prefs_v1`).


## Screenshot Tampilan

* Bioluminescent Aurora
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/8c35dc33-2fbe-42ef-afe0-1e42547acec8" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/dc6f70c6-9317-4a1e-92ff-e30d75e5c43e" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/118bf93d-f2f2-4921-a1f0-e43b10571717" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/a8cab55d-be36-4c95-b8a3-bb75f251b1ea" />

* Black Hole Eclipse
<img width="959" height="599" alt="image" src="https://github.com/user-attachments/assets/110fd330-fc38-4913-9f0a-c3b98072b739" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/104c43b0-a63e-4e6a-a23b-d646d755b1e4" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/d14a2b4a-b5b8-49d2-9ca6-d14826c22fce" />

* Kinetic Aurora Minimal
<img width="959" height="599" alt="image" src="https://github.com/user-attachments/assets/267d2810-bd34-4d6b-9903-16157be5f61f" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/d151896b-a833-49ce-89e4-19df2a190f9c" />
<img width="1600" height="999" alt="image" src="https://github.com/user-attachments/assets/e7f59419-2bc1-4b6b-ad35-faa0f3dc0a91" />

* Control Menu
<img width="508" height="603" alt="image" src="https://github.com/user-attachments/assets/645d302a-14ec-4523-a9d1-f13cb81b7e31" />


