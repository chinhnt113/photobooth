# Photobooth: product brief

Agreed on 2026-12-14 after a market scan of web photobooths. The owner is the only user.

## Outcome

The owner opens a link on a phone or a laptop, shoots up to 50 photos, picks the ones for the chosen frame, adjusts zoom and position of each photo inside its slot, then saves the whole frame or the single photos.

## Why these features

The free web photobooths found in the scan (BeautyPlus, Floot, Airbrush, PhotoboothFree) count down, take exactly as many shots as the frame has slots, and drop each shot into a fixed crop. None of their descriptions mention shooting extra photos and choosing afterwards, or zooming a photo inside its slot. Those two features, plus saving single photos, are the reason this app exists.

## Scope of the first version

### Capture

- A manual shutter button that takes one photo per press, with no timer. This is the default mode.
- A countdown mode: press once, the photo is taken after the countdown.
- A burst mode that keeps taking photos at a fixed interval until stopped.
- Mirror toggle, and a switch between front and back camera.
- Upload of existing photos from the device into the same pool.

### Pool

- The pool holds up to 50 photos per session.
- A grid view of the pool, where a bad photo can be deleted.
- A flip button under each photo mirrors it left to right. The flip belongs to the photo, so it shows in the pool, in the frame, in the saved frame and in the photo saved on its own.

### Compose

- Choose a layout, named columns x rows: 1x1, 1x2, 1x3, 1x4, 2x2, 2x3, 2x4, 3x2, 3x3, and the horizontal strips 3x1 and 4x1. The picker is a row of chips, each with a small drawing of the slots, that scrolls sideways on a phone so no layout is hidden.
- Pick photos for the slots of the layout. Drag to reorder photos between slots. See "Copies and extras" for picking a photo twice and picking more than the frame holds.
- Zoom and pan each photo inside its slot: pinch and drag on touch screens, mouse wheel and drag on desktop.
- An edit bar for the selected photo sits directly under the frame, in view on a phone without scrolling. It names the photo it edits and holds zoom out, a zoom slider, zoom in, flip, and a reset that returns zoom and position to the default. Tapping a photo on the frame or in the tray selects it.
- Flipping a photo keeps its zoom and position: the same part of the picture stays in the slot, mirrored. The original JPEG is never re-encoded by a flip, so flipping back gives the original bytes.
- A few plain-colour frames, a few themed frames, and a few basic filters such as black and white, warm and vintage.

### Save

- Save the whole frame as a PNG at print resolution. A 2x6 inch strip at 300 DPI is 600x1800 pixels.
- Save a single photo, or all selected photos at once.
- On phones the photo must reach the photo library, not only the Files app.

## Frames

No designer draws frames for this project, and the owner has no fixed idea of what the frames should look like. The first version ships a mixed starter set from both sources:

- Generated frames, drawn by code or as SVG: plain colours, gradients, and simple patterns such as checkerboard, stripes and dots.
- Copied frames, which means recreating the common photobooth styles as original artwork: the minimal Korean four-cut strip with a caption area, the film strip with sprocket holes, the Polaroid border, and a Y2K look.

Copying means copying a style, not downloading someone else's image files. The site on GitHub Pages is public, so the repo must not contain artwork taken from other products. The owner can still drop a PNG into the frames folder for private local use.

A frame is data, not code: a JSON file with the canvas size, the grid of slots or the rectangle of each slot, a background drawn by code, an optional corner radius for the photos, and an optional overlay SVG or PNG drawn on top. Adding a frame means adding those files to the repo. Plain-colour and patterned frames need no overlay at all.

On 2026-12-15 the owner asked for many more frames in every genre, with a lean towards cute. The set grew from 10 to 45, at least three per layout:

- Plain: white, black and cream.
- Pastel and cute: hearts, bows, clouds, stars, flowers, daisies, strawberries, bears, rainbows, on gingham, polka dots and soft gradients.
- Styles: Korean four cut, film strip and contact sheet, Y2K, retro 70s, newspaper, magazine cover, scrapbook with tape, ticket, postcard.
- Occasions: birthday, graduation, summer, Halloween, Christmas, Lunar New Year.

The stickers are drawn once in `src/frames/motifs.svg` and shared by the overlays. Every drawing is original: no characters, logos or brand marks from other products, and no downloaded image files. Text inside an overlay uses system fonts, because an SVG drawn onto a canvas cannot load web fonts, so a caption can look slightly different from one device to the next.

Print size stays near 600 pixels per strip column: 600x1800 for vertical strips, 1200x1800 for two columns, 1800x1200 and 1800x1800 for three, 1800x600 for horizontal strips. No canvas is longer than 2400 pixels, which keeps the export inside the canvas limits of Safari on iPhone.

## Copies and extras

Added on 2026-12-15, after the owner asked to pick the same photo more than once and to pick more photos than the frame needs.

