@echo off
title norvik store
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js 22.5 or newer is required. Install it from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)
echo Starting norvik at http://localhost:3000 ...
start "" "http://localhost:3000"
node server.js
pause
