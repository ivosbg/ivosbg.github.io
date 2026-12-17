@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install the current LTS from https://nodejs.org/
  pause
  exit /b 1
)

for /f %%v in ('node -p "Number(process.versions.node.split('.')[0])"') do set NODE_MAJOR=%%v
if not defined NODE_MAJOR (
  echo Could not detect your Node.js version.
  pause
  exit /b 1
)
if %NODE_MAJOR% LSS 22 (
  echo This project requires Node.js 22 or newer. You have:
  node --version
  echo Install a supported LTS version from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js and make sure npm is included in PATH.
  pause
  exit /b 1
)

if not exist "node_modules\gtfs-realtime-bindings" goto install_deps
if not exist "node_modules\fflate" goto install_deps
goto deps_ready

:install_deps
echo Installing required Node.js packages...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo Could not install dependencies. Check your internet connection and try again.
  pause
  exit /b 1
)

:deps_ready
echo.
echo Starting Sofia Motion. Open http://127.0.0.1:4173 if it does not open automatically.
start "Sofia Motion" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4173"
node server.mjs
pause
