# Plan 2 inventory: 14 root pages (Putri & Yoga sunflower set)

Conventions: "P&Y" = Putri & Yoga. Line counts are approximate (total / CSS in `<style>` / JS in `<script>`; markup = remainder).
Findings valid for the whole set unless a page says otherwise:
- **No page uses `localStorage`** (grep over all root html: zero hits). No page stores any state. Only `data:` URI is an inline SVG background (flower bullet) in the two invitation pages (CSS).
- **Only image file referenced anywhere: `img/location.png`** (QR) in `invitation-v1.html` (via `locationQRCode`). `aa-undangan-bigger.html` has no QR and no `<img>`. Keepsake pages use user-picked photos via FileReader data URLs (not persisted).
- No Instagram / WhatsApp / Google-Maps-URL values in any of the 14 pages.
- Every page loads Google Fonts via `<link>` (`fonts.googleapis.com`), needs network or installed fonts.
- Print is always "browser Print dialog" (`window.print()`); user told: margin None, scale 100%, Background graphics on.
- Screen preview scaling: `--s` CSS var (JS `fit()` on `resize`), `.scaler` (scaled box) > `.page`/`.sheet` (mm-sized, `transform: scale(var(--s))`); `@media print` sets scale 1, hides `.ui`/`.cap`, `break-after: page` per `.scaler`.

---------------------------------------------------------------------

## 1. aa-undangan-bigger.html (2429 / 1248 / 518 lines)

**1. Prints**
- Flat (NOT folded) double-sided invitation. 1 sheet = 2 identical A5-portrait cards (148.5 x 210 mm) side by side; duplex flip on SHORT edge; cut on centre dashed line (`<i class="cut">`).
- Side 1 (front): guest-label cover x2 (names, "Kepada Yth, Bapak/Ibu/Saudara/i", 64 x 32 mm guest-name label area `.guest-label`, optional `guestLabelNumber`, apology line). Side 2 (back): announcement + location/families + big map x2.
- Cards are written once in markup with `data-clone` and cloned by JS `cloneCards()`.
- Paper (UI `#paperTabs`, state `paper`, default `a4`): `A4 (2 kartu)` = A4 landscape 297x210; `F4 (2 kartu)` = 330 x 215 mm (cards centred, still A5); `A5 (1 kartu)` = A5 portrait, 1 card/page. `@page` is rewritten by JS into `<style id="pageStyle">`: `A5 portrait` / `330mm 215mm` / `A4 landscape`, margin 0.
- Other UI: view tabs `#viewTabs` Front / Back / Both sides (default Front), `#zoomBtn` Actual size toggle, `#guidesChk` Safe-area guides, `#printBtn`. No counts, gap, rotate, margin options. Static `@page { size: A4 landscape }` default in CSS.
- localStorage: none.

