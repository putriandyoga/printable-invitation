# Backups, downloads and import

## Back up everything

Your couples live in the `studio-data` folder (see **Settings** for the path). After each finished order:

1. Close the studio.
2. Copy the whole `studio-data` folder to a USB drive or cloud drive.

To restore, copy it back to the same place.

Inside it, each couple has a folder in `projects` with:

- `project.json`: the couple's details, pieces and options;
- `project.json.bak`: the version before the last save;
- `photos`: the pictures;
- `exports`: the PDFs;
- `trash`: old QR and map images (only if there are any);
- `event-images.json`: which pictures were uploaded as a QR or map image.

QR and map images you upload are stored with names that start with `event-`; couple photos never get such a name.

### The trash folder

When you replace or clear a QR or map image, the old file moves to the couple's `trash` folder once nothing uses it any more. That includes `project.json.bak`, so the file stays in `photos` until the couple is saved once more. A picture uploaded in the last 10 minutes is never moved. Only `event-` pictures can go to `trash`. Couple photos never do, even after you remove them from **Photos**.

If the couple needs a file from `trash` again, for example after you put `project.json.bak` back, the studio moves it back to `photos` when the couple is opened. Files that have been in `trash` for 30 days are deleted.

You can delete the `trash` folder by hand at any time; the couple loses nothing it still uses (only an older `project.json.bak` you put back could then miss a QR or map image). It is not part of **Download the file and photos (.zip)**.

## Back up one couple

1. Open the couple and click **Back up** at the top.
2. Choose:
   - **Download the couple file (.json)**: one small file with details, texts and options, but no pictures;
   - **Download the file and photos (.zip)**: the same and every file in the couple's photos folder, including QR and map images.

The download saves your latest changes first. If they cannot be saved, nothing is downloaded; see [Troubleshooting](10-troubleshooting.md).

PDFs are not included. Export them again, or copy the `exports` folder.

## Import

1. On **Couples**, click **Import a couple**.
2. Choose a `.json` or `.zip` file made by the studio.

Import always makes a new couple and never replaces one you have. A window then says how many photos came in, and names any photos, location QR codes or venue maps that were missing from the file. Click **Open couple** to go to it, or **Close** to stay on the list.

![The window after an import](img/import-result.png)

A `.json` file carries no pictures. After importing one, upload the photos again in **Photos**, and the location QR and venue map images the window names in **Details**, under Events. A file may hold up to about 200 MB of photos. For bigger ones, copy the couple's folder instead.

## If a couple cannot be read

The Couples page then says a couple "could not be read". Its `project.json` is damaged.

1. Close the studio.
2. In the couple's folder, rename `project.json` to `project.broken.json`.
3. Copy `project.json.bak` and name the copy `project.json`.
4. Start the studio.

You get the version from just before the last save.
