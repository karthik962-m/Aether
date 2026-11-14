@echo off
setlocal
echo ====================================================================
echo   Starting AETHER FastAPI Backend Server (Port 8000)
echo ====================================================================
cd /d "%~dp0backend"
if exist "venv\Scripts\activate.bat" (
    echo Activating Python virtual environment...
    call venv\Scripts\activate.bat
)
python run.py
pause
