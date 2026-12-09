# Print studio

## What this is

The print studio makes wedding stationery for your clients. You pick a couple, a theme and their details. The studio draws every piece and exports print-ready PDF files. It works on your own computer and needs no internet once it is set up.

## One-time setup

You do this once, on the Windows computer you will use.

1. Install Node.js (the program that runs the studio). Go to nodejs.org and download the LTS version. Run the installer and accept the defaults.
2. Double-click `setup.bat` in the `studio` folder.
3. Wait until you see "Setup finished". It downloads some parts, so you need internet for this step only.
4. Optional, for CMYK files: install Ghostscript. Open Command Prompt and type `winget install ArtifexSoftware.GhostScript`, then press Enter. `setup.bat` shows this line if Ghostscript is missing.

## Starting the studio each day

1. Double-click `start.bat`.
2. A black window opens and your browser shows the studio. Keep the black window open while you work.
3. If the browser does not open, go to http://127.0.0.1:4173/ yourself.
4. When you are done, close the black window.

## Making an order

1. Add a new couple. Type the bride and groom names.
2. Choose a theme. The theme sets the colours, fonts and style.
3. Fill in the details: dates, times, venues and addresses. Pick the events (akad and resepsi, or resepsi only) and the language.
4. Choose the pieces you want. For now the Sunflower keepsake set is ready; more pieces come later.
5. Look at the "Check before printing" list. Fix anything it warns about.
6. Tick CMYK if you also want a CMYK file, then click Export PDF.
7. Click Open folder to see the files. They are saved in `studio-data\projects\<couple>\exports`.

## Printing

1. Paper size: print at the paper size the PDF was made for. In the print window choose "Actual size" or 100% scale. Never choose "Fit to page", because it shrinks the design.
2. Bleed: the design runs 3 mm past the final edge so there is no white line after cutting. Crop marks show where to cut. They sit outside the bleed.
3. CMYK: print shops mix their colours from CMYK inks, so colours can look a little different from your screen. Before a large run, print one sample at the shop and check the mahogany and sunflower gold colours. The RGB file is always saved next to the CMYK one, so you can use either.

## Where your projects live and how to back them up

Every couple is saved in the `studio-data` folder. It sits next to the `studio` folder.

To back up, copy the whole `studio-data` folder to a USB drive or cloud drive. Do this after each finished order. To restore, copy it back to the same place.

## If something goes wrong

- The black window says "Could not start" and "address already in use". The studio is probably already open in another black window. Close that window and double-click `start.bat` again.
- The studio says "Install Ghostscript to export CMYK". CMYK export needs Ghostscript. Follow step 4 of the one-time setup, then restart the studio. You can still export the RGB file meanwhile.
- A warning appears in "Check before printing". The studio found a piece it cannot print correctly, for example a language or event the piece does not support. Read the warning and change the details, or leave that piece out.
- `start.bat` says "Run setup.bat first." Double-click `setup.bat` and wait for it to finish.

## Keep your designs private

The GitHub repository putriandyoga/printable-invitation is public. Anyone can see your designs. Before you sell, make it private:

1. Open the repository on github.com.
2. Go to Settings, then General.
3. Scroll down to Danger Zone and click Change visibility.
4. Choose Make private and confirm.
