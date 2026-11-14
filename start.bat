@echo off
setlocal
echo ====================================================================
echo   Starting AETHER — AI-Powered Research Gap Discovery Platform
echo ====================================================================
echo.
echo [1/2] Launching Backend server at http://127.0.0.1:8000 ...
start "AETHER Backend (FastAPI)" cmd /k "cd /d ""%~dp0backend"" && if exist ""venv\Scripts\activate.bat"" (call venv\Scripts\activate.bat) && python run.py"

echo [2/2] Launching Frontend server at http://localhost:5173 ...
start "AETHER Frontend (Vite/React)" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

echo.
echo Both servers have been launched in separate terminal windows!
echo - Frontend Web UI: http://localhost:5173
echo - Backend API Docs: http://127.0.0.1:8000/docs
echo - API Health Check: http://127.0.0.1:8000/api/health
echo.
