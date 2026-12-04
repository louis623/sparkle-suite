import { useEffect, useId, useRef, useState } from 'react'
import { fetchPostcardFile } from './usePostcardProof'
import styles from './CardQrTool.module.css'

export type PrintPreviewSide = 'front' | 'back'

export function CardQrPreviewSide({ url, alt, label, width, height, disabled, onWarm, onOpen }: {
  url?: string
  alt: string
  label: string
  width: number
  height: number
  disabled?: boolean
  onWarm: () => void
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
          onPointerEnter={onWarm}
          onFocus={onWarm}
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

export function CardQrLightbox({ side, onSideChange, onClose, source, warmSide, downloadPdf, pdfLabel, pdfDisabled, pdfError }: {
  side: PrintPreviewSide | null
  onSideChange: (side: PrintPreviewSide) => void
  onClose: () => void
  source: { request: string; message: boolean; digests: Record<PrintPreviewSide, string> } | Record<PrintPreviewSide, string>
  warmSide: PrintPreviewSide | null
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
  const [failure, setFailure] = useState<Partial<Record<PrintPreviewSide, string>>>({})
  const work = useRef(new Map<PrintPreviewSide, AbortController>())
  const objectUrls = useRef(new Set<string>())
  const isOpen = side !== null
  const isPostcard = 'request' in source
  const url = side ? files[side] : undefined
  const width = isPostcard ? 1875 : 1125
  const height = isPostcard ? 1275 : 675
  const error = side ? failure[side] : undefined

  useEffect(() => {
    const element = dialog.current
    if (element && isOpen && !element.open) {
      element.showModal()
      element.querySelector<HTMLButtonElement>('[aria-label="Close preview"]')?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    const jobs = work.current
    const urls = objectUrls.current
    return () => {
      for (const controller of jobs.values()) controller.abort()
      jobs.clear()
      for (const objectUrl of urls) URL.revokeObjectURL(objectUrl)
      urls.clear()
    }
  }, [])

  useEffect(() => {
    const requested = side ? [side, side === 'front' ? 'back' : 'front'] as const : warmSide ? [warmSide] : []
    for (const requestedSide of requested) {
      if (files[requestedSide] || failure[requestedSide] || work.current.has(requestedSide)) continue
      const controller = new AbortController()
      work.current.set(requestedSide, controller)
      const target = async () => {
        if (!('request' in source)) return source[requestedSide]
        const output = requestedSide === 'front' && source.message ? 'thank-you' : requestedSide
        const { blob, digest } = await fetchPostcardFile(source.request, output, { signal: controller.signal })
        controller.signal.throwIfAborted()
        if (blob.type !== 'image/png') throw new Error('The print file did not come back as a PNG.')
        if (digest !== source.digests[requestedSide]) throw new Error('The postcard proof changed. Reopen Cards & QR to refresh the preview.')
        const path = URL.createObjectURL(blob)
        objectUrls.current.add(path)
        return path
      }
      void target().then(async path => {
        const image = new Image()
        if (requestedSide !== side) image.fetchPriority = 'low'
        image.src = path
        await image.decode()
        if (!controller.signal.aborted) setFiles(previous => ({ ...previous, [requestedSide]: path }))
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : 'Could not load the full-size preview.'
          setFailure(previous => ({ ...previous, [requestedSide]: message }))
        }
      }).finally(() => {
        if (work.current.get(requestedSide) === controller) work.current.delete(requestedSide)
      })
    }
  }, [failure, files, side, source, warmSide])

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
          onClick={event => {
            event.currentTarget.focus()
            setActualSize(size => !size)
          }}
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
            <img key={url} src={url} width={width} height={height} alt={`${isPostcard ? 'Postcard' : 'Business card'} ${side} full size`} />
          ) : error ? (
            <div className={styles.lightboxMessage}>
              <p role="alert">{error}</p>
              <button type="button" className={styles.button} onClick={() => {
                setFailure(previous => ({ ...previous, [side]: undefined }))
              }}>Retry full size</button>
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
