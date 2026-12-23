# Faza Foundation

Web app yayasan: kegiatan, transparansi keuangan, barang sumbangan, dan pengelolaan pengguna.

| | Alamat |
|---|---|
| **Utama (GitHub Pages)** | https://fazamart19-star.github.io/fazafoundation/ |
| Cadangan (Apps Script) | `apiUrl` di `pages.config.json` |

## Cara kerja

```
Browser ── GitHub Pages (tampilan)
   └─ fetch POST {fn, args} ──> Apps Script /exec (Api.js) ──> Google Sheet + Drive
```

Satu sumber kode dipakai dua jalur. `call()` di `App.html` memakai `fetch` di GitHub Pages dan `google.script.run` di link `/exec`.

| File | Isi |
|---|---|
| `Api.js` | `doPost` dan daftar fungsi yang boleh dipanggil |
| `Code.js`, `Utils.js`, `Setup.js`, `Config.js` | logika server, sesi, setup sheet, konfigurasi |
| `Index.html`, `App.html`, `Styles.html` | tampilan |
| `pages/`, `assets/icons/`, `tools/`, `.github/workflows/` | build dan publikasi GitHub Pages |

## Menyimpan perubahan

| Yang diubah | Jalankan |
|---|---|
| Tampilan (`*.html`) | `simpan.bat`, lalu `clasp-deploy.bat` agar link `/exec` ikut berubah |
| Server (`*.js`) | `clasp-deploy.bat`, lalu `simpan.bat` |

- `clasp-deploy.bat` memperbarui deployment yang sama, jadi URL `/exec` tetap. Jangan membuat deployment baru.
- `clasp-push.bat` hanya mengunggah. URL `/exec` belum berubah.
- `clasp-pull.bat` menimpa file lokal dengan versi di Apps Script. Jalankan `simpan.bat` dulu.
- `deploy-ulang.bat` memicu ulang GitHub Pages tanpa perubahan kode.

## Aturan saat menambah kode

- Fungsi server baru yang dipanggil `App.html` harus didaftarkan di `apiFns_()` (`Api.js`).
- File `.js`/`.html` baru untuk Apps Script harus didaftarkan di `.claspignore`.
- Nama fungsi pembantu di server harus diakhiri `_`. Tanpa itu, siapa pun bisa memanggilnya dari link `/exec`.
- Repo ini publik. Jangan menulis password atau kunci di kode.
- Hindari `//` di dalam string JavaScript di `App.html`, karena Apps Script bisa memotongnya.

## Setup awal atau lupa password admin

1. Di Apps Script: **Project Settings → Script Properties**, tambah `ADMIN_PASSWORD_AWAL` (min. 8 karakter).
2. Jalankan `initSetup` (sheet baru) atau `resetAdminPassword` (lupa password) dari editor. Property itu terhapus sendiri setelah dipakai.

## Masalah umum

| Gejala | Solusi |
|---|---|
| "Server tidak dapat diakses" | Deployment harus **Execute as: Me** dan **Who has access: Anyone**. |
| "Fungsi tidak diizinkan" | Daftarkan di `apiFns_()`, lalu jalankan `clasp-deploy.bat`. |
| Workflow gagal di Deploy | GitHub: **Settings → Pages → Source** harus **GitHub Actions**. |
