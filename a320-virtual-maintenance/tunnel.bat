@echo off
echo ===================================================
echo   A320 Virtual Maintenance System - Public Tunnel
echo ===================================================
echo.
echo Starting Backend Server (also serves frontend)...
start "A320 Backend" /D "%~dp0backend" cmd /c "node server.js"

echo Waiting for server to start...
timeout /t 3 /nobreak >nul

echo.
echo Starting public tunnel on port 3000...
echo Your shareable link will appear below:
echo ---------------------------------------------------
npx -y localtunnel --port 3000
pause
