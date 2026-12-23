@echo off
cd /d "%~dp0"
where clasp >nul 2>&1
if errorlevel 1 (
    echo clasp belum terpasang. Jalankan: npm install -g @google/clasp
    pause
    exit /b 1
)
if not exist ".clasp.json" (
    echo .clasp.json belum ada. Jalankan clasp-pull.bat terlebih dahulu.
    pause
    exit /b 1
)
set /p CONFIRM=Push akan menimpa kode di Apps Script. Lanjut? (Y/N):
if /i not "%CONFIRM%"=="Y" (
    echo Dibatalkan.
    pause
    exit /b 0
)
call clasp push
pause
