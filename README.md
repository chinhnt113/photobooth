# Photobooth

A personal photobooth that runs entirely in the browser. You shoot as many photos as you like, pick the ones that fit a frame, zoom and position each one in its slot, then save the finished frame or the single photos. There is no backend and no account, and photos never leave the device.

The agreed scope, constraints and acceptance criteria are in [docs/project-overview-pdr.md](docs/project-overview-pdr.md). Read that before changing behaviour.

## Using it

1. **Shoot.** The shutter takes one photo per press. Countdown waits a few seconds first, and Burst keeps shooting at a fixed interval until you stop it. You can mirror the picture, flip between the front and back camera, and upload photos you already have. The pool holds 50 photos.
2. **Pool.** Choose a layout from the row of chips, then tap the photos you want. A layout is named columns x rows, so 1x4 is the classic strip of four and 2x4 is two strips side by side. On a phone the row of chips scrolls sideways. Under each photo are three buttons: flip it left to right, save it on its own, or delete it. A flipped photo stays flipped in the frame and when it is saved.
   - The numbers on a picked photo are its places in the pick list. A tap on a picked photo unpicks it.
   - **Use again** on a picked photo puts it in the list one more time, so one photo can fill several slots. Minus takes the last copy back, and a tap on the photo takes all of them out. A second tap within 0.4 seconds of the first is ignored, so a double tap picks a photo once and never adds a copy.
   - You can pick more photos than the frame holds, up to 24 picks. The frame uses the first ones, one per slot, and the screen says so, for example "6 picked, this frame holds 4. The first 4 are used." The rest wait as extras. Changing the layout never drops a pick: a layout with more slots takes the extras in, one with fewer leaves more of them waiting.
3. **Compose.** Tap a photo on the frame to select it. The bar under the frame edits the selected photo: Zoom out, the slider and Zoom in change its size, Flip mirrors it, and Reset puts zoom and position back. You can also drag a photo to move it inside its slot, and pinch or scroll the mouse wheel to zoom. A pinch works with one finger on the photo and the other beside the frame. Drag a thumbnail onto another to swap the two. Extras sit in a second row under the slots, paler and with a dashed edge, and dragging one onto a slot swaps it into the frame. **Use again** adds another copy of the selected photo and **Remove** takes the selected one out of the list. Two copies of a photo each keep their own zoom and position, and the edit bar names the slot it is editing and the other slots that show the same photo. Flip belongs to the photo, so it turns every copy. Pick a frame and a filter, then save the frame as a PNG at print resolution, 600x1800 pixels for a 2x6 inch strip.

The layouts are 1x1, 1x2, 1x3, 1x4, 2x2, 2x3, 2x4, 3x2 and 3x3, plus the horizontal strips 3x1 and 4x1. Each has at least three frames, 45 in all: plain ones, pastel ones with hearts, bows, clouds, flowers, strawberries, bears and gingham, and themed ones such as four cut, film, Y2K, retro 70s, newspaper, magazine, scrapbook, ticket, postcard, birthday, graduation, summer, Halloween, Christmas and Lunar New Year.

On a phone, saving opens the share sheet, where "Save Image" puts the file in the photo library. On a desktop it is a normal download.

## What stays on the device

The booth survives a reload, an accidental Back, a tab the phone closed in the background and a lost connection.

- Every photo is written to the browser's IndexedDB storage when it enters the pool and removed when you delete it. The frame you are making is stored with it: the chosen frame, which photo sits in which slot, each zoom and position, the flips, the filter and the open screen. Opening the site again brings all of it back, in the same order, without asking.
- **Start over**, in the Pool screen, deletes the stored photos and the stored frame from the device after one confirmation. It is the only way to get an empty booth, because closing the tab no longer empties it.
- Back moves between the screens: Compose, Pool, Shoot, and only then out of the site. Forward works after it.
- After one visit with a connection, the site opens and reloads without one. Shooting, composing and saving all work offline. A new version shows up on the next load with a connection.

Limits:

- The first visit needs a connection.
- Safari can delete a site's stored data after about seven days without a visit, and any browser can when the device runs low on space. The app asks the browser to keep the data, and the browser may refuse.
- A private window does not keep anything after it closes. When the browser refuses storage outright, or the disk is full, the app says so once and keeps working in memory, as it did before.
- The store belongs to one browser on one device. Clearing the browser's site data clears it.

This is crash recovery, not a photo album. Save the photos you want to keep.

## Browsers

The app works in Safari and Chrome. In-app browsers such as the ones inside Zalo, Facebook and TikTok are not supported. The camera needs HTTPS or `localhost`.

## Run it locally

You need Node.js 24 or newer.

```bash
npm install
```

```bash
npm run dev
```

The dev server listens on a fixed port. Open http://localhost:5173/photobooth/.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5173 |
| `npm test` | Checks the zoom and pan maths, every frame file and the session restore rules with Node's built-in test runner |
| `npm run typecheck` | TypeScript check with no output |
| `npm run build` | Type check, then a production build in `dist/` |
| `npm run preview` | Serves `dist/` to check the production build. The service worker only runs here and on the deployed site, never in `npm run dev` |

