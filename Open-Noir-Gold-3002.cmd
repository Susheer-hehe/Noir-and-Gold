@echo off
setlocal
cd /d "%~dp0"
title Noir and Gold - 3002
echo Keep this window open while using Noir and Gold.
call npm.cmd run start:3002
if errorlevel 1 pause
