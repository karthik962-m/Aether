@echo off
setlocal
echo ====================================================================
echo   Starting AETHER React/Vite Frontend Server (Port 5173)
echo ====================================================================
cd /d "%~dp0frontend"
call npm run dev
pause
