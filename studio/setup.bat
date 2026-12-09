@echo off
cd /d "%~dp0"
echo Print studio setup
echo.

where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto nonode
goto nodeok

:nonode
echo Node.js 20 or newer is needed, and it was not found.
echo Install the LTS version from https://nodejs.org, then run setup.bat again.
pause
exit /b 1

:nodeok
echo Found Node.js
node --version
echo.
echo Installing the studio's parts. This can take a few minutes...
call npm install
if errorlevel 1 (
  echo.
  echo npm install did not finish. Check your internet connection and run setup.bat again.
  pause
  exit /b 1
)

echo.
echo Downloading the browser used to make PDFs...
call npx playwright install chromium
if errorlevel 1 (
  echo.
  echo The browser download did not finish. Check your internet connection and run setup.bat again.
  pause
  exit /b 1
)

echo.
where gswin64c >nul 2>nul
if not errorlevel 1 goto gsok
if exist "C:\Program Files\gs\" goto gsok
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
