/**
 * Code.gs
 * Entry point web app. doGet merender HTML (link /exec) dan fungsi api*
 * dipanggil lewat google.script.run (link /exec) atau doPost di Api.gs (GitHub Pages).
 */

function doGet(e) {
  // ?health=1: cek bahwa deployment dan URL /exec benar
  if (e && e.parameter && e.parameter.health !== undefined) {
    return jsonOut_(ok({ status: 'ok', app: 'Faza Foundation', versi: CONFIG.APP_VERSION }));
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Faza Foundation')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/**
 * Helper untuk include file HTML/CSS/JS dari template.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// =================================================================
// AUTH
// =================================================================

function apiLogin(username, password) {
  try {
    if (!username || !password) return fail('Username dan password wajib diisi.');
    var row = findRow_('Users', 'username', String(username).trim());
    if (!row) return fail('Username atau password salah.');
    if (!row.data.aktif) return fail('Akun dinonaktifkan.');
    if (!verifyPassword_(password, row.data.salt, row.data.password_hash)) {
      return fail('Username atau password salah.');
    }
    var token = createSessionToken_(row.data.id);
    return ok({
      token: token,
      user: {
        id: row.data.id,
        username: row.data.username,
        nama: row.data.nama,
        role: row.data.role
      }
    });
  } catch (err) {
    return fail('Terjadi kesalahan: ' + err.message);
  }
}

function apiVerifySession(token) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid atau telah berakhir.');
  return ok({ user: user });
}

// =================================================================
// DATA PUBLIK (tidak perlu login)
// =================================================================

function apiGetPublicData() {
  try {
    var kegiatan = sheetToObjects_('Kegiatan');
    var media = sheetToObjects_('MediaKegiatan');
    var pemasukan = sheetToObjects_('Pemasukan');
    var pengeluaran = sheetToObjects_('Pengeluaran');
    var pengaturan = sheetToObjects_('Pengaturan');

    // Gabungkan media ke kegiatan
    var mediaByKegiatan = {};
    media.forEach(function(m) {
      if (!mediaByKegiatan[m.kegiatan_id]) mediaByKegiatan[m.kegiatan_id] = [];
      mediaByKegiatan[m.kegiatan_id].push({
        id: m.id,
        drive_file_id: m.drive_file_id,
        tipe: m.tipe,
        nama_file: m.nama_file,
        url: m.url
      });
    });

    var kegiatanWithMedia = kegiatan.map(function(k) {
      return {
        id: k.id,
        judul: k.judul,
        deskripsi: k.deskripsi,
        tanggal: formatDate(k.tanggal),
        lokasi: k.lokasi,
        media: mediaByKegiatan[k.id] || []
      };
    }).sort(function(a, b) { return new Date(b.tanggal) - new Date(a.tanggal); });

    var totalPemasukan = pemasukan.reduce(function(s, p) { return s + Number(p.jumlah || 0); }, 0);
    var totalPengeluaran = pengeluaran.reduce(function(s, p) { return s + Number(p.jumlah || 0); }, 0);
    var saldo = totalPemasukan - totalPengeluaran;

    var pemasukanPublik = pemasukan.map(function(p) {
      return {
        id: p.id,
        tanggal: formatDate(p.tanggal),
        jumlah: Number(p.jumlah || 0),
        sumber: p.sumber,
        keterangan: p.keterangan
      };
    }).sort(function(a, b) { return new Date(b.tanggal) - new Date(a.tanggal); });

    var pengeluaranPublik = pengeluaran.map(function(p) {
      return {
        id: p.id,
        tanggal: formatDate(p.tanggal),
        jumlah: Number(p.jumlah || 0),
        kategori: p.kategori,
        keterangan: p.keterangan
      };
    }).sort(function(a, b) { return new Date(b.tanggal) - new Date(a.tanggal); });

    var settings = {};
    pengaturan.forEach(function(s) { settings[s.key] = s.value; });

    return ok({
      kegiatan: kegiatanWithMedia,
      saldo: saldo,
      totalPemasukan: totalPemasukan,
      totalPengeluaran: totalPengeluaran,
      pemasukan: pemasukanPublik,
      pengeluaran: pengeluaranPublik,
      pengaturan: settings
    });
  } catch (err) {
    return fail('Gagal memuat data: ' + err.message);
  }
}

// =================================================================
// DATA USER (perlu login)
// =================================================================

function apiGetUserData(token) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');

  try {
    var publicData = apiGetPublicData();
    if (!publicData.success) return publicData;

    var kategori = sheetToObjects_('KategoriBarang');
    var sumbangan = sheetToObjects_('BarangSumbangan');
    var penyaluran = sheetToObjects_('PenyaluranBarang');

    var kategoriMap = {};
    kategori.forEach(function(k) { kategoriMap[k.id] = k; });

    var sumbanganList = sumbangan.map(function(s) {
      var kat = kategoriMap[s.kategori_id] || {};
      return {
        id: s.id,
        tanggal: formatDate(s.tanggal),
        kategori_id: s.kategori_id,
        nama_kategori: kat.nama_kategori || '-',
        satuan: kat.satuan || '',
        jumlah: Number(s.jumlah || 0),
        penyumbang: s.penyumbang,
        catatan: s.catatan
      };
    }).sort(function(a, b) { return new Date(b.tanggal) - new Date(a.tanggal); });

    var penyaluranList = penyaluran.map(function(p) {
      var kat = kategoriMap[p.kategori_id] || {};
      return {
        id: p.id,
        tanggal: formatDate(p.tanggal),
        kategori_id: p.kategori_id,
        nama_kategori: kat.nama_kategori || '-',
        satuan: kat.satuan || '',
        jumlah: Number(p.jumlah || 0),
        penerima: p.penerima,
        catatan: p.catatan,
        kegiatan_id: p.kegiatan_id
      };
    }).sort(function(a, b) { return new Date(b.tanggal) - new Date(a.tanggal); });

    // Hitung stok berjalan per kategori
    var stok = {};
    kategori.forEach(function(k) {
      stok[k.id] = { id: k.id, nama: k.nama_kategori, satuan: k.satuan, masuk: 0, keluar: 0, sisa: 0 };
    });
    sumbangan.forEach(function(s) {
      if (stok[s.kategori_id]) stok[s.kategori_id].masuk += Number(s.jumlah || 0);
    });
    penyaluran.forEach(function(p) {
      if (stok[p.kategori_id]) stok[p.kategori_id].keluar += Number(p.jumlah || 0);
    });
    Object.keys(stok).forEach(function(k) {
      stok[k].sisa = stok[k].masuk - stok[k].keluar;
    });

    publicData.data.kategori = kategori.map(function(k) {
      return {
        id: k.id,
        nama_kategori: k.nama_kategori,
        satuan: k.satuan,
        keterangan: k.keterangan
      };
    });
    publicData.data.sumbangan = sumbanganList;
    publicData.data.penyaluran = penyaluranList;
    publicData.data.stok = Object.keys(stok).map(function(k) { return stok[k]; });
    publicData.data.user = user;

    return publicData;
  } catch (err) {
    return fail('Gagal memuat data: ' + err.message);
  }
}

