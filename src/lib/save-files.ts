// Saving files to the device. On a phone a plain download lands in the Files app, so the share sheet is tried first: it offers "Save Image", which puts the photo in the photo library.

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function saveFiles(files: File[]) {
  const isTouchDevice = matchMedia('(pointer: coarse)').matches
  if (isTouchDevice && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files })
      return
    } catch (error) {
      // The user closed the share sheet: nothing to save. Any other failure falls through to a download.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  files.forEach(download)
}
