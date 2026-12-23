/**
 * Utils.gs
 * Fungsi utilitas: hashing password, token sesi, formatting.
 */

/**
 * Hash password menggunakan SHA-256 dengan salt.
 */
function hashPassword_(password, salt) {
  var combined = password + ':' + salt;
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, combined, Utilities.Charset.UTF_8);
  return digest.map(function(byte) {
    return ('0' + (byte & 0xFF).toString(16)).slice(-2);
  }).join('');
}

/**
 * Verifikasi password terhadap hash yang tersimpan.
 */
function verifyPassword_(password, salt, expectedHash) {
  return hashPassword_(password, salt) === expectedHash;
}

/**
 * Buat token sesi baru. Format: userId.timestampExpiry.signature
 */
function createSessionToken_(userId) {
  var expiry = new Date().getTime() + CONFIG.SESSION_DURATION_MS;
  var payload = userId + '.' + expiry;
  var secret = getSessionSecret_();
  var signature = Utilities.computeHmacSha256Signature(payload, secret)
    .map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); })
    .join('');
  return payload + '.' + signature;
}

/**
 * Verifikasi token sesi. Return userId jika valid, null jika tidak.
 */
function verifySessionToken_(token) {
  if (!token) return null;
  var parts = token.split('.');
  if (parts.length !== 3) return null;

  var userId = parts[0];
  var expiry = parseInt(parts[1], 10);
  var signature = parts[2];

  if (isNaN(expiry) || new Date().getTime() > expiry) return null;

  var payload = userId + '.' + expiry;
  var secret = getSessionSecret_();
  var expected = Utilities.computeHmacSha256Signature(payload, secret)
    .map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); })
    .join('');

  return signature === expected ? userId : null;
}

/**
 * Ambil atau buat secret untuk HMAC sesi. Tersimpan di Script Properties.
 */
function getSessionSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', secret);
  }
  return secret;
}

/**
 * Helper: konversi sheet rows ke array of objects.
 */
function sheetToObjects_(sheetName) {
  var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var result = [];
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = data[i][j];
    }
    result.push(obj);
  }
  return result;
}

/**
 * Helper: cari baris berdasarkan nilai kolom tertentu. Return {rowIndex, data} atau null.
 */
function findRow_(sheetName, columnName, value) {
  var sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return null;
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var colIndex = headers.indexOf(columnName);
  if (colIndex === -1) return null;

  for (var i = 1; i < data.length; i++) {
    if (data[i][colIndex] === value) {
      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        obj[headers[j]] = data[i][j];
      }
      return { rowIndex: i + 1, data: obj, headers: headers };
    }
  }
  return null;
}

/**
 * Helper: dapatkan user dari token sesi.
 */
function getUserFromToken_(token) {
  var userId = verifySessionToken_(token);
  if (!userId) return null;
  var row = findRow_('Users', 'id', userId);
  if (!row || !row.data.aktif) return null;
  return {
    id: row.data.id,
    username: row.data.username,
    nama: row.data.nama,
    role: row.data.role
  };
}

/**
 * Wrapper response sukses/gagal.
 */
function ok(data) { return { success: true, data: data }; }
function fail(message) { return { success: false, error: message }; }