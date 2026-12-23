@echo off
cd /d "%~dp0"
set SCRIPT_ID=1Kr8LntmaQNAQAcrv8lURsbGtQUjCk_5vxLyoVfDrjZBg38FWOoKycFpm
where clasp >nul 2>&1
if errorlevel 1 (
    echo clasp belum terpasang. Jalankan: npm install -g @google/clasp
    pause
    exit /b 1
)
if not exist ".clasp.json" (
    echo .clasp.json belum ada, melakukan clone project...
    call clasp clone %SCRIPT_ID%
) else (
    call clasp pull
)
pause
