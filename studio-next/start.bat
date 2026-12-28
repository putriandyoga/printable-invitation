@echo off
title Print studio - keep this open
cd /d "%~dp0"
if not exist node_modules (
  echo Run setup.bat first.
  pause
  exit /b 1
)
if not exist .next (
  echo Building the studio for the first time...
  call bun run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
start "" http://localhost:3000
call bun run start
if errorlevel 1 pause
