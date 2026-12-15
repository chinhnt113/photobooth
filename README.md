# Photobooth

A personal photobooth that runs entirely in the browser. You shoot as many photos as you like, pick the ones that fit a frame, zoom and position each one in its slot, then save the finished frame or the single photos. There is no backend and no account, and photos never leave the device.

The agreed scope, constraints and acceptance criteria are in [docs/project-overview-pdr.md](docs/project-overview-pdr.md). Read that before changing behaviour.

## Using it

1. **Shoot.** The shutter takes one photo per press. Countdown waits a few seconds first, and Burst keeps shooting at a fixed interval until you stop it. You can mirror the picture, flip between the front and back camera, and upload photos you already have. The pool holds 50 photos.
2. **Pool.** Choose a layout, then tap as many photos as the layout has slots. Under each photo are three buttons: flip it left to right, save it on its own, or delete it. A flipped photo stays flipped in the frame and when it is saved.
3. **Compose.** Tap a photo on the frame to select it. The bar under the frame edits the selected photo: Zoom out, the slider and Zoom in change its size, Flip mirrors it, and Reset puts zoom and position back. You can also drag a photo to move it inside its slot, and pinch or scroll the mouse wheel to zoom. A pinch works with one finger on the photo and the other beside the frame. Drag a thumbnail onto another to swap two slots. Pick a frame and a filter, then save the frame as a PNG at print resolution, 600x1800 pixels for a 2x6 inch strip.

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
| `npm test` | Checks the zoom and pan maths with Node's built-in test runner |
| `npm run typecheck` | TypeScript check with no output |
| `npm run build` | Type check, then a production build in `dist/` |
| `npm run preview` | Serves `dist/` to check the production build |

## Add a frame

A frame is data. Add one JSON file to [src/frames](src/frames), and the app picks it up on the next build. The file name is the frame's id.

```json
{
  "name": "Four cut",
  "layout": "strip-4",
  "width": 600,
  "height": 1800,
  "background": { "type": "color", "color": "#f7f3ea" },
  "slots": [
    { "x": 30, "y": 30, "w": 540, "h": 390 },
    { "x": 30, "y": 440, "w": 540, "h": 390 },
    { "x": 30, "y": 850, "w": 540, "h": 390 },
    { "x": 30, "y": 1260, "w": 540, "h": 390 }
  ],
  "overlay": "strip4-four-cut.svg"
}
```

- `width` and `height` are the print size in pixels, at 300 pixels per inch.
- `slots` are the photo rectangles in those pixels. Their number decides how many photos the frame needs.
- `layout` groups frames in the layout picker. The app knows `strip-3`, `strip-4`, `grid-2x2` and `single`. Any other value shows up as its own group.
- `background` is drawn by code under the photos. The types are `color` with `color`, `gradient` with a `colors` list, and `checker` or `stripes` with two `colors` and a `size` in pixels.
- `overlay` is optional. It names an SVG or PNG in the same folder, the same size as the canvas, with transparent windows over the slots. It is drawn on top of the photos, so it can round the corners of a window or put decoration over its edge.

The shipped overlays are original SVG drawings. The deployed site is public, so do not commit artwork taken from other products. A PNG you only use locally can stay out of git.

## How it is built

Vite, React and TypeScript, with the plain Canvas 2D API.

- [src/lib/slot-transform.ts](src/lib/slot-transform.ts) turns a zoom and a pan into the rectangle of the photo that fills a slot. The transform is independent of resolution.
- [src/lib/render-frame.ts](src/lib/render-frame.ts) draws a frame. The preview and the export call the same function with a different scale, which is why the saved PNG matches the screen.
- [src/lib/photo-pool.ts](src/lib/photo-pool.ts) keeps every photo as a JPEG Blob plus a small thumbnail. Full-size images are decoded only for the photos placed in a frame, because 50 decoded photos run Safari on iPhone out of memory. A flip is a flag on the photo: the frame draws the original mirrored, and the mirrored JPEG for saving is encoded once and cached.
- [src/lib/save-files.ts](src/lib/save-files.ts) saves through the Web Share API on touch devices and falls back to a download.

## Deploy

[.github/workflows/deploy-github-pages.yml](.github/workflows/deploy-github-pages.yml) tests, builds and deploys to GitHub Pages on every push to `main`. The site is served from `/photobooth/`, which is the `base` in [vite.config.ts](vite.config.ts). Rename the repository and that value has to change with it.

The deploy job needs GitHub Pages enabled for the repository, with "GitHub Actions" as the source. Until then the build job passes and the deploy job fails.
