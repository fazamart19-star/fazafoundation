/**
 * Setup.gs
 * Jalankan fungsi initSetup() SEKALI untuk membuat semua sheet, header,
 * akun admin awal, dan pengaturan default.
 *
 * Cara menjalankan:
 * 1. Buka Apps Script Editor (Extensions > Apps Script dari spreadsheet).
 * 2. Pastikan SPREADSHEET_ID di Config.gs sudah benar.
 * 3. Pastikan DRIVE_FOLDER_ID di Config.gs sudah benar.
 * 4. Project Settings > Script Properties: tambah ADMIN_PASSWORD_AWAL (min. 8 karakter).
 * 5. Pilih fungsi initSetup di dropdown, klik Run.
 * 6. Beri izin akses jika diminta.
 */

/**
 * Ambil password admin dari Script Property ADMIN_PASSWORD_AWAL.
 * Password sengaja tidak ditulis di kode karena repo GitHub-nya publik. Property dihapus
 * setelah dipakai, sehingga initSetup/resetAdminPassword tidak bisa dipicu orang lain.
 */
function ambilPasswordAwal_() {
  var password = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD_AWAL');
  if (!password || password.length < 8) {
    throw new Error('Isi dulu Script Property ADMIN_PASSWORD_AWAL (min. 8 karakter) di Project Settings, lalu jalankan lagi.');
  }
  return password;
}

function hapusPasswordAwal_() {
  PropertiesService.getScriptProperties().deleteProperty('ADMIN_PASSWORD_AWAL');
}

function initSetup() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

  // Hapus sheet default jika masih ada dan kosong
  var defaultSheet = ss.getSheetByName('Sheet1');

  var sheets = {
    'Users': ['id', 'username', 'password_hash', 'salt', 'nama', 'role', 'aktif', 'dibuat_pada'],
    'Kegiatan': ['id', 'judul', 'deskripsi', 'tanggal', 'lokasi', 'folder_drive_id', 'dibuat_oleh', 'dibuat_pada'],
    'MediaKegiatan': ['id', 'kegiatan_id', 'drive_file_id', 'tipe', 'nama_file', 'url', 'diupload_pada', 'diupload_oleh'],
    'Pemasukan': ['id', 'tanggal', 'jumlah', 'sumber', 'keterangan', 'kegiatan_id', 'dibuat_oleh', 'dibuat_pada'],
    'Pengeluaran': ['id', 'tanggal', 'jumlah', 'kategori', 'keterangan', 'kegiatan_id', 'dibuat_oleh', 'dibuat_pada'],
    'KategoriBarang': ['id', 'nama_kategori', 'satuan', 'keterangan', 'dibuat_oleh', 'dibuat_pada'],
    'BarangSumbangan': ['id', 'tanggal', 'kategori_id', 'jumlah', 'penyumbang', 'catatan', 'dibuat_oleh', 'dibuat_pada'],
    'PenyaluranBarang': ['id', 'tanggal', 'kategori_id', 'jumlah', 'penerima', 'catatan', 'kegiatan_id', 'dibuat_oleh', 'dibuat_pada'],
    'Pengaturan': ['key', 'value', 'diperbarui_pada']
  };

  Object.keys(sheets).forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, sheets[name].length).setValues([sheets[name]]);
      sheet.getRange(1, 1, 1, sheets[name].length)
        .setFontWeight('bold')
        .setBackground('#D85A30')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
  });

  // Hapus Sheet1 default jika kosong
  if (defaultSheet && defaultSheet.getLastRow() <= 1 && defaultSheet.getName() === 'Sheet1') {
    if (ss.getSheets().length > 1) {
      ss.deleteSheet(defaultSheet);
    }
  }

  // Buat akun admin awal jika belum ada
  var usersSheet = ss.getSheetByName('Users');
  if (usersSheet.getLastRow() <= 1) {
    var salt = Utilities.getUuid();
    var passwordHash = hashPassword_(ambilPasswordAwal_(), salt);
    usersSheet.appendRow([
      Utilities.getUuid(),
      'admin',
      passwordHash,
      salt,
      'Administrator',
      'admin',
      true,
      new Date()
    ]);
    hapusPasswordAwal_();
    Logger.log('Akun admin awal berhasil dibuat. Username: admin');
  }

  // Isi pengaturan default
  var settingsSheet = ss.getSheetByName('Pengaturan');
  if (settingsSheet.getLastRow() <= 1) {
    var defaults = [
      ['nama_yayasan', 'Faza Foundation', new Date()],
      ['motto', 'Peduli · Berbagi · Berdampak', new Date()],
      ['tentang_kami', 'Faza Foundation adalah yayasan sosial yang berkomitmen untuk membantu sesama melalui kegiatan kemanusiaan, pendidikan, dan pemberdayaan masyarakat. Kami percaya bahwa setiap tindakan kecil dapat memberikan dampak besar bagi mereka yang membutuhkan.', new Date()],
      ['visi', 'Menjadi yayasan sosial yang amanah dan berdampak luas dalam meningkatkan kesejahteraan masyarakat.', new Date()],
      ['misi', 'Menyalurkan bantuan kepada yang membutuhkan dengan transparan dan tepat sasaran.\nMengembangkan program pemberdayaan yang berkelanjutan.\nMembangun kepedulian sosial di tengah masyarakat.', new Date()],
      ['alamat', 'Malang, Jawa Timur, Indonesia', new Date()],
      ['kontak_email', '[email protected]', new Date()],
      ['kontak_telp', '+62 812 3456 7890', new Date()],
      ['instagram', '@fazafoundation', new Date()],
      ['facebook', 'Faza Foundation', new Date()],
      ['nomor_rekening', 'BCA 1234567890 a.n. Faza Foundation', new Date()]
    ];
    settingsSheet.getRange(2, 1, defaults.length, 3).setValues(defaults);
  }

  SpreadsheetApp.flush();
  Logger.log('Setup selesai. Silakan deploy web app.');
}