// =================================================================
// KEGIATAN
// =================================================================

function apiCreateKegiatan(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');

  try {
    if (!payload.judul || !payload.tanggal) return fail('Judul dan tanggal wajib diisi.');

    var id = Utilities.getUuid();

    // Buat sub-folder Drive untuk kegiatan ini
    var parentFolder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
    var tanggalStr = Utilities.formatDate(new Date(payload.tanggal), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var folderName = tanggalStr + ' - ' + payload.judul;
    var folder = parentFolder.createFolder(folderName);

    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Kegiatan');
    sheet.appendRow([
      id,
      payload.judul,
      payload.deskripsi || '',
      new Date(payload.tanggal),
      payload.lokasi || '',
      folder.getId(),
      user.username,
      new Date()
    ]);

    return ok({ id: id, folder_drive_id: folder.getId() });
  } catch (err) {
    return fail('Gagal membuat kegiatan: ' + err.message);
  }
}

function apiUpdateKegiatan(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat mengedit.');

  try {
    var row = findRow_('Kegiatan', 'id', payload.id);
    if (!row) return fail('Kegiatan tidak ditemukan.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Kegiatan');
    sheet.getRange(row.rowIndex, 2).setValue(payload.judul);
    sheet.getRange(row.rowIndex, 3).setValue(payload.deskripsi || '');
    sheet.getRange(row.rowIndex, 4).setValue(new Date(payload.tanggal));
    sheet.getRange(row.rowIndex, 5).setValue(payload.lokasi || '');
    return ok({});
  } catch (err) {
    return fail('Gagal memperbarui: ' + err.message);
  }
}

function apiDeleteKegiatan(token, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat menghapus.');

  try {
    var row = findRow_('Kegiatan', 'id', id);
    if (!row) return fail('Kegiatan tidak ditemukan.');

    // Hapus folder Drive (move to trash)
    try {
      var folder = DriveApp.getFolderById(row.data.folder_drive_id);
      folder.setTrashed(true);
    } catch (e) { /* folder mungkin sudah tidak ada */ }

    // Hapus media terkait
    var mediaSheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('MediaKegiatan');
    var mediaData = mediaSheet.getDataRange().getValues();
    for (var i = mediaData.length - 1; i >= 1; i--) {
      if (mediaData[i][1] === id) mediaSheet.deleteRow(i + 1);
    }

    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Kegiatan');
    sheet.deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal menghapus: ' + err.message);
  }
}

function apiUploadMedia(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');

  try {
    var kegiatanRow = findRow_('Kegiatan', 'id', payload.kegiatan_id);
    if (!kegiatanRow) return fail('Kegiatan tidak ditemukan.');

    var folder = DriveApp.getFolderById(kegiatanRow.data.folder_drive_id);
    var blob = Utilities.newBlob(
      Utilities.base64Decode(payload.base64),
      payload.mimeType,
      payload.nama_file
    );
    var file = folder.createFile(blob);

    // Try to make file publicly accessible for thumbnail display.
    // If sharing fails (some Drive accounts don't allow public sharing),
    // we'll fall back to serving the file via apiGetMedia endpoint.
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // Sharing not allowed — file will be served via apiGetMedia
    }

    var tipe = payload.mimeType.indexOf('video') === 0 ? 'video' : 'foto';

    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('MediaKegiatan');
    var id = Utilities.getUuid();
    sheet.appendRow([
      id,
      payload.kegiatan_id,
      file.getId(),
      tipe,
      payload.nama_file,
      '', // url no longer needed — we serve via apiGetMedia
      new Date(),
      user.username
    ]);
    return ok({ id: id, drive_file_id: file.getId(), tipe: tipe });
  } catch (err) {
    return fail('Gagal upload: ' + err.message);
  }
}

