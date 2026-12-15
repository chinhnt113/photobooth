# Photobooth

A personal photobooth that runs entirely in the browser. You shoot as many photos as you like, pick the ones that fit a frame, zoom and position each one in its slot, then save the finished frame or the single photos. There is no backend and no account, and photos never leave the device.

The agreed scope, constraints and acceptance criteria are in [docs/project-overview-pdr.md](docs/project-overview-pdr.md). Read that before changing behaviour.

## Using it

1. **Shoot.** The shutter takes one photo per press. Countdown waits a few seconds first, and Burst keeps shooting at a fixed interval until you stop it. You can mirror the picture, flip between the front and back camera, and upload photos you already have. The pool holds 50 photos.
2. **Pool.** Choose a layout from the row of chips, then tap as many photos as the layout has slots. A layout is named columns x rows, so 1x4 is the classic strip of four and 2x4 is two strips side by side. On a phone the row of chips scrolls sideways. Under each photo are three buttons: flip it left to right, save it on its own, or delete it. A flipped photo stays flipped in the frame and when it is saved.
3. **Compose.** Tap a photo on the frame to select it. The bar under the frame edits the selected photo: Zoom out, the slider and Zoom in change its size, Flip mirrors it, and Reset puts zoom and position back. You can also drag a photo to move it inside its slot, and pinch or scroll the mouse wheel to zoom. A pinch works with one finger on the photo and the other beside the frame. Drag a thumbnail onto another to swap two slots. Pick a frame and a filter, then save the frame as a PNG at print resolution, 600x1800 pixels for a 2x6 inch strip.

The layouts are 1x1, 1x2, 1x3, 1x4, 2x2, 2x3, 2x4, 3x2 and 3x3, plus the horizontal strips 3x1 and 4x1. Each has at least three frames, 45 in all: plain ones, pastel ones with hearts, bows, clouds, flowers, strawberries, bears and gingham, and themed ones such as four cut, film, Y2K, retro 70s, newspaper, magazine, scrapbook, ticket, postcard, birthday, graduation, summer, Halloween, Christmas and Lunar New Year.

On a phone, saving opens the share sheet, where "Save Image" puts the file in the photo library. On a desktop it is a normal download.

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
| `npm test` | Checks the zoom and pan maths and every frame file with Node's built-in test runner |
| `npm run typecheck` | TypeScript check with no output |
| `npm run build` | Type check, then a production build in `dist/` |
| `npm run preview` | Serves `dist/` to check the production build |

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
- [src/lib/render-frame.ts](src/lib/render-frame.ts) draws a frame. The preview and the export call the same function with a different scale, which is why the saved PNG matches the screen.
- [src/lib/photo-pool.ts](src/lib/photo-pool.ts) keeps every photo as a JPEG Blob plus a small thumbnail. Full-size images are decoded only for the photos placed in a frame, because 50 decoded photos run Safari on iPhone out of memory. A flip is a flag on the photo: the frame draws the original mirrored, and the mirrored JPEG for saving is encoded once and cached.
- [src/lib/save-files.ts](src/lib/save-files.ts) saves through the Web Share API on touch devices and falls back to a download.

## Deploy

[.github/workflows/deploy-github-pages.yml](.github/workflows/deploy-github-pages.yml) tests, builds and deploys to GitHub Pages on every push to `main`. The site is served from `/photobooth/`, which is the `base` in [vite.config.ts](vite.config.ts). Rename the repository and that value has to change with it.

The deploy job needs GitHub Pages enabled for the repository, with "GitHub Actions" as the source. Until then the build job passes and the deploy job fails.
