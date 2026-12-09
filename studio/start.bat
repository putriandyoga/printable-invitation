@echo off
title Print studio — keep this open
cd /d "%~dp0"
if not exist node_modules (
  echo Run setup.bat first.
  pause
  exit /b 1
)
node server\main.js
if errorlevel 1 pause
