/**
 * Api.gs
 * API JSON untuk tampilan di GitHub Pages.
 *
 * Permintaan : POST text/plain berisi JSON { fn, args }
 *              args sama persis dengan argumen google.script.run
 *              (token sesi = argumen pertama, kecuali fungsi publik).
 * Balasan    : hasil fungsi apa adanya, { success: true, data } atau
 *              { success: false, error }. Gangguan di luar fungsi diberi `code`.
 *
 * Fungsi baru yang dipanggil App.html WAJIB didaftarkan di apiFns_().
 * Token dan role dicek di dalam masing-masing fungsi (getUserFromToken_).
 *
 * KEAMANAN: fungsi global yang namanya TIDAK diakhiri garis bawah bisa dipanggil
 * siapa saja lewat google.script.run dari link /exec. Fungsi pembantu yang
 * sensitif harus diakhiri garis bawah, mis. getSessionSecret_().
 */
function apiFns_() {
  return {
    // Publik (tanpa token)
    apiLogin: apiLogin,
    apiGetPublicData: apiGetPublicData,
    apiGetMedia: apiGetMedia,

    // Perlu token
    apiVerifySession: apiVerifySession,
    apiGetUserData: apiGetUserData,

    apiCreateKegiatan: apiCreateKegiatan,
    apiUpdateKegiatan: apiUpdateKegiatan,
    apiDeleteKegiatan: apiDeleteKegiatan,
    apiUploadMedia: apiUploadMedia,
    apiDeleteMedia: apiDeleteMedia,

    apiCreateTransaksi: apiCreateTransaksi,
    apiUpdateTransaksi: apiUpdateTransaksi,
    apiDeleteTransaksi: apiDeleteTransaksi,

    apiCreateKategori: apiCreateKategori,
    apiUpdateKategori: apiUpdateKategori,
    apiDeleteKategori: apiDeleteKategori,
    apiCreateBarang: apiCreateBarang,
    apiUpdateBarang: apiUpdateBarang,
    apiDeleteBarang: apiDeleteBarang,

    apiListUsers: apiListUsers,
    apiCreateUser: apiCreateUser,
    apiUpdateUser: apiUpdateUser,
    apiDeleteUser: apiDeleteUser,

    apiUpdatePengaturan: apiUpdatePengaturan
  };
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return apiError_('BAD_REQUEST', 'Format permintaan tidak valid.');
  }
  if (!req || typeof req.fn !== 'string') return apiError_('BAD_REQUEST', 'Nama fungsi wajib diisi.');
  var args = req.args === undefined ? [] : req.args;
  if (!Array.isArray(args)) return apiError_('BAD_REQUEST', 'Argumen harus berupa array.');

  var fns = apiFns_();
  if (!Object.prototype.hasOwnProperty.call(fns, req.fn)) {
    return apiError_('NOT_ALLOWED', 'Fungsi tidak diizinkan: ' + req.fn);
  }

  try {
    return jsonOut_(fns[req.fn].apply(null, args));
  } catch (err) {
    console.error('API ' + req.fn + ': ' + (err && err.stack ? err.stack : err));
    return apiError_('SERVER', 'Terjadi kesalahan di server. Coba lagi sebentar lagi.');
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function apiError_(code, message) {
  return jsonOut_({ success: false, code: code, error: message });
}
