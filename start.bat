@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Secondhand Market Server

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js is not installed.
  echo     Download the LTS version from https://nodejs.org , install it, then double-click this file again.
  pause
  exit /b 1
)

node setup.js
if errorlevel 1 (
  pause
  exit /b 1
)

if not exist node_modules (
  echo.
  echo Installing packages, this takes about a minute...
  call npm install
  if errorlevel 1 (
    echo [!] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo.
echo Starting server... the browser will open in a few seconds.
echo Keep this window open while using the site. Close it or press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 6 /nobreak >nul && start http://localhost:3000"
node server.js
echo.
echo Server stopped.
pause