## Add a frame

A frame is data. Add one JSON file to [src/frames](src/frames), and the app picks it up on the next build. The file name is the frame's id, and the shipped ones start with their layout, such as `2x3-bear.json`.

```json
{
  "name": "Bear hugs",
  "width": 1200,
  "height": 1800,
  "background": { "type": "dots", "colors": ["#fff3dc", "#ffe2b0"], "size": 50 },
  "grid": { "cols": 2, "rows": 3, "margin": [50, 50, 230, 50], "gap": 40 },
  "radius": 50,
  "overlay": "2x3-bear.svg"
}
```

- `width` and `height` are the print size in pixels, at 300 pixels per inch. Keep the long edge at 2400 or less, so iPhones can still export it.
- `grid` places the photos: `cols` and `rows`, the `margin` around the block of photos as top, right, bottom, left, and the `gap` between photos. `gap` can be `[between columns, between rows]`. The layout is `cols`x`rows`, and the frame joins that chip in the layout picker. Choose numbers that put every slot on whole pixels.
- Instead of `grid`, a frame can list its rectangles itself: `"layout": "1x4"` and `"slots": [{ "x": 30, "y": 30, "w": 540, "h": 390 }, ...]`.
- `background` is drawn by code under the photos. The types are `color` with `color`, `gradient` with a `colors` list, and `checker`, `stripes`, `gingham` or `dots` with two `colors` and a `size` in pixels.
- `radius` is optional and rounds the corners of every photo.
- `overlay` is optional. It names an SVG or PNG in the same folder, the same size as the canvas. It is drawn on top of the photos, so keep it clear of the slots, apart from a sticker you want on the edge of a photo.

An SVG overlay gets two things from the loader. The first is every sticker and text style in [src/frames/motifs.svg](src/frames/motifs.svg): write `<use href="#heart" fill="#ff7aa8" transform="translate(120 1700) scale(0.8)"/>` or `<text class="round mid">`. Open that file in a browser to see the stickers. The second is a mask named `windows` that is transparent over the slots. Artwork that fills the canvas, such as a pattern, takes `mask="url(#windows)"` and then cannot cover a photo. Do not put a mask of your own in the file. Text in an overlay uses system fonts only, because web fonts do not load inside an image.

`npm test` checks every frame file: the slots sit on whole pixels inside the canvas and do not overlap, the overlay exists and has the size of the frame, and every layout has at least three frames.

The shipped overlays are original SVG drawings. The deployed site is public, so do not commit artwork taken from other products. A PNG you only use locally can stay out of git.

## How it is built

Vite, React and TypeScript, with the plain Canvas 2D API.

- [src/lib/slot-transform.ts](src/lib/slot-transform.ts) turns a zoom and a pan into the rectangle of the photo that fills a slot. The transform is independent of resolution.
- [src/lib/frame-slots.ts](src/lib/frame-slots.ts) turns the `grid` of a frame file into slot rectangles.
- [src/lib/pick-list.ts](src/lib/pick-list.ts) holds the rules of the pick list: a photo can be in it more than once, it can be longer than the frame, it stops at 24, and the frame gets the first picks.
- [src/lib/render-frame.ts](src/lib/render-frame.ts) draws a frame. The preview and the export call the same function with a different scale, which is why the saved PNG matches the screen.
- [src/lib/photo-pool.ts](src/lib/photo-pool.ts) keeps every photo as a JPEG Blob plus a small thumbnail. Full-size images are decoded only for the photos placed in a frame, because 50 decoded photos run Safari on iPhone out of memory. A flip is a flag on the photo: the frame draws the original mirrored, and the mirrored JPEG for saving is encoded once and cached.
- [src/lib/save-files.ts](src/lib/save-files.ts) saves through the Web Share API on touch devices and falls back to a download.
- [src/lib/session-store.ts](src/lib/session-store.ts) keeps the pool and the session in IndexedDB. Writes are queued and run in the background, so the shutter never waits for the disk, and a failed write leaves the photo in memory. A photo is stored as JPEG bytes with its thumbnail bytes beside it, which lets a restore show 50 photos without decoding one of them.
- [src/lib/session-restore.ts](src/lib/session-restore.ts) decides what may come back. A record it cannot read is dropped, a deleted photo leaves the pick list, and a frame id that no longer exists becomes the first frame. Change the stored shape and you raise `SESSION_VERSION`, after which older sessions are ignored and the photos still load.
- [public/sw.js](public/sw.js) is the service worker, written by hand. Hashed files under `assets/` are answered from the cache first. The HTML page is fetched from the network first and falls back to the cache, so a deploy is never stuck behind an old copy.

## Deploy

[.github/workflows/deploy-github-pages.yml](.github/workflows/deploy-github-pages.yml) tests, builds and deploys to GitHub Pages on every push to `main`. The site is served from `/photobooth/`, which is the `base` in [vite.config.ts](vite.config.ts). Rename the repository and that value has to change with it.

The deploy job needs GitHub Pages enabled for the repository, with "GitHub Actions" as the source. Until then the build job passes and the deploy job fails.
