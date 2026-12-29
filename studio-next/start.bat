@echo off
title Print studio - keep this open
cd /d "%~dp0"
if not exist node_modules (
  echo Run setup.bat first.
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed, and it was not found. Install Node.js LTS from https://nodejs.org, then double-click start.bat again.
  pause
  exit /b 1
)
rem Builds the studio when it is new or was updated, starts it, and opens the browser once it answers.
node scripts\start.mjs
if errorlevel 1 pause
