@echo off
setlocal
cd /d "%~dp0"
title Noir and Gold
echo Starting Noir and Gold. Keep this window open while using the app.
call npm.cmd start -- --open
if errorlevel 1 (
  echo Startup failed. Please check the error above.
  pause
)
