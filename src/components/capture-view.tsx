import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { makePhoto, photosFromFiles, POOL_LIMIT, type Photo } from '../lib/photo-pool.ts'
import { Icon, Mascot } from './icons.tsx'

type Mode = 'manual' | 'countdown' | 'burst'
const MODES: { id: Mode; label: string }[] = [
  { id: 'manual', label: 'Manual' },
  { id: 'countdown', label: 'Countdown' },
  { id: 'burst', label: 'Burst' },
]
const SECONDS = [1, 2, 3, 5, 10]

type Props = {
  photos: Photo[]
  /** Adds photos to the pool. Photos beyond the pool limit are dropped. */
  onPhotos: (photos: Photo[]) => void
  onOpenPool: () => void
}

export function CaptureView({ photos, onPhotos, onOpenPool }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [mirror, setMirror] = useState(true)
  const [mode, setMode] = useState<Mode>('manual')
  const [seconds, setSeconds] = useState(3)
  // Seconds left until the next timed shot, or null when no timer runs.
  const [left, setLeft] = useState<number | null>(null)
  const [cameraFailed, setCameraFailed] = useState(false)
  const [notice, setNotice] = useState('')
  const [flash, setFlash] = useState(0)
  // Width over height of the camera picture, so the viewfinder hugs it. Unknown until the first frame arrives.
  const [ratio, setRatio] = useState<number | null>(null)
  const full = photos.length >= POOL_LIMIT

  // Start the camera, and release it when the view closes or the camera is switched.
  useEffect(() => {
    let stream: MediaStream | undefined
    let closed = false
    setCameraFailed(false)
    // `mediaDevices` is missing in in-app browsers and on plain HTTP.
    const request = navigator.mediaDevices?.getUserMedia({
      audio: false,
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
    })
    ;(request ?? Promise.reject(new Error('no camera API')))
      .then((s) => {
        stream = s
        if (closed) return s.getTracks().forEach((track) => track.stop())
        if (videoRef.current) videoRef.current.srcObject = s
      })
      .catch(() => !closed && setCameraFailed(true))
    return () => {
      closed = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [facing])

  // `resize` fires on the first frame and again when the phone is rotated.
  useEffect(() => {
    const video = videoRef.current!
    const measure = () => video.videoWidth > 0 && setRatio(video.videoWidth / video.videoHeight)
    video.addEventListener('resize', measure)
    return () => video.removeEventListener('resize', measure)
  }, [])

  const shoot = async () => {
    const video = videoRef.current
    if (!video?.videoWidth || full) return
    setFlash((n) => n + 1)
    // makePhoto copies the video frame before it first awaits, so the photo is the frame of this press.
    onPhotos([await makePhoto(video, video.videoWidth, video.videoHeight, mirror)])
  }

  // The timer behind countdown and burst. Burst restarts it after every shot until stopped or the pool is full.
  useEffect(() => {
    if (left === null) return
    if (left > 0) {
      const timer = setTimeout(() => setLeft(left - 1), 1000)
      return () => clearTimeout(timer)
    }
    shoot()
    setLeft(mode === 'burst' ? seconds : null)
    // Only the countdown value drives this effect: mode and seconds are locked while it runs.
  }, [left])

  useEffect(() => {
    if (full) setLeft(null)
  }, [full])

  const pressShutter = () => {
    if (mode === 'manual') shoot()
    else setLeft(left === null ? seconds : null)
  }

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = [...(event.target.files ?? [])]
    event.target.value = ''
    const files = chosen.slice(0, POOL_LIMIT - photos.length)
    const { photos: added, failed } = await photosFromFiles(files)
    onPhotos(added)
    setNotice(
      [
        failed > 0 && `${failed} file(s) could not be read.`,
        chosen.length > files.length && `Only the first ${files.length} file(s) fit in the pool.`,
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  const switchCamera = () => {
    const next = facing === 'user' ? 'environment' : 'user'
    setFacing(next)
    setMirror(next === 'user')
  }

  const running = left !== null
  const shutterLabel = mode === 'manual' ? 'Take photo' : running ? 'Stop' : mode === 'burst' ? 'Start burst' : 'Start countdown'

  return (
    <section className="capture">
      <div className="viewfinder-wrap">
        <div className={ratio && !cameraFailed ? 'viewfinder-fit sized' : 'viewfinder-fit'} style={ratio ? ({ '--ratio': ratio } as CSSProperties) : undefined}>
          <div className="viewfinder">
            <video ref={videoRef} autoPlay playsInline muted style={{ transform: mirror ? 'scaleX(-1)' : undefined }} />
            {cameraFailed && (
              <p className="camera-error" role="alert">
                <Mascot />
                The camera could not start. Open this link in Safari or Chrome and allow camera access. You can still upload photos below.
              </p>
            )}
            {left !== null && left > 0 && (
              <div key={left} className="countdown">
                {left}
              </div>
            )}
            {flash > 0 && <div key={flash} className="flash" />}
            {mode !== 'manual' && (
              <label className="timer">
                {mode === 'burst' ? 'Every' : 'After'}
                <select value={seconds} disabled={running} onChange={(e) => setSeconds(Number(e.target.value))}>
                  {SECONDS.map((s) => (
                    <option key={s} value={s}>
                      {s} s
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="viewfinder-tools">
              <button className="glass" onClick={() => setMirror(!mirror)} aria-pressed={mirror} disabled={cameraFailed} aria-label="Mirror" title="Mirror">
                <Icon name="mirror" />
              </button>
              <button className="glass" onClick={switchCamera} disabled={running} aria-label="Flip camera" title="Flip camera">
                <Icon name="flip" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {full && <p className="hint">The pool is full. Delete photos in the pool to shoot more.</p>}
      {notice && <p className="hint">{notice}</p>}

      <div className="mode-row">
        <div className="segmented" role="group" aria-label="Capture mode">
          {MODES.map((m) => (
            <button key={m.id} aria-pressed={mode === m.id} disabled={running} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="shutter-row">
        <button className="roll" onClick={onOpenPool} aria-label={`Open pool, ${photos.length} of ${POOL_LIMIT} photos`}>
          <span className="stack">
            {photos.slice(-3).map((photo) => (
              <img key={photo.id} className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" />
            ))}
          </span>
          <span className="caption">
            {photos.length}/{POOL_LIMIT}
          </span>
        </button>
        <button className="shutter" onClick={pressShutter} disabled={cameraFailed || (full && !running)} aria-label={shutterLabel} title={shutterLabel}>
          <span className={running ? 'stop' : undefined} />
        </button>
        <label className="roll upload">
          <span className="stack">
            <Icon name="upload" />
          </span>
          <span className="caption">Upload</span>
          <input className="sr" type="file" accept="image/*" multiple disabled={full} onChange={upload} />
        </label>
      </div>
    </section>
  )
}
