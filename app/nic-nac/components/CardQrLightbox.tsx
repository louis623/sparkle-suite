import { useEffect, useId, useRef, useState } from 'react'
import { fetchPostcardFile } from './usePostcardProof'
import styles from './CardQrTool.module.css'

export type PrintPreviewSide = 'front' | 'back'

export function CardQrPreviewSide({ url, alt, label, width, height, disabled, onOpen }: {
  url?: string
  alt: string
  label: string
  width: number
  height: number
  disabled?: boolean
  onOpen: () => void
}) {
  return (
    <figure className={styles.cardSide}>
      {url ? (
        <button
          type="button"
          className={styles.previewOpener}
          aria-label={`Full size: ${alt}`}
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={onOpen}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} width={width} height={height} />
          <span className={styles.fullSizeTag}>Full size</span>
        </button>
      ) : <div className={styles.postcardPlaceholder} />}
      <figcaption>{label}</figcaption>
    </figure>
  )
}

export function CardQrLightbox({ side, onSideChange, onClose, source, downloadPdf, pdfLabel, pdfDisabled, pdfError }: {
  side: PrintPreviewSide | null
  onSideChange: (side: PrintPreviewSide) => void
  onClose: () => void
  source: { request: string; thankYou: boolean; digests: Record<PrintPreviewSide, string> } | Record<PrintPreviewSide, string>
  downloadPdf: () => void
  pdfLabel: string
  pdfDisabled: boolean
  pdfError: string | null
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const titleId = useId()
  const [actualSize, setActualSize] = useState(false)
  const [files, setFiles] = useState<Partial<Record<PrintPreviewSide, string>>>({})
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState<{ side: PrintPreviewSide; attempt: number; message: string } | null>(null)
  const objectUrls = useRef(new Set<string>())
  const isOpen = side !== null
  const isPostcard = 'request' in source
  const request = isPostcard ? source.request : null
  const expectedDigest = side && isPostcard ? source.digests[side] : null
  const output = side === 'front' && isPostcard && source.thankYou ? 'thank-you' : side
  const url = side ? (isPostcard ? files[side] : source[side]) : undefined
  const width = isPostcard ? 1875 : 1125
  const height = isPostcard ? 1275 : 675
  const error = failure?.side === side && failure.attempt === attempt ? failure.message : null

  useEffect(() => {
    const element = dialog.current
    if (element && isOpen && !element.open) element.showModal()
  }, [isOpen])

  useEffect(() => {
    const urls = objectUrls.current
    return () => {
      for (const objectUrl of urls) URL.revokeObjectURL(objectUrl)
      urls.clear()
    }
  }, [])

  useEffect(() => {
    if (!side || !output || !request || url) return
    const controller = new AbortController()
    void fetchPostcardFile(request, output, { signal: controller.signal })
      .then(({ blob, digest }) => {
        if (controller.signal.aborted) return
        if (blob.type !== 'image/png') throw new Error('The print file did not come back as a PNG.')
        if (digest !== expectedDigest) throw new Error('The postcard proof changed. Reopen Cards & QR to refresh the preview.')
        const objectUrl = URL.createObjectURL(blob)
        objectUrls.current.add(objectUrl)
        setFiles(previous => ({ ...previous, [side]: objectUrl }))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof Error ? error.message : 'Could not load the full-size preview.'
        setFailure({ side, attempt, message })
      })
    return () => controller.abort()
  }, [attempt, expectedDigest, output, request, side, url])

  function isOutside(event: React.PointerEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return false
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
  }

  return (
    <dialog
      ref={dialog}
      className={styles.lightbox}
      aria-labelledby={titleId}
      closedby="any"
      onClose={() => {
        setActualSize(false)
        setFailure(null)
        onClose()
      }}
      onPointerDown={event => {
        pressedOutside.current = !('closedBy' in event.currentTarget) && isOutside(event)
      }}
      onPointerCancel={() => { pressedOutside.current = false }}
      onPointerUp={event => {
        if (pressedOutside.current && isOutside(event)) event.currentTarget.close()
        pressedOutside.current = false
      }}
    >
      <header className={styles.lightboxHeader}>
        <h1 id={titleId} className={styles.lightboxTitle}>
          {isPostcard ? 'Postcard · 6 × 4 in' : 'Business card · 3.5 × 2 in'}
        </h1>
        <div className={styles.lightboxSides} role="group" aria-label="Preview side">
          <button type="button" aria-pressed={side === 'front'} onClick={() => onSideChange('front')}>Front</button>
          <button type="button" aria-pressed={side === 'back'} onClick={() => onSideChange('back')}>Back</button>
        </div>
        <button
          type="button"
          className={`${styles.button} ${styles.lightboxSize}`}
          aria-pressed={actualSize}
          onClick={() => setActualSize(size => !size)}
        >
          Actual size
        </button>
        <form method="dialog" className={styles.lightboxClose}>
          <button type="submit" className={styles.button} aria-label="Close preview" autoFocus>×</button>
        </form>
      </header>
      {side ? (
        <div
          className={styles.lightboxImage}
          data-actual-size={actualSize || undefined}
          role="region"
          aria-label="Print image"
          tabIndex={0}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} width={width} height={height} alt={`${isPostcard ? 'Postcard' : 'Business card'} ${side} full size`} />
          ) : error ? (
            <div className={styles.lightboxMessage}>
              <p role="alert">{error}</p>
              <button type="button" className={styles.button} onClick={() => setAttempt(count => count + 1)}>Retry full size</button>
            </div>
          ) : <p className={styles.lightboxMessage} role="status">Loading full-size preview…</p>}
        </div>
      ) : null}
      <footer className={styles.lightboxFooter}>
        <p className={styles.lightboxDesktopNote}>Test the QR now: point your phone camera at the code on screen.</p>
        <p className={styles.lightboxPhoneNote}>Pinch to zoom. To test the QR, scan it from a computer screen or the printed PDF.</p>
        <button type="button" className={styles.button} disabled={pdfDisabled} onClick={downloadPdf}>{pdfLabel}</button>
        {pdfError ? <p className={styles.error} role="alert">{pdfError}</p> : null}
      </footer>
    </dialog>
  )
}
