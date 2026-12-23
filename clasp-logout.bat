@echo off
cd /d "%~dp0"
where clasp >nul 2>&1
if errorlevel 1 (
    echo clasp belum terpasang. Jalankan: npm install -g @google/clasp
    pause
    exit /b 1
)
call clasp logout
pause
