/**
 * Config.gs
 * Konfigurasi global aplikasi.
 *
 * PENTING: Ganti SPREADSHEET_ID dan DRIVE_FOLDER_ID sesuai milik Anda.
 */

var CONFIG = {
  // ID spreadsheet (ambil dari URL Google Sheets)
  SPREADSHEET_ID: '1U6SyJbkLoR-DZcTjatfMUO18vMoiXrDTjBlZUqbJ4oE',

  // ID folder Google Drive untuk media kegiatan
  DRIVE_FOLDER_ID: '13dZZ_bQpxmJ-Nfd8tH55G9PKQRaqeJlY',

  // Masa berlaku sesi login (dalam milidetik). Default: 7 hari.
  SESSION_DURATION_MS: 7 * 24 * 60 * 60 * 1000,

  // Versi aplikasi (untuk cache busting jika perlu)
  APP_VERSION: '1.0.0'
};