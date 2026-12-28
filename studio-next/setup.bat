@echo off
cd /d "%~dp0"
echo Print studio setup
echo.

where bun >nul 2>nul
if errorlevel 1 goto nobun
goto bunok

:nobun
echo Bun is needed, and it was not found.
echo Install it from https://bun.sh (or run: winget install Oven-sh.Bun), then run setup.bat again.
pause
exit /b 1

:bunok
echo Found Bun
bun --version
echo.
echo Installing the studio's parts. This can take a few minutes...
call bun install
if errorlevel 1 (
  echo.
  echo bun install did not finish. Check your internet connection and run setup.bat again.
  pause
  exit /b 1
)

echo.
echo Downloading the browser used to make PDFs...
call bunx playwright install chromium
if errorlevel 1 (
  echo.
  echo The browser download did not finish. Check your internet connection and run setup.bat again.
  pause
  exit /b 1
)

echo.
where gswin64c >nul 2>nul
if not errorlevel 1 goto gsok
where gswin32c >nul 2>nul
if not errorlevel 1 goto gsok
where gs >nul 2>nul
if not errorlevel 1 goto gsok
echo Optional: install Ghostscript for CMYK
echo   winget install ArtifexSoftware.GhostScript
echo Without it, the studio still makes RGB files, but not CMYK ones.
goto done

:gsok
echo Ghostscript found. CMYK export is ready.

:done
echo.
echo Setup finished. Double-click start.bat to open the studio.
pause
