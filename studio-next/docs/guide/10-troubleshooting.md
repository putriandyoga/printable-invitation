# Troubleshooting

## "This couple was changed in another tab"

The same couple is open twice and the other one saved first. Nothing was overwritten, but your latest edits here were not saved.

1. Note anything you just typed.
2. Click **Reload**.
3. Type it again, and keep only one tab per couple.

You can also meet this after using the old studio on the same couple.

## "Not saved"

The top of the page shows why. Click **Try again**. Check that the black window is still open and that your disk is not full.

## The port is already in use

The window says "address already in use" (EADDRINUSE).

- Most likely the studio is already running in another window. Use that one, or close it and start again.
- With `bun run dev` you may not see that message: it picks another port, such as 3001. If so, check for another studio window first.
- If another program needs port 3000, start the studio on another port. On Windows, run `set PORT=3001` in Command Prompt in the `studio-next` folder, then `bun run start` (or `bun run dev`), and open `http://localhost:3001`.

## "This address isn't allowed to use the studio"

Open the studio at `http://localhost:3000` on the computer that runs it. It deliberately does not answer to other computers, phones or other addresses.

## Ghostscript is not found, or CMYK is greyed out

1. Install Ghostscript (see [Setting up](01-setup.md)).
2. Close the studio completely and start it again.
3. Look at **Settings**. It should say **Installed**.

You can still export the RGB files meanwhile.

## An export fails and mentions a browser or an "executable"

The hidden browser that makes PDFs is missing. In the `studio-next` folder run `bunx playwright install chromium`, or run `setup.bat` again, then export once more.

## A warning about photos

- "No pre-wedding photos yet": add photos, or ignore it for a proof.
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
