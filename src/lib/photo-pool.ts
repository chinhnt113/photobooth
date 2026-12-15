// The pool keeps every photo as a JPEG Blob plus a small thumbnail. Full-size bitmaps are decoded only for the few photos placed in a frame, because 50 decoded photos run Safari on iPhone out of memory.

export const POOL_LIMIT = 50
// Enough for a pool tile two to a row on a phone screen.
const THUMB_EDGE = 360
// ponytail: uploads are scaled down to this long edge, enough for a 1200x1800 print. Raise it if frames get bigger.
const MAX_EDGE = 2048

// `blob` is always the photo as it was shot. `flipped` says to show and save it mirrored left to right, so the flip is a flag and never a re-encode of the original. `thumb` is the small JPEG behind `thumbUrl`; it is kept so the thumbnail can be stored and shown again after a reload.
export type Photo = { id: string; blob: Blob; thumb: Blob; thumbUrl: string; width: number; height: number; flipped: boolean }

// Two canvases reused for every photo. iOS Safari caps total canvas memory and frees it lazily, so a fresh canvas per shot can hit the cap during a long burst.
const fullCanvas = document.createElement('canvas')
const thumbCanvas = document.createElement('canvas')

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('JPEG encoding failed'))), 'image/jpeg', quality),
  )

/** Turn a video frame or a decoded image into a pool photo. The pixels are copied before this function first yields, so the next shot can follow at once. */
export async function makePhoto(source: CanvasImageSource, sw: number, sh: number, mirror = false): Promise<Photo> {
  const fit = Math.min(1, MAX_EDGE / Math.max(sw, sh))
  const width = Math.round(sw * fit)
  const height = Math.round(sh * fit)
  fullCanvas.width = width
  fullCanvas.height = height
  const ctx = fullCanvas.getContext('2d')!
  if (mirror) ctx.setTransform(-1, 0, 0, 1, width, 0)
  ctx.drawImage(source, 0, 0, width, height)

  const thumbFit = THUMB_EDGE / Math.max(width, height)
  thumbCanvas.width = Math.round(width * thumbFit)
  thumbCanvas.height = Math.round(height * thumbFit)
  thumbCanvas.getContext('2d')!.drawImage(fullCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height)

  // toBlob snapshots the canvas when it is called, so both calls are made before the first await.
  const [blob, thumb] = await Promise.all([toJpeg(fullCanvas, 0.92), toJpeg(thumbCanvas, 0.7)])
  return { id: crypto.randomUUID(), blob, thumb, thumbUrl: URL.createObjectURL(thumb), width, height, flipped: false }
}

/** Decode a Blob through an <img>, which applies the EXIF rotation of phone photos. */
export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Re-encode uploaded files into pool photos. Files the browser cannot decode are counted, not thrown. */
export async function photosFromFiles(files: File[]): Promise<{ photos: Photo[]; failed: number }> {
  const photos: Photo[] = []
  let failed = 0
  // One at a time: the shared canvases above hold one photo each.
  for (const file of files) {
    try {
      const image = await loadImage(file)
      photos.push(await makePhoto(image, image.naturalWidth, image.naturalHeight))
    } catch {
      failed++
    }
  }
  return { photos, failed }
}

// The mirrored JPEG of a flipped photo, encoded once from the original Blob and kept as long as the original lives. Unflipping goes back to the original itself, so any number of flips costs at most one re-encode and an even number gives back the exact original bytes.
const mirroredBlobs = new WeakMap<Blob, Promise<Blob>>()

export function mirroredBlob(original: Blob): Promise<Blob> {
  let mirrored = mirroredBlobs.get(original)
  if (!mirrored) {
    mirrored = loadImage(original).then((image) => {
      // The shared canvas is sized, drawn and snapshotted without yielding, the same way makePhoto uses it.
      fullCanvas.width = image.naturalWidth
      fullCanvas.height = image.naturalHeight
      const ctx = fullCanvas.getContext('2d')!
      ctx.setTransform(-1, 0, 0, 1, fullCanvas.width, 0)
      ctx.drawImage(image, 0, 0)
      return toJpeg(fullCanvas, 0.92)
    })
    // A failed encode is not kept, so the next save tries again.
    mirrored.catch(() => mirroredBlobs.delete(original))
    mirroredBlobs.set(original, mirrored)
  }
  return mirrored
}

/** The file a photo is saved as: the untouched original, or its mirrored copy when the photo is flipped. */
export const photoFile = async (photo: Photo, index: number) =>
  new File([photo.flipped ? await mirroredBlob(photo.blob) : photo.blob], `photobooth-${index + 1}.jpg`, { type: 'image/jpeg' })