- The pick list is an ordered list of picks. A pick is a photo with its own zoom and position, so one photo can fill several slots with a different crop in each. Flip stays with the photo and turns every copy.
- Adding a copy is its own press. In the Pool a picked photo shows "Use again", and once it has copies a minus, the count and a plus. In Compose "Use again" copies the selected photo. A tap on a pool photo only picks it or unpicks it, and a second tap on the same card within 0.4 seconds is ignored, so a double tap cannot add a copy.
- Removing one copy and removing all are different controls. Minus in the Pool takes the last copy, "Remove" in Compose takes the selected one, and a tap on the pool photo takes every copy.
- A pool card shows every place its photo holds in the list, for example 1 and 3. Past six places it shows the first six and a count of the rest.
- The list can be longer than the frame. The frame uses the first picks, one per slot, and the rest are extras. Wherever the count is shown, the app says it with the numbers: "6 picked, this frame holds 4. The first 4 are used." This is a note, not an error, and Compose and saving stay available.
- In Compose the extras sit in a second row under the slots, marked as not in the frame. Dragging an extra onto a slot swaps the two.
- Changing the layout never drops a pick. More slots take extras in, fewer slots leave more picks as extras.
- The list stops at 24 picks, and the screens say so when it is reached. The largest frame has 9 slots.
- Deleting a photo from the pool removes every copy of it from the list.
- The stored session keeps the whole list, repeats and extras included, and a session stored before this change still loads.

## Surviving accidents

Added on 2026-12-15, after the owner asked for the booth to withstand a lost connection, an accidental reload, and going back and returning to the site. Before this the pool lived only in memory, so any of those lost every photo.

- Session restore. Each photo is written to IndexedDB when it enters the pool and deleted from it when the user deletes the photo. The rest of the session is stored too: the flips, the chosen frame, the photo in each slot with its zoom and position, the filter and the open screen. Opening the site again restores all of it with no prompt. Writes run in the background and never delay the next shot.
- Start over. One control in the Pool screen deletes the stored photos and session from the device, after a confirmation. There is no "are you sure" prompt when leaving the page.
- Back button. The browser history holds one entry per screen, so Back goes from Compose to Pool to Shoot and then leaves the site, and Forward works after it.
- Offline. A hand-written service worker caches the site on the first visit. After that the site opens, shoots, composes and saves with no connection. The HTML is fetched from the network first, so a new deploy appears on the next online load.
- Failure. When the browser refuses storage or the disk is full, the app keeps working in memory and tells the user once that the photos will not survive a reload. A shot is never dropped because a write failed.
- Stored data carries a version. A record the code cannot read is dropped quietly, and a stored frame id that no longer exists falls back to the first frame.

Limits, stated plainly: the first visit needs a connection. Safari can delete a site's stored data after about seven days without a visit or when the device is low on space, and other browsers can do the latter. A private window keeps nothing after it closes. The data lives in one browser on one device. This is crash recovery, not a photo album.

## Later, not in the first version

- Stickers and text.
- GIF or timelapse of the session.
- Share link and QR code. This needs a backend and is the only planned feature that does.
- Uploading a frame inside the app, with the slot rectangles detected from the transparent areas of the PNG.
- A date stamp on the frame.

## Non-goals

- Accounts, server-side photo storage, payments.
- Printing, DSLR tethering or any other hardware.
- AI-generated photos.
- Native apps.
- In-app browsers such as the ones inside Zalo, Facebook and TikTok. The app only has to work in Safari and Chrome. When the camera cannot start, it shows a message asking the user to open the link in Safari or Chrome.

## Constraints

- The app is a static site with no backend. Photos never leave the device. The copy that survives a reload is in the browser's own IndexedDB storage, never on a server.
- Browsers only give camera access on HTTPS or on localhost, so using the app on a phone needs an HTTPS deployment.
- The site is hosted on GitHub Pages, deployed by a GitHub Actions workflow on every push to `main`. A project site is served from the `/photobooth/` path, so the Vite `base` option must match it.
- A single photo is limited by the camera, usually 720p to 1080p on a webcam.
- The pool keeps each photo as a JPEG Blob plus a small thumbnail. Holding 50 decoded full-size bitmaps runs Safari on iPhone out of memory.
- On iPhone a plain download link saves into Files. Saving into Photos goes through the Web Share API with files, where the user taps "Save Image".

## Proposed stack

Vite, React and TypeScript, with the plain Canvas 2D API. No canvas library is needed: zoom and pan in a slot are pointer events plus a cropped `drawImage`. The export draws the same slot transforms onto an offscreen canvas at print resolution, so the saved frame matches the preview.

## Acceptance criteria

- Shooting 50 photos in a row does not crash the tab on one iPhone in Safari and one mid-range Android phone in Chrome.
- The manual shutter takes exactly one photo per press with no delay from a timer.
- With a 4-slot frame, the owner picks 4 of 50 photos, zooms and pans each, and the saved PNG matches the preview.
- One photo placed in two slots with a different zoom in each shows both crops in the saved PNG.
- With 6 picks and a 4-slot frame, the frame uses the first 4, saving works, and switching layouts and reloading lose none of the 6.
- The whole frame and the single photos can both be saved, and they appear in the photo library on iOS and on Android.
- After the page has loaded, turning the network off does not stop capture or export.
