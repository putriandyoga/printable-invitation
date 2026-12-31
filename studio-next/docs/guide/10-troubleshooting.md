# Troubleshooting

## "This couple was changed in another tab"

The same couple is open twice and the other one saved first. Nothing was overwritten, but your latest edits here were not saved.

1. Note anything you just typed.
2. Click **Reload**.
3. Type it again, and keep only one tab per couple.

Until you click **Reload**, nothing is saved and **Change theme** is greyed out.

You can also meet this after using the old studio on the same couple.

## "Not saved"

The top of the page shows why. Click **Try again**. Check that the black window is still open and that your disk is not full. If the black window was closed, double-click `start.bat` first, then click **Try again**. Don't close or reload the tab until it says **Saved**. If the tab does close first, this browser keeps the edits: open the couple again once the studio is running, and choose **Restore** on the **Restore unsaved edits?** banner (see [Saving](02-daily.md#saving)).

"The studio did not answer in time" means a save had no answer after 20 seconds, so the studio stopped waiting. Check the black window, then click **Try again**. If the slow save did arrive after all, you may then see "This couple was changed in another tab"; see above.

## "Not exported: the latest changes aren't saved"

The Export tab saves your changes before it makes a PDF. That save failed, so nothing was exported: the PDF would not have matched the screen. Fix it as for **Not saved** above, then export again.

## "Not downloaded: the latest changes aren't saved"

**Download data** and **Download data and photos** save your changes first, so the file matches the screen. That save failed, so nothing was downloaded. Fix it as for **Not saved** or the "changed in another tab" message above, then download again.

## The browser asks "Leave site?" or "Reload site?"

The studio asks this when you close or reload the tab while a change isn't saved yet: it is still waiting to be saved, it is being saved, or its save failed. Choose **Cancel** and wait until the top of the page says **Saved**. If it says **Not saved**, see above. If you leave anyway, the next time you open the couple in this browser it offers those changes back (**Restore unsaved edits?**).

## "Your latest edits are not saved. Leave this couple anyway?"

You clicked a link to another page of the studio, such as **Couples** in the menu, while a change on the couple's page could not be saved. The studio always tries to save first and only asks when that fails. Choose **Cancel** to stay, then fix it as for **Not saved** above. Choosing **OK** leaves. The changes stay in this browser tab for a few minutes: open the couple again and the studio tries to save them, or shows "This couple was changed in another tab" if the couple was saved elsewhere meanwhile. If you close or reload the tab instead, the next visit to the couple offers them back with **Restore unsaved edits?**. The browser's own back button does not ask, so wait for **Saved** before using it.

## The port is already in use

The window says "address already in use" (EADDRINUSE).

- Most likely the studio is already running in another window. `start.bat` notices this and just opens it, so this message comes from a studio started another way. Use that one, or close it and start again.
- With `bun run dev` you may not see that message: it picks another port, such as 3001. If so, check for another studio window first.
- If another program needs port 3000, start the studio on another port. On Windows, run `set PORT=3001` in Command Prompt in the `studio-next` folder, then `bun run start` (or `bun run dev`), and open `http://localhost:3001`.

## "This address isn't allowed to use the studio"

Open the studio at `http://localhost:3000` on the computer that runs it. It deliberately does not answer to other computers, phones or other addresses.

## Ghostscript is not found, or CMYK is greyed out

The CMYK box stays grey for a moment while the studio checks for Ghostscript. If it stays grey, the line under it says why: Ghostscript is not installed, or the check failed (click **Check again**).

1. Install Ghostscript (see [Setting up](01-setup.md)).
2. Close the studio completely and start it again.
3. Look at **Settings**. It should say **Installed**.

You can still export the RGB files meanwhile.

## "The PDF maker isn't installed"

The hidden browser that makes the PDFs is missing; the Export tab says so and links here. Run `setup.bat` again, or in the `studio-next` folder run `bunx playwright install chromium`, then export once more. You do not need to restart the studio.

## A warning about photos

- "No pre-wedding photos yet": add photos, or ignore it for a proof.
- "None of the chosen photos are left": the photos picked for the photo prints were all removed. They print every pre-wedding photo instead (or placeholders if there are none). Choose again in the piece's options in **Pieces**.
- "isn't one of this couple's photos any more": choose another photo in the piece's options.
- "A photo didn't load": the file is missing from the data folder. Remove it in **Photos** and upload it again.
- "prints at about ... dpi": use a larger file.

## Other warnings

- "No event date yet": fill in the date in **Details**.
- "still shows the sample": write your own in **Texts**.
- A piece that does not support the language or the events: change the details or leave that piece out.

## Fonts look wrong or plain

While the preview says "Loading the theme's fonts...", wait. If it stays wrong, refresh the page. The fonts are files inside the studio, so you do not need to install them. If it still happens, run `setup.bat` again.

## Something else

Close the black window, start again and retry. If it still fails, copy the words from the error and from the black window and send them to your developer. Your couples are safe in `studio-data`.
