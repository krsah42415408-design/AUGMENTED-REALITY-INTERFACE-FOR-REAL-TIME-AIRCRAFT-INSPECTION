@echo off
echo Starting A320 Virtual Maintenance System...

echo Starting Backend Server on port 3000...
start cmd /k "cd backend && ""C:\Program Files\nodejs\node.exe"" server.js"

echo Starting Frontend Server on port 8080...
start cmd /k "python -m http.server 8080"

echo Both servers are starting in separate windows.
echo Once the frontend server is ready, open your browser to: http://localhost:8080/web/auth/login.html
pause
