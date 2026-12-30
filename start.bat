@echo off
cd /d "%~dp0"
if not exist node_modules call npm install || goto :error
call npm run build || goto :error
start "" http://127.0.0.1:4500/admin
call npm start
:error
pause