/**
 * Serve media file as base64 (works regardless of file sharing settings,
 * because the script runs as owner who has access).
 * Publik, jadi hanya melayani file yang terdaftar di MediaKegiatan. Tanpa batasan
 * ini siapa pun bisa membaca file lain di Drive pemilik.
 */
function apiGetMedia(fileId) {
  try {
    if (!fileId || !findRow_('MediaKegiatan', 'drive_file_id', fileId)) {
      return fail('Media tidak ditemukan.');
    }
    var file = DriveApp.getFileById(fileId);
    var blob = file.getBlob();
    return ok({
      base64: Utilities.base64Encode(blob.getBytes()),
      mimeType: blob.getContentType(),
      name: file.getName()
    });
  } catch (err) {
    return fail('Gagal memuat media: ' + err.message);
  }
}

function apiDeleteMedia(token, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat menghapus media.');

  try {
    var row = findRow_('MediaKegiatan', 'id', id);
    if (!row) return fail('Media tidak ditemukan.');
    try {
      DriveApp.getFileById(row.data.drive_file_id).setTrashed(true);
    } catch (e) {}
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('MediaKegiatan');
    sheet.deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal menghapus: ' + err.message);
  }
}

// =================================================================
// KEUANGAN
// =================================================================

function apiCreateTransaksi(token, jenis, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');

  try {
    if (!payload.tanggal || !payload.jumlah) return fail('Tanggal dan jumlah wajib diisi.');
    var sheetName = jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran';
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
    var id = Utilities.getUuid();
    sheet.appendRow([
      id,
      new Date(payload.tanggal),
      Number(payload.jumlah),
      jenis === 'pemasukan' ? (payload.sumber || '') : (payload.kategori || ''),
      payload.keterangan || '',
      payload.kegiatan_id || '',
      user.username,
      new Date()
    ]);
    return ok({ id: id });
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiUpdateTransaksi(token, jenis, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat mengedit.');

  try {
    var sheetName = jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran';
    var row = findRow_(sheetName, 'id', payload.id);
    if (!row) return fail('Transaksi tidak ditemukan.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
    sheet.getRange(row.rowIndex, 2).setValue(new Date(payload.tanggal));
    sheet.getRange(row.rowIndex, 3).setValue(Number(payload.jumlah));
    sheet.getRange(row.rowIndex, 4).setValue(jenis === 'pemasukan' ? (payload.sumber || '') : (payload.kategori || ''));
    sheet.getRange(row.rowIndex, 5).setValue(payload.keterangan || '');
    sheet.getRange(row.rowIndex, 6).setValue(payload.kegiatan_id || '');
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiDeleteTransaksi(token, jenis, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat menghapus.');

  try {
    var sheetName = jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran';
    var row = findRow_(sheetName, 'id', id);
    if (!row) return fail('Tidak ditemukan.');
    SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName).deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

// =================================================================
// BARANG (Kategori, Sumbangan, Penyaluran)
// =================================================================

function apiCreateKategori(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin yang dapat menambah kategori.');

  try {
    if (!payload.nama_kategori) return fail('Nama kategori wajib diisi.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('KategoriBarang');
    var id = Utilities.getUuid();
    sheet.appendRow([
      id,
      payload.nama_kategori,
      payload.satuan || 'pcs',
      payload.keterangan || '',
      user.username,
      new Date()
    ]);
    return ok({ id: id });
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiUpdateKategori(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var row = findRow_('KategoriBarang', 'id', payload.id);
    if (!row) return fail('Tidak ditemukan.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('KategoriBarang');
    sheet.getRange(row.rowIndex, 2).setValue(payload.nama_kategori);
    sheet.getRange(row.rowIndex, 3).setValue(payload.satuan || 'pcs');
    sheet.getRange(row.rowIndex, 4).setValue(payload.keterangan || '');
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiDeleteKategori(token, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var row = findRow_('KategoriBarang', 'id', id);
    if (!row) return fail('Tidak ditemukan.');
    SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('KategoriBarang').deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiCreateBarang(token, jenis, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');

  try {
    var sheetName = jenis === 'sumbangan' ? 'BarangSumbangan' : 'PenyaluranBarang';
    if (!payload.tanggal || !payload.kategori_id || !payload.jumlah) {
      return fail('Tanggal, kategori, dan jumlah wajib diisi.');
    }
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
    var id = Utilities.getUuid();
    if (jenis === 'sumbangan') {
      sheet.appendRow([
        id,
        new Date(payload.tanggal),
        payload.kategori_id,
        Number(payload.jumlah),
        payload.penyumbang || '',
        payload.catatan || '',
        user.username,
        new Date()
      ]);
    } else {
      sheet.appendRow([
        id,
        new Date(payload.tanggal),
        payload.kategori_id,
        Number(payload.jumlah),
        payload.penerima || '',
        payload.catatan || '',
        payload.kegiatan_id || '',
        user.username,
        new Date()
      ]);
    }
    return ok({ id: id });
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiUpdateBarang(token, jenis, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var sheetName = jenis === 'sumbangan' ? 'BarangSumbangan' : 'PenyaluranBarang';
    var row = findRow_(sheetName, 'id', payload.id);
    if (!row) return fail('Tidak ditemukan.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
    sheet.getRange(row.rowIndex, 2).setValue(new Date(payload.tanggal));
    sheet.getRange(row.rowIndex, 3).setValue(payload.kategori_id);
    sheet.getRange(row.rowIndex, 4).setValue(Number(payload.jumlah));
    sheet.getRange(row.rowIndex, 5).setValue(jenis === 'sumbangan' ? (payload.penyumbang || '') : (payload.penerima || ''));
    sheet.getRange(row.rowIndex, 6).setValue(payload.catatan || '');
    if (jenis === 'penyaluran') {
      sheet.getRange(row.rowIndex, 7).setValue(payload.kegiatan_id || '');
    }
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiDeleteBarang(token, jenis, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var sheetName = jenis === 'sumbangan' ? 'BarangSumbangan' : 'PenyaluranBarang';
    var row = findRow_(sheetName, 'id', id);
    if (!row) return fail('Tidak ditemukan.');
    SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName).deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

// =================================================================
// USERS (admin only)
// =================================================================

function apiListUsers(token) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  var users = sheetToObjects_('Users');
  return ok({
    users: users.map(function(u) {
      return {
        id: u.id,
        username: u.username,
        nama: u.nama,
        role: u.role,
        aktif: u.aktif,
        dibuat_pada: formatDate(u.dibuat_pada)
      };
    })
  });
}

function apiCreateUser(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    if (!payload.username || !payload.password || !payload.nama) {
      return fail('Username, password, dan nama wajib diisi.');
    }
    if (findRow_('Users', 'username', payload.username)) {
      return fail('Username sudah digunakan.');
    }
    var salt = Utilities.getUuid();
    var hash = hashPassword_(payload.password, salt);
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Users');
    var id = Utilities.getUuid();
    sheet.appendRow([
      id,
      payload.username,
      hash,
      salt,
      payload.nama,
      payload.role === 'admin' ? 'admin' : 'user',
      true,
      new Date()
    ]);
    return ok({ id: id });
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiUpdateUser(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var row = findRow_('Users', 'id', payload.id);
    if (!row) return fail('User tidak ditemukan.');
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Users');
    sheet.getRange(row.rowIndex, 5).setValue(payload.nama);
    sheet.getRange(row.rowIndex, 6).setValue(payload.role === 'admin' ? 'admin' : 'user');
    sheet.getRange(row.rowIndex, 7).setValue(payload.aktif !== false);
    if (payload.password) {
      var salt = Utilities.getUuid();
      var hash = hashPassword_(payload.password, salt);
      sheet.getRange(row.rowIndex, 3).setValue(hash);
      sheet.getRange(row.rowIndex, 4).setValue(salt);
    }
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

function apiDeleteUser(token, id) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');
  if (user.id === id) return fail('Tidak dapat menghapus akun sendiri.');

  try {
    var row = findRow_('Users', 'id', id);
    if (!row) return fail('User tidak ditemukan.');
    SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Users').deleteRow(row.rowIndex);
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

// =================================================================
// PENGATURAN (admin only edit, public read)
// =================================================================

function apiUpdatePengaturan(token, payload) {
  var user = getUserFromToken_(token);
  if (!user) return fail('Sesi tidak valid.');
  if (user.role !== 'admin') return fail('Hanya admin.');

  try {
    var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Pengaturan');
    var data = sheet.getDataRange().getValues();
    Object.keys(payload).forEach(function(key) {
      var found = false;
      for (var i = 1; i < data.length; i++) {
        if (data[i][0] === key) {
          sheet.getRange(i + 1, 2).setValue(payload[key]);
          sheet.getRange(i + 1, 3).setValue(new Date());
          found = true;
          break;
        }
      }
      if (!found) {
        sheet.appendRow([key, payload[key], new Date()]);
      }
    });
    return ok({});
  } catch (err) {
    return fail('Gagal: ' + err.message);
  }
}

// =================================================================
// HELPERS
// =================================================================

function formatDate(d) {
  if (!d) return '';
  if (d instanceof Date) {
    return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(d);
}