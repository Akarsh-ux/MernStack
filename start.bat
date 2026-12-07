@echo off
setlocal
title StockPro - Inventory and Stock Management
cd /d "%~dp0"

echo ==============================================
echo   StockPro - Inventory and Stock Management
echo ==============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed.
  echo         Download the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist "backend\.env" (
  copy "backend\.env.example" "backend\.env" >nul
  echo [INFO] Created backend\.env
  echo        Open backend\.env and set MONGO_URI and JWT_SECRET, then run start.bat again.
  echo.
  pause
  exit /b 0
)

if not exist "frontend\.env" (
  copy "frontend\.env.example" "frontend\.env" >nul
)

echo [1/4] Installing backend packages (first run only, may take a minute)...
pushd backend
if not exist node_modules call npm install
if errorlevel 1 (
  echo [ERROR] Backend package installation failed.
  popd
  pause
  exit /b 1
)
popd

echo [2/4] Installing frontend packages (first run only, may take a minute)...
pushd frontend
if not exist node_modules call npm install
if errorlevel 1 (
  echo [ERROR] Frontend package installation failed.
  popd
  pause
  exit /b 1
)
popd

echo [3/4] Starting backend API on http://localhost:5000 ...
start "StockPro Backend" cmd /k "cd /d ""%~dp0backend"" && npm run dev"

echo [4/4] Starting frontend on http://localhost:5173 ...
start "StockPro Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

echo.
echo Opening the app in your browser in a few seconds...
timeout /t 6 /nobreak >nul
start "" http://localhost:5173

echo.
echo Both servers are running in their own windows.
echo Close those windows to stop the application.
echo.
pause
endlocal
