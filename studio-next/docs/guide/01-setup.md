# Setting up

The print studio makes wedding stationery for your couples. You pick a theme, type the couple's details once, and it draws every piece and saves print-ready PDF files. It runs on your own computer. Once it is set up it does not need the internet.

You do this chapter once on each computer.

## What you need

- **Bun**, the program that installs and starts the studio.
- **Node.js** (the LTS version), which runs the studio. Get it from nodejs.org.
- **The studio folder**, `studio-next`, on your computer.
- **Ghostscript**, only if you want CMYK files for a print shop.
- Internet, for the setup only.

## On Windows: the easy way

1. Install Node.js: download the LTS installer from nodejs.org and accept the defaults.
2. Install Bun: open Command Prompt, type `winget install Oven-sh.Bun` and press Enter. You can also get it from bun.sh.
3. Open the `studio-next` folder and double-click `setup.bat`.
4. Wait until you see "Setup finished". It downloads the studio's parts and the hidden browser that makes the PDFs, so it can take a few minutes.

To start the studio afterwards, double-click `start.bat`. A black window opens, and your browser opens the studio at `http://localhost:3000` as soon as it is ready. Keep the black window open while you work. The first start takes a minute or two longer because the studio is built first. If the studio is already running, `start.bat` just opens it in the browser.

## By hand (any computer)

Open a terminal in the `studio-next` folder and run these one at a time.

1. `bun install`
2. `bunx playwright install chromium` (once; this is the browser that makes the PDFs)
3. `bun run dev`
4. Open `http://localhost:3000` in your browser.

To stop the studio, press Ctrl+C in the terminal.

## Ghostscript, for CMYK

Print shops sometimes ask for CMYK files. Ghostscript makes them. Without it the studio still makes normal RGB PDFs.

1. On Windows, open Command Prompt and type `winget install ArtifexSoftware.GhostScript`, or download the 64-bit installer from ghostscript.com.
2. Close the studio and start it again.
3. Check it: open **Settings** in the studio. Under "Ghostscript (CMYK export)" it should say **Installed** and show where it is. If it says **Not found**, see [Troubleshooting](10-troubleshooting.md).

![The Settings page: data folder and Ghostscript status](img/settings.png)

## Where your work is kept

Every couple is saved in a folder called `studio-data`. It sits next to the `studio-next` folder, so the old studio and this one share the same couples. Use only one of the two studios at a time.

Open **Settings** to see the exact path.

To keep the couples somewhere else, set `DATA_DIR` before you start the studio. The old studio does not read this setting, so the two then stop sharing couples. On Windows, run `setx DATA_DIR "D:\Wedding data"` once in Command Prompt, close that window, then double-click `start.bat`. Copy your old `studio-data` contents to the new place first.

## After the studio is updated

When you receive a new version of the studio, run `setup.bat` again, then double-click `start.bat`. It notices the new version and builds it before it opens, which takes a minute or two that one time. Your couples are not affected.

## Later: putting the studio online

The studio is made for one person on one computer. **It has no login.** Do not put it on the internet until a login has been added, or anyone who finds it can read your couples' details. When that day comes, give this list to whoever sets it up:

- The studio only answers to `localhost` by default. Set `ALLOWED_HOSTS` to the web address (comma separated if there are several).
- Behind a reverse proxy, set `TRUST_PROXY=1`, only if that proxy sets the forwarded host itself.
- A PDF is made while the browser waits. A large export can take a minute or more, so the proxy's time limit must be generous.
- Run one copy of the studio only, on a computer or small server that can run the PDF browser and Ghostscript.