**2. Build**: HTML+CSS DOM in mm units (panels `.panel` 148.5x210mm) plus inline SVG for map (`<template id="mapTpl">`, ~190 lines, 720x634 viewBox, hard-coded roads/labels) and flowers. JS builds: `buildSymbols()` (#sf, #dz paths via createElementNS), `fillBouquets()` (`[data-bq]` corner bouquets), `bindText()` (`data-bind`), `renderPeople()` (names + titles + nickname styles), `renderFamilies()`, `fitText()` (`data-fit data-max data-min` auto-shrink, plus `fitFamilies`, `fitBack`), `layout()/applyPaper()/applyView()`, `cloneCards()`. CSS has numbered sections 1..7; `@page` + `@media print` in section 7.

**3. Couple data** (`const weddingDetails`, hard-coded JS object, ONLY place; no HTML duplicates except labels):
- `brideName "PUTRI"`, `groomName "YOGA"`, `brideRelation "Putri Sulung"`, `groomRelation "Putra Bungsu"`.
- `bride{name "Putri Nabella", educationTitle "S.Kom", nickname "Kano-kano", nicknamePrefix "biasa disapa"}`; `groom{name "Muhammad Yoga Adha Pratama", educationTitle "S.Kom", nickname ""}`; `nicknameStyle "sticky"` (sticky|hand|below|inline|hidden).
- Parents: `brideFather "Samsi (Anci Bengkel)"`, `brideMother "Rusinah"`, `groomFather "Priyo Gunawan"`, `groomMother "Nani Elliawati"`.
- `weddingDate "Minggu, 17 Januari 2027"`, `akadTime "07:00 AM"`, `receptionTime "08:00 AM - Selesai"`, `guestLabelNumber ""`.
- `venueName "Kediaman Keluarga Mempelai Wanita"`, `venueAddress "Jl. A. Yani KM.14.400, Gang 99 (Samping DHL Express)"`.
- `locationFamilies.showTurutMengundang true`; `turutMengundang[4]` ("Bapak Syahran dan Ibu Fatimah", "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)", "Bapak Arsyad dan Ibu Noor Halidah", "Bapak Samsudin dan Istri").
- MAP is couple/venue specific and hard-coded in `#mapTpl`: labels BANJARMASIN, SUNGAI TABUK, Gambut, Mujahidin, GANG 99, DHL, SPBU, Masjid, Pasar, Kantor Pos, Plaza Pelayanan Publik, IRIGASI, "75 METER", "Tempat Acara" (pin).
- Religious (hard-coded in markup, not CFG): "Bismillahirrahmanirrahim" (Latin script, class `bismillah script`), "Assalamualaikum Warrahmatullahi Wabarakatuh", "Dengan memohon rahmat dan ridho Allah SWT...", "Yang InsyaAllah dilaksanakan pada:", closing "Wassalamualaikum Warrahmatullahi Wabarakatuh". No Arabic script, no Quran verse.
- Other hard-coded: "The wedding of", "&", "Kepada Yth,", "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar.", "dengan", "Akad Nikah", "Resepsi", "Lokasi", "Turut Mengundang Keluarga Besar", closing "Merupakan kehormatan dan kebahagiaan...". Title/UI "Our Wedding Invitation", howto text EN + one ID item. `<html lang="en">`.

**4. Editable pieces text**: none beyond above (no prompt lists). Language mixed: front EN label + ID body; UI English with one Indonesian how-to line.

**5. Assets**: no img files, no QR. Inline SVG symbols: #sf, #dz, #leaf, #heart, #star, #bfly, #pin, icons `i-package i-mail i-house i-landmark i-mosque i-fuel i-store` (map POIs), arrow path `#ar`. Fonts: Caveat 500/700; Cormorant Garamond 500/600/700 + italic 500/600; DM Sans 400/500/700; Dancing Script 600/700; Playfair Display 500/700 + italic 500. CSS vars: `--f-hand/--f-script/--f-serif/--f-display/--f-ui`.

**6. Event assumptions**: Yes akad+resepsi. "Resepsi only" changes: `.times` block (two `<div>` with Akad Nikah/Resepsi + two `data-fit` spans; `akadTime`), "Yang InsyaAllah dilaksanakan pada" copy, closing, `fitText` joint-size logic for the two times; `venueName` is wife's home (assumes family-home event); map is venue specific. Layout of times block (two columns) would collapse to one.

**7. Similarities**: ~85% identical CSS/JS with `invitation-v1.html` (diff vs v1 is ~1870 changed lines, mostly the sheet/panel structure). Same flower/bouquet code as everything else. Shares `weddingDetails` schema with v1 (v1 adds `backCover`, `backDate`, `locationQRCode`, `swapOutsidePanels`).

---------------------------------------------------------------------

## 2. invitation-v1.html (3128 / 1576 / 718)

**1. Prints**
- FOLDED duplex invitation. One A4 landscape sheet (297x210) = 2 A5 portrait panels (148.5x210); 2 sheets duplex (flip on short edge) then fold in half. Side 1 outside: [back cover (monogram or quote) | front cover (names + guest label)] (`swapOutsidePanels` flips). Side 2 inside: [announcement | families + venue/location card with map + small QR + closing].
- UI: view tabs Outside/Inside/Both (default Outside), Actual size toggle, Safe-area guides, Print. No paper selector. `@page` static in CSS (`A4 landscape`, margin 0). localStorage: none.

**2. Build**: same architecture as #1 (HTML+CSS DOM in mm, SVG map `#mapTpl` rendered by `renderMap()` into `#insideMap`, QR by `renderQR()` into `#qrBox` from `locationQRCode`, `renderBackCover()`, `fitText/fitFamilies/fitBack`). Contains commented-out leftovers (`<!-- nickname: "" -->` inside the JS object, which is invalid JS; verify before copying).

**3. Couple data** (`weddingDetails`): all keys of #1 plus
- `backCover{design "minimalist"|"quote", initials "P & Y", quote "You are my sunshine, my only sunshine."}`, `backDate "17 · 01 · 2027"`, `locationQRCode "img/location.png"`, `swapOutsidePanels false`.
- Differences in value: `bride.nickname ""` (empty here, "Kano-kano" in #1); venueName/address, families identical.
- Same religious text, same hard-coded Indonesian copy. `Scan untuk petunjuk arah` QR caption.
- Map (same hard-coded SVG).

**4. Text lists**: `turutMengundang[4]`; back cover quote suggestions in comment (EN).

**5. Assets**: `img/location.png` (QR; placeholder if missing). Same fonts incl. Caveat. Same symbols + `#pin` etc.

**6. Event assumptions**: akad + resepsi (same `.times` block, Akad Nikah and Resepsi). "Resepsi only": same as #1 plus the "without-families" variants (`.panel.fam.without-families` already exists, `showTurutMengundang:false` supported).

**7. Similarities**: near-clone of #1 (see above). Also overlaps with `testing-view/*` (not in scope).

---------------------------------------------------------------------

## 3. date-night-cards.html (779 / 281 / 439)

**1. Prints**: single-sided A4 landscape sheets. Sheet 0: full-A4 table sign (optional, `CFG.sign`); sheet 1: jar labels (optional `CFG.labels`): 4 round labels (circle R=44 -> ~90 mm dia, cut ring at R+1) on one A4 sheet; then N sheets of 9 cards, 3x3, each card 99 x 70 mm (3x99=297, 3x70=210; no gap), crop marks at paper edges (`cutMarks()`, 2 long + 2 across). Default `CFG.pages 20` = 180 cards.
- Panel: `#pgs` number 1..120 (value 20), checkboxes `#sign` (checked), `#lbl` (checked), live total "= N kartu". Not offered: paper, gap, rotate, margins. `@page { size: A4 landscape; margin: 0 }`. localStorage none.

**2. Build**: all SVG strings built by JS (viewBox 297x210; card viewBox 99x70) inserted into `#stage`; card writing lines are HTML overlay (`.dc` > `.in` > `.row`). Wrappers `.side > .cap + .scaler > .page`. JS ~440 lines, CSS ~280, markup ~60 lines (UI only). Print: `@page A4 landscape`, `.scaler` 297 x 209.6mm.

**3. Couple data** (`CFG`): `bride "PUTRI"`, `groom "YOGA"`, `date "17 JANUARI 2027"`, `sealDate "17 · 01 · 2027"`, `cardTitle "Untuk Putri & Yoga"` (names baked in text), `title`/`labelTitle`/`labelSub` are wording. Hard-coded in the card builder: none couple-specific except via CFG. No religious content, no venue, no parents.

**4. Piece text** (all Indonesian): `title "Toples Ucapan, Nasihat & Ide Kencan"`, `signLines[3]`, `examples[2]`, `cardTitle`, `labelTitle "Ucapan & Nasihat"`, `labelSub "buka satu setiap bulan"`; hard-coded card rows: "Ucapan & Doa:", "Ide kencan" / "Nasihat pernikahan" checkboxes, "Dari:", "dibuka: ___ / ___ / ______". UI copy Indonesian.

**5. Assets**: none; symbols #sf #dz #leaf #heart #bfly generated in JS; fonts: Cormorant Garamond 500/600/700 + it 500/600, DM Sans 400/500/700, Dancing Script 600/700, Playfair Display 500/700 + it 500 (no Caveat).

**6. Event**: independent of akad/resepsi (date only). Resepsi-only: no change.

**7. Similar**: SVG helper code (sunflower, daisy, bouquet, corners, divider, frame, names, svgWrap, deco) copy-pasted identically in wish-cards, all 6 guest books, voting poster (partially), keepsake pages. Layout/`.ui` CSS identical to wish-cards.

---------------------------------------------------------------------

## 4. wish-cards.html (798 / 316 / 425)

**1. Prints**: A4 landscape, single-sided, 4 cards/sheet, A6 landscape 148.5 x 105 mm (2x2, no gap), crop marks at edges + small centre cross; optional table sign "Leave a little wish" (full A4) as first sheet. Default `pages 45` (= 180 cards; multiple of 9 so the 18 questions rotate evenly, per tips). Panel: `#pgs` (1..120, 45), `#sign` checkbox (checked); total shown. `@page A4 landscape`. localStorage none.

**2. Build**: JS-built SVG art (viewBox 148.5x105) + HTML overlay rows (`.wc .pc-in .row`), same architecture as #3.

**3. Couple data** (`CFG`): `bride "PUTRI"`, `groom "YOGA"`, `date "17 JANUARI 2027"`, `coverDate "17 JANUARY 2027"`, `signTitle "Leave a little wish"`, `signText`, `signText2`. HARD-CODED (not CFG): checkbox row `<em>Putri</em> <em>Yoga</em> <em>Dua-duanya</em>` in `card()`; shuffle seed `17012027` (date). No religious content.

**4. Piece text**: `QUESTIONS` array, 18 items, Indonesian ("Siapa yang lebih sabar?", "...dulu minta maaf?", "...perhatian?", "...sering mengalah?", "...pandai mengatur uang?", "...rajin bangun pagi?", "...pandai memasak?", "...sering bikin tertawa?", "...suka jalan-jalan?", "...rapi?", "...tepat waktu?", "Siapa yang akan jadi koki di rumah?", "...rajin olahraga?", "...suka makanan pedas?", "...pandai menyetir?", "...suka menonton film?", "...suka minum kopi?", "...hemat?"); deterministic shuffle (LCG, seed 17012027). Card rows: "Dari:", "Alamat:", "Ucapan & Doa:" (x3 lines), "Tips pernikahan:" (x2). Sign copy Indonesian, sign title English; mixed.

**5. Assets**: none external; fonts as #3.

**6. Event**: agnostic.

**7. Similar**: card-art code identical to date-night; same `QUESTIONS` + shuffle as guest-book-prompts and as the voting poster questions (voting uses suffixes, 6 items).

---------------------------------------------------------------------

## 5-10. The six guest books (shared structure)

Common to all six: A4 landscape (297x210), single-sided, **book layout**: front cover page -> N inside pages -> back cover page (`render()` = `sheet("Cover depan")`, N x `inside()+cards(p)`, `sheet("Cover belakang")`). Whole page is SVG (viewBox 297x210) built by JS strings + an HTML overlay grid (`.cards` / `.tbl` / `.sign` / `.jr`) sized 265 x 158 mm inside the frame. `@page { size: A4 landscape; margin: 0 }`; `.scaler` 297x209.6mm. Advice in UI: spiral binding, card inset 1.6 cm, matte 120-160 gsm.
Panel inputs (all pages): `#pgs` inside pages 1..60, `#cols` 1..5, `#rws` 1..6, `#gap` 2..20 mm (cols/rows/gap present in all except table where grid is fixed; check below), total readout `#total`. No paper select, no cut lines (single-sided bound), no rotate, no margin option, no localStorage.
Shared `CFG` couple/event keys (identical values): `bride "PUTRI"`, `groom "YOGA"`, `initials "P"`, `initials2 "Y"`, `date "17 JANUARI 2027"` (inside, ID), `coverDate "17 JANUARY 2027"` (covers, EN), `sealDate "17 · 01 · 2027"` (ring on back cover), `title "Guest Book"`, `tagline "Wishes & prayers for our happily ever after"`, `thanks "Thank you for being part of our special day"`, `insideThanks "Terima kasih atas doa dan kehadiran Anda"`, `cols 3`, `rows 3`, `gap 4`, `cardTitle "Ucapan & Doa"`, `fromLabel "Dari"`, `originLabel "Alamat"`. No religious content, no venue/parents/photos. Event-agnostic (date only; Resepsi-only needs no change). Fonts for all six: Cormorant Garamond 500/600/700 + it 500/600, DM Sans 400/500/700, Dancing Script 600/700, Playfair Display 500/700 + it 500. Language: mixed (cover EN, inside ID).
Cover design (all): front = frame(16)+corners(56 bouquets) + title (Dancing Script 30) + tagline + divider + names + coverDate; back = monogram seal (circle R=38, sage ring + dotted gold ring, sunflower on top, "P & Y" Playfair italic 25 + "&" Dancing Script) + sealDate + thanks + divider + names.
Size: ~815-926 lines each, CSS 293-379, JS 449-511, markup ~50 (UI).

### 5. guest-book-new.html (815 / 293 / 460): the BASE
- Inside page: header (names, date row at y=25.2 wide 58mm rules) + 3x3 `.pcard` grid (default 9 guests/page = 90 total, 10 pages). Each card: stripey top border (peach/white/sage `repeating-linear-gradient`), rows: "Dari:", "Alamat:", blank, "Ucapan & Doa:" + `.lines` ruled lines. Cards autosize to `(265-gap*(cols-1))/cols` x `(158-gap*(rows-1))/rows`.

### 6. guest-book-minimalist.html (835 / 313 / 460)
- = new + dashed rounded card outline (`svg.dash` rect rx 2.5mm) + sunflower pin `span.pin` (use #sf) on each card; header rule narrower (46 vs 58) and y shifted up 1.6mm (names y 18.6, date 24.8). Same 3x3 / 10 pages / 9 per page.

### 7. guest-book-journal.html (880 / 370 / 449)
- Lined-notebook inside page: 2 columns `.jr > .jcol` each with hint "Ucapan & Doa · tulis nama & alamat, lalu ucapan & doa Anda" + `.jlines`; free-form writing, ~10 guests/page (estimate), total "± pages*10 tamu". `cols/rows/gap` inputs exist in UI but ignored by journal cards (check: `cards(p)` takes no grid vars). Default 10 pages. Extra CSS ~80 lines for journal columns.

### 8. guest-book-prompts.html (926 / 354 / 511)
- 6 cards/page (3 cols x **2 rows**, default `pages 15` = 90 cards). Each card = dashed outline + sunflower pin + rows "Dari:", "Alamat:", "Ucapan & Doa:" (3 lines), "Tips pernikahan:" (1 + line), then a "Siapa yang ..." question (`row q`) and checkbox row `<em>Putri</em> <em>Yoga</em> <em>Dua-duanya</em>` (HARD-CODED names). `QUESTIONS` array = same 18 Indonesian "Siapa yang lebih ..." questions as wish-cards, seeded LCG shuffle (seed 17012027); 6/page, 18 questions = 3 pages cycle. UI blurb says "doa, tips pernikahan, tebak-tebakan" (copy only).

### 9. guest-book-signin.html (921 / 379 / 471)
- Quick check-in table: 2 tables/page (`.sign > .tbl` x2), 15 rows each (`CFG.rowsPerTable 15`) = 30 guests/page, auto-continuing numbers `No / Nama / Alamat / Tanda Tangan`, 10 pages = 300. Extra CFG: `book 1` ("Book N" on front cover, 0 hides), `tagline "Please sign in & celebrate with us"`. UI inputs: `#pgs`, `#book` (0..9, "Buku ke-"), `#cols #rws #gap` present but unused for tables. Copy mentions 1000 invitations -> 2-3 books.

### 10. guest-book-table.html (896 / 363 / 464)
- One full table per page, 20 rows (`ROWS = 20` hard-coded) `No/Nama/Alamat/Tanda Tangan`, numbering continues, 10 pages = 200 guests; `book 1` label on cover; same `#pgs #book` + grid inputs (cols/rows/gap unused). Text mentions wishes/advice go to jar cards (date-night-cards).

**Shared vs different (guest books)**: JS 90% identical (symbols, bouquet, corners, deco, divider, frame, names, front(), back(), inside(), sheet(), render(), fit(), event wiring). Differences = `cards()` implementation, header y/rule width (new has wider header; the other five share a tighter header), CFG extras (`book`, `rowsPerTable`, `rows 2`, `pages` defaults 10/15), `QUESTIONS` shuffle (prompts only), plus CSS for the inside block: `.pcard/.pc-in/.row/.lines` (new, minimalist, prompts), `.pin/.dash` (minimalist, prompts), `.jr/.jcol/.jlines` (journal), `.tbl/.th/.no/.c1/.sign` (signin, table). Diff vs `new`: minimalist 60 style-diff lines, journal 118. All inherit CSS tokens (`--sun... --paper`, fonts) identical to every other page.

---------------------------------------------------------------------

## 11. keepsake-props.html (1010 / 183 / 772)

**1. Prints**: photo-shoot flat-lay props, mahogany (#6A2420) + sunflower. 6 A4 PORTRAIT sheets (210x297), single-sided, die-less pieces to cut by hand along thin grey cut lines (`CUT #b9aa9a`). `@page { size: A4 portrait; margin: 0 }`. Panel: two file pickers `#photo1 #photo2` (polaroid photos, read via FileReader -> data URL stored in `CFG.photo1/2`, then `render()`); no other print settings. localStorage none.
- Sheet 1: main arch card 120x172, calendar 66x100 (January 2027), date block 56x74, monogram, name tags 104x34 (bride cream / groom dark).
- Sheet 2: vows booklets 132x94 (bride, groom; fold line) + ribbons (150 x 16).
- Sheet 3: quote card 88x120, 2 ribbons (182 wide), six wax-seal stickers (r 10.5), verse card 182x88.
- Sheet 4: profile cards 90x124 (bride, groom), event card 186x84, RSVP 122x58, thank-you 60x58.
- Sheet 5: 2 polaroids 86x104 (photo placeholders), SAH! badge, Just Married badge, mini tags Istri/Suami 86x26, ribbon "Alhamdulillah".
- Sheet 6: envelope liner (leaf pattern `liner()`, seeded random).

**2. Build**: pure SVG (viewBox 210x297 mm units) from JS strings; helper fns `piece, inset, arch, notch, wavyCircle, ribbonPath, T(), sf(), minidiv`; gradients (`#wax`). JS 772 lines, CSS 183, markup ~55. `@page` static in CSS.

**3. Couple data** (`CFG`): `bride "Putri"`, `groom "Yoga"`, `initials P/Y`, `brideRole "The Bride"`, `groomRole "The Groom"`, `longDate "Sunday, 17 January 2027"`, `shortDate "17 · 01 · 2027"`, `times "AKAD 07.00 · RESEPSI 08.00"`, `invite1 "Together with our families, we joyfully celebrate"`, `invite2 "the beginning of our forever"`, `month "JANUARY 2027"`, `monthId "Januari"`, `day 17`, `year "2027"`, `firstWeekday 5`, `daysInMonth 31`, `quoteTitle "Under the Same Sun"`, `quote[4]`, `ribbonText "A little love, a lifetime promise"`, `brideInfo{role,short "Putri",full "Putri Nabella, S.Kom",relation "Putri sulung dari",father "Bapak Samsi (Anci Bengkel)",mother "& Ibu Rusinah"}`, `groomInfo{... "Muhammad Yoga Adha Pratama, S.Kom", "Putra bungsu dari", "Bapak Priyo Gunawan", "& Ibu Nani Elliawati"}`, `weddingDate "Minggu, 17 Januari 2027"`, `akadLabel/akadTime "07:00 AM"`, `receptionLabel/receptionTime "08:00 AM - Selesai"`, `venueName`, `venueAddress` (same as invitation), `wifeLabel "Istri"`, `husbandLabel "Suami"`, `alhamdulillah "Alhamdulillah"`, `photo1/photo2` (empty, picked). Hard-coded: "THE WEDDING OF", "Konfirmasi Kehadiran" / "Hadir" / "Berhalangan", "Thank you", "SAH!", "Just Married".
- Religious: `bismillah "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"` in Arabic script rendered with `font-family="Amiri,serif" font-weight="700" direction="rtl"` (the ONLY Arabic script page), `verse[4]` Indonesian translation of QS. Ar-Rum:21 + `verseRef "QS. AR-RUM : 21"`, "Alhamdulillah", "SAH!".

**4. Piece text lists**: `quote` (4 lines EN), `verse` (4 lines ID), ribbon texts, role labels. Mixed EN/ID.

**5. Assets**: no images (polaroid slots filled with user photo data URL). Fonts: Cormorant Garamond 500/600/700 + it 500/600, DM Sans 400/500/700, Dancing Script 600/700, Playfair Display 500/700 + it 500, **Amiri 400/700** (Arabic). Symbols #sf #dz #leaf #heart #bfly + radialGradient #wax.

**6. Event**: both times shown on main card (`times`), event card (Akad Nikah + Resepsi rows), calendar. Resepsi-only: edit `times`, `eventCard()` (two-row layout), `invite` wording; Bismillah/verse (Islamic) can stay.

**7. Similar**: `bouquet/names/sunflower/daisy` helpers copy of the shared set; structure and helper names (`T, piece, arch, ribbonPath, seal, liner`) shared 1:1 with `keepsake-props-gold.html` (but different palette/CFG). Also relates to `collection/keepsake-*.html` and `.superpowers/keepsake-restyle-*.md` (not in scope).

---------------------------------------------------------------------

## 12. keepsake-props-gold.html (568 / 183 / 340)

**1. Prints**: 4 A4 portrait sheets (single-sided), thin cut lines, no UI options except Print. `@page { size: A4 portrait; margin: 0 }`. Palette: mahogany + parchment (`PAPER`) + gold line-art flower (symbol `#sfl`, drawn by `petals()/seeds()/flower()`).
- Sheet 1: main invitation arch 112x176, calendar 72x102, large numeral "17" in petal ring 56x88, monogram, name tags 112x30 (bride light, groom dark).
- Sheet 2: vows booklets 128x90 x2 (bride/groom) + 2 ribbons (150x15).
- Sheet 3: verse card 92x130 + 6 wax seals (alternating mono variants).
- Sheet 4: envelope liner.
- No photo pickers, no polaroids, no RSVP/profile/event cards (smaller set).

**2. Build**: SVG strings from JS (viewBox 210x297), CSS 183 (same UI as #11), JS 340, markup ~45. Static `@page`.

**3. Couple data** (`CFG`): `bride "Putri"`, `groom "Yoga"`, `initials`, `brideRole "the bride"`, `groomRole "the groom"`, `together "together with their families"`, `invite "joyfully invite you to celebrate their marriage"`, `dateLine1 "Sunday, the seventeenth of January"`, `dateLine2 "two thousand twenty-seven"`, `times "Akad at 07.00, reception from 08.00"`, `month "January 2027"`, `monthId`, `day 17`, `year`, `firstWeekday 5`, `daysInMonth 31`, `verse[7]` (ID, Ar-Rum 21), `verseRef "QS. Ar-Rum: 21"`. Hard-coded: "and". NO Arabic, NO Bismillah; Islamic: Quran verse only. No parents/venue.

**4. Text**: verse 7 lines (Indonesian), English wording elsewhere.

**5. Assets**: none. Fonts: **Bodoni Moda** it/regular 400/500 (opsz 6..96), **Jost 300/400**, DM Sans 400/700 (UI only); does not use Cormorant/Playfair/Dancing. CSS vars still define Cormorant/Playfair for the UI shell (not loaded in this file's font link).

**6. Event**: `times` string embeds akad + reception. Resepsi-only = change `times`/`invite` text only.

**7. Similar**: shares helper skeleton + UI CSS with #11, differing palette and symbol (own `sfl` line flower, not #sf).

---------------------------------------------------------------------

## 13. voting-poster.html (550 / 173 / 322)

**1. Prints**: one poster, portrait. Paper select `#size`: A4 210x297, **A3 297x420 (default)**, A2 420x594. `CFG.size "A3"`. `@page { size: Wmm Hmm; margin:0 }` set dynamically in `<style id="pageSize">`. Artwork is drawn at 297x420 viewBox and scaled to page. Sticker size advice 8 mm round stickers (± 300-500), A2 recommended via print shop on foam board. Content: heading "Siapa yang lebih...?", subtitle, 2 columns (Putri / Yoga) with sticker boxes (`bw 74` wide, x1 120), 6 question rows (`top 125`..`bottom 352`), bouquets (S 62), names + date at bottom. No counts/gap/rotate/margin options. localStorage none.

**2. Build**: SVG from JS (`poster()`), HTML only UI. `render()` also shrinks long question text with `textLength` (measured by `getComputedTextLength`, so needs fonts loaded; re-renders on `document.fonts.ready`).

**3. Couple data** (`CFG`): `size`, `bride "PUTRI"`, `groom "YOGA"`, `col1 "Putri"`, `col2 "Yoga"`, `date "17 JANUARI 2027"`, `title "Siapa yang lebih…?"`, `subtitle "Tempel satu stiker di jawabanmu untuk setiap pertanyaan"`, `questions[6]` (suffixes). No religious content.

**4. Piece text**: `questions` 6 items, Indonesian: "sabar?", "dulu minta maaf?", "pandai memasak?", "sering bikin tertawa?", "tepat waktu?", "hemat?" (title is prefix; 4-8 allowed per comment). UI copy Indonesian.

**5. Assets**: none; same 4 font families as #3, same symbols #sf #dz #leaf #heart #bfly.

**6. Event**: agnostic.

**7. Similar**: helpers shared with date-night/wish; question set is a subset of wish-cards/prompts questions.

---------------------------------------------------------------------

## 14. wedding-banner-final.html (656 / 270 / 328)

**1. Prints**: single welcome banner, portrait, physical size from `CONFIG.banner {widthCm 75, heightCm 100, bleedMm 5}`; PDF page = trim + 2*bleed (760 x 1010 mm default) via dynamic `<style id="pageRule">` (`@page{size:Wmm Hmm;margin:0}`). Design coordinate space 631 x 841 (mm CSS), uniformly scaled by `--k = min(trimW/631, trimH/841)`; note `uiNote` shows size. CSS defaults `--W: 750` placeholder. No UI controls except Print. localStorage none.

**2. Build**: hybrid: SVG artwork (`#art`, viewBox 631x841) built by JS (symbols, bouquets, frame, deco) + HTML text overlay (`.t` paragraphs: `wscript`, `families`, `name n1/n2`, `par b2/g2`, `amp`, `date`) with `data-max` (510) auto-fit. Sunflower uses a DIFFERENT, darker colour pair (#D9A441/#F6C945) than other pages (#F4B731/#FFDB3D). CSS 270, JS 328.

**3. Couple data** (`CONFIG.text`): `greetingScript "Selamat Datang"`, `families "Para Tamu Undangan Pernikahan"`, `bride "PUTRI"`, `groom "YOGA"`, `brideRelation "Putri Sulung dari"`, `groomRelation "Putra Bungsu dari"`, `brideFather "Samsi (Anci Bengkel)"`, `brideMother "Rusinah"`, `groomFather "Priyo Gunawan"`, `groomMother "Nani Elliawati"`, `date "17 JANUARI 2027"`; composed "Bapak X dan Ibu Y". No religious text, no venue.

**4. Text**: all in CONFIG.text, Indonesian.

**5. Assets**: no images; fonts: Cormorant Garamond 500/600/700 + it, DM Sans 400/500/600/700, Dancing Script 500/600/700, Playfair Display 500/600 (no italic). Symbols #sf #dz #leaf #heart #bfly.

**6. Event**: agnostic (welcome sign, only date). Resepsi-only: no change.

**7. Similar**: own copy of bouquet/symbol code with mm sizing and corner param (different signature from the other pages).

---------------------------------------------------------------------

## Cross-page section

**Shared tokens/symbols**
- CSS tokens (`:root`): `--sun #f6c945`, `--butter #fbe8a6`, `--cream #fff8e7`, `--vanilla #fff1cc`, `--honey #d9a441`, `--sage #a8b58a`, `--olive #68794d`, `--brown #76543a`, `--peach #f5c6a5`, `--ink #5e4230`, `--paper #fffdf5`; `--f-serif/--f-display/--f-script/--f-ui` (+`--f-hand` in 2 invitation pages); `--s` preview scale. Keepsake mahogany set: MAH `#6A2420`, MAH_D `#4E1714`, CREAM `#FBF3E4`, GOLD `#D9A441`, CUT `#b9aa9a`.
- SVG symbols: `#sf` sunflower (14+14 petals, brown seeded centre; colours #F4B731/#FFDB3D; 100x100 viewBox -50..50), `#dz` daisy (10 petals), `#leaf` (40x28 sage), `#heart`, `#star` (invitation pages only), `#bfly` butterfly (60x40, `currentColor`), `#pin` + icons `i-*` (invitation maps only), gold-page-only `#sfl` line sunflower, keepsake `#wax` gradient.
- Bouquet recipe (identical numbers everywhere): leaves (46,2,25deg), (2,50,75deg), (42,52,-20deg); sunflowers (0,0,62), (48,30,38), (12,58,26); daisies (62,6,15), (36,70,15) in a 100-unit box scaled to S (mirror via sx/sy for corners). In DOM pages the same is `div.bq` + `fillBouquets()` (sizes xxs/xs/sm/md).
- Decor: frame(m) double rect (sage solid + gold dashed `.9 .7`), `divider(cx,cy,half)` gold rule + sage dots + sunflower, `names(x,y,size,amp,ls)` "PUTRI & YOGA" with Dancing Script gold "&", monogram seal (sage ring, dotted gold ring, sunflower crown).
- Shared copy to localise: "Putri", "Yoga", "17 JANUARI 2027", "17 JANUARY 2027", "17 · 01 · 2027" appear in CFG of almost every page (14 pages x separate copies; date in 3 formats; names in 3 casings PUTRI/Putri/P).

**Fonts needed overall (Google Fonts)**
- Cormorant Garamond: 500, 600, 700, italic 500, 600 (all except gold keepsake).
- Playfair Display: 500, 700, italic 500 (banner: 500, 600 upright only).
- Dancing Script: 600, 700 (banner 500/600/700).
- DM Sans: 400, 500, 700 (banner also 600; gold keepsake 400/700).
- Caveat: 500, 700 (invitation pages only, nickname handwriting `--f-hand`).
- Amiri: 400, 700 (keepsake-props only, Arabic bismillah; the only non-Latin script).
- Bodoni Moda: ital/normal 400, 500 (opsz 6..96) + Jost 300, 400 (keepsake-props-gold only).
- Fallbacks in CSS: Georgia, "Segoe Script", "Brush Script MT", system-ui; SVG text uses fallback strings like `Playfair Display,Georgia,serif`.

**Religious / locale content to make configurable**: Bismillahirrahmanirrahim (Latin; invitation pages), salam/wassalam lines, "InsyaAllah", "Allah SWT" (invitation pages), Arabic bismillah + QS Ar-Rum:21 + "Alhamdulillah"/"SAH!" (keepsake-props), QS Ar-Rum:21 (gold). Venue is Indonesian family home; "Turut Mengundang" families, "Putri Sulung/Putra Bungsu", Indonesian titles (S.Kom), nicknames, "Kepada Yth", Bapak/Ibu honorifics.

**Three hardest pages to port faithfully**
1. `invitation-v1.html` / `aa-undangan-bigger.html` (treat as one family; v1 is hardest): 1200-1500 lines of mm-precise CSS, auto-fit text engine (`fitText/fitFamilies/fitBack`, `data-fit` min/max), nickname sticky-note variants, optional back-cover designs, TWO different print topologies (A4 fold vs A5/F4/A4 flat-cut with runtime `@page` and `data-clone`), hard-coded venue SVG map (720x634 with ~7 POI icons and street labels that would need to become a map image or an editable component), QR image, "without-families" layout variants, and a dependence on live font metrics for fitting.
2. `keepsake-props.html`: 20 pieces across 6 sheets, bespoke SVG geometry for every piece (arches, notches, wavy circles, ribbons, wax seals, calendar generated from month/weekday, envelope liner with seeded random), Arabic RTL text with Amiri, user photo upload (FileReader) feeding polaroid pieces, mahogany palette distinct from the sunflower tokens; largely hard-coded coordinates (~770 lines JS).
3. `wedding-banner-final.html` (or `voting-poster.html` as a close alternative): print-size physics (cm size + bleed -> `@page` in mm, uniform scale `--k`, 75x100 cm default but arbitrary), hybrid SVG + HTML overlay with auto-fit text, different sunflower colours than the other pages (single-palette assumption breaks); voting-poster has runtime `textLength` measurement and 3 page sizes with dynamic `@page`.
Runner-up: `guest-book-*` family is easy individually but six variants share ~90% code, so the faithful port means factoring one engine with 6 inside-page modules (cards grid, dashed+pin cards, journal columns, prompt cards with shuffle, sign-in table with 2x15 rows, single table 20 rows).
