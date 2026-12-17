@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or newer is required.
  echo Install it from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist "node_modules\gtfs-realtime-bindings" goto install_deps
if not exist "node_modules\fflate" goto install_deps
goto deps_ready

:install_deps
echo Installing required packages...
call npm install
if errorlevel 1 (
  echo Could not install dependencies. Check your internet connection.
  pause
  exit /b 1
)

:deps_ready
start "Sofia Motion" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4173"
node server.mjs
pause