/**
 * Reset password admin jika lupa. Isi Script Property ADMIN_PASSWORD_AWAL
 * dengan password baru, lalu jalankan fungsi ini dari editor.
 */
function resetAdminPassword() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var usersSheet = ss.getSheetByName('Users');
  var data = usersSheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][1] === 'admin') {
      var salt = Utilities.getUuid();
      var hash = hashPassword_(ambilPasswordAwal_(), salt);
      usersSheet.getRange(i + 1, 3).setValue(hash);
      usersSheet.getRange(i + 1, 4).setValue(salt);
      hapusPasswordAwal_();
      Logger.log('Password admin telah direset ke isi ADMIN_PASSWORD_AWAL.');
      return;
    }
  }
  Logger.log('Akun admin tidak ditemukan. Jalankan initSetup() terlebih dahulu.');
}

/**
 * Pastikan folder Drive media publik agar foto/video bisa ditampilkan di web app.
 * Jalankan sekali setelah setup, atau saat ada error "Access denied" saat upload media.
 */
function setupDriveFolderSharing() {
  try {
    var folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    Logger.log('Folder media berhasil diset menjadi publik (anyone with link can view).');
    Logger.log('Sub-folder kegiatan dan file di dalamnya akan otomatis inherit setting ini.');

    // Also set existing subfolders and files
    var subfolders = folder.getFolders();
    var subCount = 0;
    while (subfolders.hasNext()) {
      var sub = subfolders.next();
      try {
        sub.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        subCount++;
        var files = sub.getFiles();
        while (files.hasNext()) {
          try {
            files.next().setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          } catch (e) {}
        }
      } catch (e) {
        Logger.log('Gagal set sharing untuk sub-folder ' + sub.getName() + ': ' + e.message);
      }
    }
    Logger.log('Setting sharing diterapkan ke ' + subCount + ' sub-folder.');
  } catch (err) {
    Logger.log('Error: ' + err.message);
    Logger.log('Pastikan DRIVE_FOLDER_ID di Config.gs benar dan akun Anda memiliki akses edit ke folder tersebut.');
  }
}