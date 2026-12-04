'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  CARD_QR_PACKS,
  CARD_QR_PRICE_COPY,
  CARD_QR_PRINT_SPEC,
  CARD_QR_REGION_COPY,
  CARD_QR_SHIPPING_COPY,
  CARD_QR_TURNAROUND_COPY,
  type CardQrPackQuantity,
} from '@/lib/workspace/card-qr/pricing'
import {
  CARD_QR_ICON_GROUPS,
  CARD_QR_ICON_LABELS,
  CARD_QR_SOCIAL_PLATFORMS,
  CARD_QR_SOCIAL_PLATFORM_LABELS,
  type CardQrSocialPlatform,
  DEFAULT_CARD_QR_DESIGN,
  cleanTextLinkNumber,
  parseCardQrDesign,
  type CardQrDesign,
  type CardQrFields,
  type CardQrIcon,
} from '@/lib/workspace/card-qr/design'
import { resolveCardQrDestination } from '@/lib/workspace/card-qr/destination'
import { buildCardQrShortUrl, withCardQrVisitSource } from '@/lib/workspace/card-qr/short-link'
import { CARD_QR_FLYER_BEING_BUILT_MESSAGE } from '@/lib/workspace/card-qr/flyer-copy'
import {
  DEFAULT_CARD_QR_FLYER_FORMAT,
  flyerDownloadBytes,
  flyerPreviewCacheKey,
  type CardQrFlyerFormat,
} from '@/lib/workspace/card-qr/flyer-format'
import { CARD_QR_ENTRY_TITLE } from '@/lib/workspace/card-qr/access'
import { facebookVipPrintLabel } from '@/lib/workspace/card-qr/bizcard-copy'
import { FRONT_MESSAGES, FRONT_MESSAGE_LIMIT, frontMessageText, type FrontMessage } from '@/lib/workspace/card-qr/front-message'
import { cardQrIconArt } from '@/lib/workspace/card-qr/qr-icon'
import {
  CARD_QR_DESIGN_THEME_SITE,
  cardQrDesignThemeOptions,
  type CardQrDesignThemeOption,
} from '@/lib/workspace/card-qr/design-theme'
import type { BizcardKey } from '@/lib/workspace/card-qr/bizcard-themes'
import {
  EMPTY_CARD_QR_SHIP_ADDRESS,
  cardQrOrderBlockers,
  cardQrShipAddressSummary,
  validateCardQrShipAddress,
  type CardQrShipAddress,
  type CardQrShipAddressErrors,
} from '@/lib/workspace/card-qr/ship-address'
import { POSTCARD_PACKS, POSTCARD_PRINT_SPEC } from '@/lib/workspace/card-qr/postcard-pricing'
import type { PostcardOptions, PostcardProfile } from '@/lib/workspace/card-qr/postcard-options'
import { CardQrOrderBar } from './CardQrOrderBar'
import type { PrintCartItem } from '@/lib/workspace/card-qr/print-cart-types'
import { CardQrLightbox, CardQrPreviewSide, type PrintPreviewSide } from './CardQrLightbox'
import { fetchPostcardFile, usePostcardProof } from './usePostcardProof'
import styles from './CardQrTool.module.css'

const CARD_BACK_TOGGLES: Array<[keyof CardQrFields, string]> = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['website', 'Website'],
  ['social', 'Social handle'],
  ['discount', 'Discount code line'],
]

async function readError(response: Response) {
  const body = await response.json().catch(() => null)
  return body?.error || 'Something went wrong. Try again.'
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** The real center-mark artwork (same vectors as the QR badge), drawn in the site's QR color. */
function IconMark({ icon, dark }: { icon: CardQrIcon; dark: string }) {
  const art = cardQrIconArt(icon, dark)
  if (!art) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.markSvg}>
        <circle cx="12" cy="12" r="8.5" fill="none" stroke={dark} strokeWidth="1.6" strokeDasharray="2.6 2.4" />
      </svg>
    )
  }
  return <svg viewBox={art.viewBox} aria-hidden="true" className={styles.markSvg} dangerouslySetInnerHTML={{ __html: art.inner }} />
}

const STEPS = [
  { n: 1, id: 'card-qr-theme', short: 'Theme', title: 'Pick your theme' },
  { n: 2, id: 'card-qr-text', short: 'Text-to-link (optional)', title: 'Enter your text-to-link phone number' },
  { n: 3, id: 'card-qr-code', short: 'QR code', title: 'QR code' },
  { n: 4, id: 'card-qr-flyer', short: 'QR flyer', title: 'QR flyer' },
  { n: 5, id: 'card-qr-cards', short: 'Business cards', title: 'Business cards' },
] as const

function ThemeTile({ option, selected, onPick, wide }: { option: CardQrDesignThemeOption; selected: boolean; onPick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      role={wide ? undefined : 'radio'}
      aria-checked={wide ? undefined : selected}
      aria-label={wide ? `Current theme: ${option.label}. Change theme` : undefined}
      className={wide ? `${styles.themeTile} ${styles.themeTileWide}` : styles.themeTile}
      title={option.label}
      onClick={onPick}
    >
      <span className={styles.themeThumb} style={{ background: option.dots[0] ?? '#eee' }}>
        {option.thumb ? <img src={option.thumb} alt="" loading="lazy" decoding="async" /> : null}
        {option.isSite ? <span className={styles.themeBadge}>Your site</span> : null}
      </span>
      <span className={styles.themeMeta}>
        <span className={styles.themeName}>{option.label}</span>
        <span className={styles.themeDots} aria-hidden="true">
          {option.dots.map((dot, i) => <span key={i} style={{ background: dot }} />)}
        </span>
      </span>
    </button>
  )
}

function StepHeader({ n, id, title, lede, optional }: { n: number; id: string; title: string; lede: string; optional?: boolean }) {
  return (
    <header className={styles.stepHead}>
      <span className={styles.stepNum} aria-hidden="true">{n}</span>
      <div>
        <h3 id={id} className={styles.stepTitle}><span className={styles.srOnly}>Step {n}: </span>{title}{optional ? <span className={styles.optionalPill}>Optional</span> : null}</h3>
        <p className={styles.stepLede}>{lede}</p>
      </div>
    </header>
  )
}

function TextLinkCheck({ checked, disabled, onChange, where }: { checked: boolean; disabled: boolean; onChange: () => void; where: string }) {
  return (
    <div className={styles.checkWrap}>
      <label className={styles.check} data-disabled={disabled || undefined}>
        <input type="checkbox" checked={checked && !disabled} disabled={disabled} onChange={onChange} />
        <span className={styles.checkBox} aria-hidden="true" />
        <span className={styles.checkText}>Add text-to-link number</span>
      </label>
      <p className={styles.hint}>
        {disabled ? 'Save a number in step 2 to turn this on.' : `Shows your number ${where}.`}
      </p>
    </div>
  )
}

export function CardQrTool({
  siteHref,
  displayName,
  businessName,
  email,
  appearancePreset,
  socialHandles,
  repId,
  customDomain,
}: {
  siteHref: string | null
  displayName: string
  businessName: string
  email: string
  appearancePreset: string
  socialHandles: Record<string, string>
  repId?: string | null
  customDomain?: string | null
}) {
  const hasCustomDomain = Boolean(customDomain?.trim())
  const [postcardThemes, setPostcardThemes] = useState<Array<{ id: string; label: string; dots: string[] }>>([])
  const [postcardProfile, setPostcardProfile] = useState<PostcardProfile | null>(null)
  const [printProduct, setPrintProduct] = useState<'business_cards' | 'postcards'>('business_cards')
  const [postcardOnlyTheme, setPostcardOnlyTheme] = useState<string | null>(null)
  const [itemTheme, setItemTheme] = useState<string | null>(null)
  const [items, setItems] = useState<PrintCartItem[]>([])
  const [editingItem, setEditingItem] = useState<PrintCartItem | null>(null)
  const [itemDesign, setItemDesign] = useState<CardQrDesign | null>(null)
  const [itemPostcard, setItemPostcard] = useState<PostcardOptions | null>(null)
  const [cartError, setCartError] = useState<string | null>(null)
  const [cartBusy, setCartBusy] = useState(false)
  const [cardRevision, setCardRevision] = useState(0)
  const [postcardRevision, setPostcardRevision] = useState(0)
  const [postcardMessage, setPostcardMessage] = useState<string | null>(null)
  const postcardSaves = useRef<Promise<void>>(Promise.resolve())
  const isPostcard = Boolean(postcardProfile && printProduct === 'postcards')
  const printPostcard = itemPostcard ?? postcardProfile
  const product = isPostcard ? 'postcard' : 'card'
  const products = isPostcard ? 'postcards' : 'cards'
  const packs = isPostcard ? POSTCARD_PACKS : CARD_QR_PACKS
  const printSpec = isPostcard ? POSTCARD_PRINT_SPEC : CARD_QR_PRINT_SPEC
  const [origin, setOrigin] = useState<string | null>(null)
  const [quantity, setQuantity] = useState<CardQrPackQuantity>(500)
  const [status, setStatus] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [orderMessage, setOrderMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [qrBlob, setQrBlob] = useState<Blob | null>(null)
  const [qrObjectUrl, setQrObjectUrl] = useState<string | null>(null)
  const [flyerFormat, setFlyerFormat] = useState<CardQrFlyerFormat>(DEFAULT_CARD_QR_FLYER_FORMAT)
  const [flyerCache, setFlyerCache] = useState<{ key: string; bytes: Blob; url: string } | null>(null)
  const [flyerLoading, setFlyerLoading] = useState(false)
  const [flyerError, setFlyerError] = useState<string | null>(null)
  const [flyerPending, setFlyerPending] = useState(false)
  const [design, setDesign] = useState<CardQrDesign>(DEFAULT_CARD_QR_DESIGN)
  const printDesign = itemDesign ?? design
  const [textLinkDraft, setTextLinkDraft] = useState('')
  const [cardFront, setCardFront] = useState<{ key: string; bytes: Blob; url: string; digest: string | null } | null>(null)
  const [cardBack, setCardBack] = useState<{ key: string; bytes: Blob; url: string; digest: string | null } | null>(null)
  const [cardLoading, setCardLoading] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)
  const [cardPending, setCardPending] = useState<string | null>(null)
  const [cardWarnings, setCardWarnings] = useState<string[]>([])
  const [warmPreview, setWarmPreview] = useState<{ key: string; side: PrintPreviewSide } | null>(null)
  const designSaves = useRef(Promise.resolve())
  const [lightbox, setLightbox] = useState<{ proofKey: string; side: PrintPreviewSide } | null>(null)
  /** Design theme picker: per visit only (never saved, never changes the live site). */
  const [designTheme, setDesignTheme] = useState<string>(CARD_QR_DESIGN_THEME_SITE)
  const [siteCardKey, setSiteCardKey] = useState<BizcardKey | null>(null)
  const [themeOpen, setThemeOpen] = useState(false)
  const [shipAddress, setShipAddress] = useState<CardQrShipAddress | null>(null)
  const [addressDraft, setAddressDraft] = useState<CardQrShipAddress>(EMPTY_CARD_QR_SHIP_ADDRESS)
  const [addressEditing, setAddressEditing] = useState(false)
  const [addressErrors, setAddressErrors] = useState<CardQrShipAddressErrors>({})
  const [addressMessage, setAddressMessage] = useState<string | null>(null)
  const [detailsConfirmedAt, setDetailsConfirmedAt] = useState<string | null>(null)
  const [qrScannedAt, setQrScannedAt] = useState<string | null>(null)
  const qrIcon = design.qrIcon
  const textLinkNumber = design.textLinkNumber
  /** The flyer only carries the number when its own checkbox is on. */
  const flyerTextLinkNumber = design.fields.flyerTextLink ? textLinkNumber : ''
  const themeOptions = useMemo(
    () => cardQrDesignThemeOptions(appearancePreset, siteCardKey),
    [appearancePreset, siteCardKey],
  )
  const printThemeOptions = useMemo(() => isPostcard ? [
    ...themeOptions,
    ...postcardThemes.filter(item => !themeOptions.some(option => option.preset === item.id)).map(item => ({
      ...item, preset: item.id, isSite: false, thumb: null, qrDark: item.dots[0],
    })),
  ] : themeOptions, [isPostcard, postcardThemes, themeOptions])
  const selectedTheme = isPostcard ? postcardOnlyTheme ?? designTheme : designTheme
  const allowedItemTheme = printThemeOptions.find(option => option.id === itemTheme)
  const printTheme = allowedItemTheme?.id ?? selectedTheme
  const activeTheme = printThemeOptions.find((option) => option.id === selectedTheme) ?? printThemeOptions[0]
  const qrDark = themeOptions.find(option => option.id === designTheme)?.qrDark ?? themeOptions[0].qrDark
  const designTouched = useRef(false)
  const destinationUrl = useMemo(
    () => resolveCardQrDestination(siteHref, origin),
    [origin, siteHref],
  )
  /** Flyer cache key carries the theme so a download never hands back another theme's file. */
  const flyerKeyUrl = destinationUrl ? `${destinationUrl}#theme=${designTheme}` : ''
  const qrUrl = useMemo(() => {
    const bare = origin && repId ? buildCardQrShortUrl(origin, repId) : null
    return bare ? withCardQrVisitSource(bare) : null
  }, [origin, repId])
  const cardKey = JSON.stringify({ hasCustomDomain, design: printDesign, revision: cardRevision, appearancePreset, printTheme, displayName, businessName, email, socialHandles })

  const postcardRequest = isPostcard && printPostcard && destinationUrl
    ? JSON.stringify({ design: printDesign, theme: printTheme, options: printPostcard })
    : null
  const postcardPreview = usePostcardProof(postcardRequest, postcardRevision)
  const proof = postcardPreview.proof
  const lightboxProof = isPostcard
    ? proof && postcardRequest ? {
      key: JSON.stringify([postcardRequest, postcardRevision, proof.front.digest, proof.back.digest]),
      source: {
        request: postcardRequest,
        message: Boolean(printPostcard && frontMessageText(printPostcard)),
        digests: { front: proof.front.digest, back: proof.back.digest },
      },
    } : null
    : !cardLoading && cardFront?.key === cardKey && cardBack?.key === cardKey
      ? { key: JSON.stringify([cardFront.url, cardBack.url]), source: { front: cardFront.url, back: cardBack.url } } : null
  const messageOptions = isPostcard && printPostcard ? printPostcard : printDesign
  const messageChoice = messageOptions.frontMessage ?? (isPostcard && printPostcard?.thankYouFront ? 'thank_you' : 'none')
  const messageCustom = messageOptions.frontMessageCustom ?? ''
  const messageText = frontMessageText(messageOptions)
  const socialPlatforms = printDesign.socialPlatforms ?? [printDesign.socialPlatform]

  function savePrintDesign(next: CardQrDesign) {
    if (editingItem) setItemDesign(next)
    else saveDesign(next)
  }

  function togglePrintField(field: keyof CardQrFields) {
    savePrintDesign({ ...printDesign, fields: { ...printDesign.fields, [field]: !printDesign.fields[field] } })
  }

  function updateFrontMessage(frontMessage: FrontMessage, frontMessageCustom = messageCustom) {
    const message = { frontMessage, frontMessageCustom }
    if (isPostcard && printPostcard) {
      updatePostcardOptions({ ...printPostcard, ...message, thankYouFront: frontMessage === 'thank_you' })
    } else {
      savePrintDesign({ ...printDesign, ...message })
    }
  }

  function toggleSocial(platform: CardQrSocialPlatform) {
    const next = socialPlatforms.includes(platform)
      ? socialPlatforms.filter(account => account !== platform)
      : [...socialPlatforms.filter(account => socialHandles[account]?.trim()), platform]
    if (next.length > 3) return
    savePrintDesign({ ...printDesign, socialPlatforms: next, socialPlatform: next[0] ?? printDesign.socialPlatform })
  }

  function warmLightbox(side: PrintPreviewSide) {
    if (lightboxProof) setWarmPreview({ key: lightboxProof.key, side })
  }

  function openLightbox(side: PrintPreviewSide) {
    if (lightboxProof) setLightbox({ proofKey: lightboxProof.key, side })
  }

  useEffect(() => {
    if (!destinationUrl) return
    const controller = new AbortController()
    let objectUrl: string | null = null
    setQrBlob(null)
    setQrObjectUrl(null)
    void fetch(
      `/api/workspace/card-qr/qr?theme=${encodeURIComponent(designTheme)}&icon=${encodeURIComponent(qrIcon)}`,
      {
      credentials: 'same-origin',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response))
        const blob = await response.blob()
        if (!blob.type.startsWith('image/')) throw new Error('QR did not come back as an image.')
        const png = blob.type === 'image/png'
          ? blob
          : new Blob([await blob.arrayBuffer()], { type: 'image/png' })
        const nextUrl = URL.createObjectURL(png)
        if (controller.signal.aborted) {
          URL.revokeObjectURL(nextUrl)
          return
        }
        objectUrl = nextUrl
        setQrBlob(png)
        setQrObjectUrl(nextUrl)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setStatus(error instanceof Error ? error.message : 'Could not load the QR.')
      })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [designTheme, destinationUrl, qrIcon])

  useEffect(() => {
    if (!destinationUrl) return
    const controller = new AbortController()
    let objectUrl: string | null = null
    const key = flyerPreviewCacheKey(flyerFormat, flyerKeyUrl, qrIcon, flyerTextLinkNumber)
    setFlyerLoading(true)
    setFlyerError(null)
    setFlyerPending(false)
    setFlyerCache(null)
    void fetch('/api/workspace/card-qr/flyer', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: flyerFormat, icon: qrIcon, textLinkNumber: flyerTextLinkNumber, theme: designTheme }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response))
        const contentType = response.headers.get('content-type') ?? ''
        if (contentType.includes('application/json')) {
          const body = await response.json()
          if (body?.status === 'being_built') {
            setFlyerPending(true)
            return
          }
          throw new Error(body?.error || body?.message || 'Could not make the flyer.')
        }
        const blob = await response.blob()
        const mime = flyerFormat === 'jpg' ? 'image/jpeg' : 'image/png'
        const file = blob.type === mime ? blob : new Blob([await blob.arrayBuffer()], { type: mime })
        const url = URL.createObjectURL(file)
        if (controller.signal.aborted) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setFlyerCache({ key, bytes: file, url })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setFlyerError(error instanceof Error ? error.message : 'Could not make the flyer.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setFlyerLoading(false)
      })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [designTheme, destinationUrl, flyerKeyUrl, flyerFormat, qrIcon, flyerTextLinkNumber])

  useEffect(() => {
    if (!destinationUrl || isPostcard) return
    const controller = new AbortController()
    const urls: string[] = []
    setCardLoading(true)
    setCardError(null)
    setCardPending(null)
    const timer = window.setTimeout(() => {
      type Side = { pending: string } | { key: string; bytes: Blob; url: string; digest: string | null }
      const fetchSide = async (output: 'front' | 'back'): Promise<Side> => {
        const response = await fetch('/api/workspace/card-qr/card', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ output, design: printDesign, theme: printTheme }),
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(await readError(response))
        if ((response.headers.get('content-type') ?? '').includes('application/json')) {
          const body = await response.json()
          if (body?.status === 'being_built') return { pending: String(body.message) }
          throw new Error(body?.error || 'Could not make the card.')
        }
        if (output === 'back') {
          const raw = response.headers.get('x-card-qr-card-warnings')
          let list: string[] = []
          try { list = raw ? (JSON.parse(decodeURIComponent(raw)) as string[]) : [] } catch { list = [] }
          if (!controller.signal.aborted) setCardWarnings(list)
        }
        const blob = await response.blob()
        const file = blob.type === 'image/png' ? blob : new Blob([await blob.arrayBuffer()], { type: 'image/png' })
        const url = URL.createObjectURL(file)
        urls.push(url)
        return { key: cardKey, bytes: file, url, digest: response.headers.get('X-Card-Qr-Proof') }
      }
      void Promise.all([fetchSide('front'), fetchSide('back')])
        .then(([front, back]) => {
          if (controller.signal.aborted) return
          if ('pending' in front || 'pending' in back) {
            setCardPending('pending' in front ? front.pending : 'pending' in back ? back.pending : null)
            setCardFront(null)
            setCardBack(null)
            return
          }
          setCardFront(front)
          setCardBack(back)
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          setCardError(error instanceof Error ? error.message : 'Could not make the card.')
        })
        .finally(() => {
          if (!controller.signal.aborted) setCardLoading(false)
        })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
      for (const url of urls) URL.revokeObjectURL(url)
    }
    // cardKey covers every input of the card files.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, destinationUrl, isPostcard])

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/workspace/card-qr', { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (controller.signal.aborted) return
        if (typeof body?.siteCardKey === 'string') setSiteCardKey(body.siteCardKey as BizcardKey)
        if (body?.postcards) {
          setPostcardProfile(body.postcards as PostcardProfile)
          setPostcardThemes(body.postcardThemes ?? [])
        }
        if (designTouched.current) return
        if (body?.profile?.design) {
          const saved = parseCardQrDesign(body.profile.design)
          setDesign(saved)
          setTextLinkDraft(saved.textLinkNumber)
        }
      })
      .catch(() => {
        // A missing profile table leaves the center mark on None.
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/workspace/card-qr/address', { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (controller.signal.aborted) return
        if (body?.address) {
          setShipAddress(body.address as CardQrShipAddress)
          setAddressDraft(body.address as CardQrShipAddress)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  // A changed design or product needs a fresh approval of both print proof checks.
  useEffect(() => {
    setDetailsConfirmedAt(null)
    if (postcardProfile) setQrScannedAt(null)
    // Reset on design, options, and product changes. Saving the existing profile is not a change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, printProduct, printTheme, postcardRequest, postcardRevision])

  useEffect(() => {
    setOrigin(window.location.origin)
    const params = new URLSearchParams(window.location.search)
    const returnedPostcard = params.get('printProduct') === 'postcards'
    if (returnedPostcard) setPrintProduct('postcards')
    if (params.get('cardOrder') === 'cancelled') {
      setStatus('Checkout cancelled. Your items are still in your order.')
    }
    const sessionId = params.get('session_id')
    if (params.get('cardOrder') === 'success' && sessionId) {
      void fetch(`/api/workspace/card-qr/order?session_id=${encodeURIComponent(sessionId)}`)
        .then(async (response) => {
          if (!response.ok) throw new Error(await readError(response))
          const body = await response.json()
          setOrderMessage(body.message)
          void loadItems()
          if (body.productType === 'postcards') setPrintProduct('postcards')
        })
        .catch((error: unknown) => {
          setStatus(error instanceof Error ? error.message : 'Could not confirm the order.')
          void loadItems()
        })
    }
  }, [])

  function downloadQr() {
    if (!qrBlob) return
    setNotice(null)
    downloadBlob(qrBlob, 'sparkle-site-qr.png')
  }

  async function copyQr() {
    if (!qrBlob) return
    setStatus(null)
    setNotice(null)
    try {
      if (!navigator.clipboard?.write) throw new Error('Clipboard image copy is not available.')
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': qrBlob }),
      ])
      setNotice('Copied')
    } catch {
      setStatus('Could not copy the QR.')
    }
  }

  function saveDesign(next: CardQrDesign) {
    designTouched.current = true
    setDesign(next)
    setNotice(null)
    designSaves.current = designSaves.current.then(() => fetch('/api/workspace/card-qr', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ design: next }),
    }))
      .then(async (response) => {
        if (!response.ok) return
        const body = await response.json()
        if (body.iconStored === false || body.cardStored === false) {
          setNotice('Your choices are on the preview. They are not saved on the profile yet.')
        }
      })
      .catch(() => {
        // The preview still uses the choice.
      })
  }

  function chooseIcon(icon: CardQrIcon) {
    saveDesign({ ...design, qrIcon: icon })
  }

  function toggleField(field: keyof CardQrFields) {
    saveDesign({ ...design, fields: { ...design.fields, [field]: !design.fields[field] } })
  }

  function commitTextLink() {
    const cleaned = cleanTextLinkNumber(textLinkDraft)
    setTextLinkDraft(cleaned)
    if (cleaned !== design.textLinkNumber) saveDesign({ ...design, textLinkNumber: cleaned })
  }

  async function downloadPlainCardFront() {
    if (!messageText) return downloadCardPng('front')
    setCardError(null)
    try {
      const response = await fetch('/api/workspace/card-qr/card', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ output: 'plain-front', design: printDesign, theme: printTheme }),
      })
      if (!response.ok) throw new Error(await readError(response))
      const blob = await response.blob()
      if (blob.type !== 'image/png') throw new Error('The print file did not come back as a PNG.')
      downloadBlob(blob, 'sparkle-business-card-front.png')
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Could not download the card front.')
    }
  }

  function downloadCardPng(side: 'front' | 'back') {
    const file = side === 'front' ? cardFront : cardBack
    if (!file || file.key !== cardKey) return
    downloadBlob(file.bytes, `sparkle-business-card-${side}.png`)
  }

  function updatePostcardOptions(options: PostcardOptions) {
    if (editingItem) {
      setItemPostcard(options)
      return
    }
    if (!postcardProfile) return
    setPostcardProfile({ ...postcardProfile, ...options })
    setPostcardMessage(null)
    // Persist in click order so a slow first response cannot overwrite the final choice.
    postcardSaves.current = postcardSaves.current.then(async () => {
      const response = await fetch('/api/workspace/card-qr/postcard', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options),
      })
      if (!response.ok) throw new Error(await readError(response))
    }).catch(() => setPostcardMessage('Could not save your postcard choices. Change a choice to try again.'))
  }

  async function downloadPostcard(output: 'front' | 'thank-you' | 'back' | 'pdf') {
    if (!postcardRequest || !postcardPreview.proof) return
    setBusy(`postcard-${output}`)
    setPostcardMessage(null)
    try {
      const { blob } = await fetchPostcardFile(postcardRequest, output)
      downloadBlob(blob, `sparkle-postcard-${output}.${output === 'pdf' ? 'pdf' : 'png'}`)
    } catch (error) {
      setPostcardMessage(error instanceof Error ? error.message : 'Could not download the postcard.')
    } finally {
      setBusy(null)
    }
  }

  async function downloadCardPdf() {
    setBusy('card-pdf')
    setCardError(null)
    try {
      const response = await fetch('/api/workspace/card-qr/card', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ output: 'pdf', design: printDesign, theme: printTheme }),
      })
      if (!response.ok) throw new Error(await readError(response))
      const blob = await response.blob()
      if (blob.type !== 'application/pdf') throw new Error('The print file did not come back as a PDF.')
      downloadBlob(blob, 'sparkle-business-card-print.pdf')
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Could not make the print PDF.')
    } finally {
      setBusy(null)
    }
  }

  function downloadFlyer() {
    if (!destinationUrl) return
    const bytes = flyerDownloadBytes(
      flyerCache,
      flyerPreviewCacheKey(flyerFormat, flyerKeyUrl, qrIcon, flyerTextLinkNumber),
    )
    if (!bytes) return
    setFlyerError(null)
    const extension = flyerFormat === 'jpg' ? 'jpg' : 'png'
    downloadBlob(bytes, `sparkle-qr-flyer.${extension}`)
  }

  async function saveAddress() {
    const checked = validateCardQrShipAddress(addressDraft)
    setAddressErrors(checked.errors)
    setAddressMessage(null)
    if (Object.keys(checked.errors).length) return
    setBusy('address')
    try {
      const response = await fetch('/api/workspace/card-qr/address', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: checked.address }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        if (body?.fields) setAddressErrors(body.fields as CardQrShipAddressErrors)
        throw new Error(body?.error || 'Could not save your address.')
      }
      const saved = (body?.address ?? checked.address) as CardQrShipAddress
      setShipAddress(saved)
      if (postcardProfile) {
        setDetailsConfirmedAt(null)
        setQrScannedAt(null)
      }
      setAddressDraft(saved)
      setAddressEditing(false)
      setAddressMessage('Saved to your profile.')
    } catch (error) {
      setAddressMessage(error instanceof Error ? error.message : 'Could not save your address.')
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(window.location.search)
    if (params.get('cardOrder') === 'success' && params.get('session_id')) return
    void loadItems(controller.signal)
    return () => controller.abort()
  }, [])

  async function loadItems(signal?: AbortSignal) {
    try {
      const response = await fetch('/api/workspace/card-qr/cart', { signal })
      if (!response.ok) throw new Error(await readError(response))
      const body = await response.json()
      if (!signal?.aborted) setItems(body.items)
    } catch (error) {
      if (!signal?.aborted) setCartError(error instanceof Error ? error.message : 'Could not load your order.')
    }
  }

  function focusPrintSection() {
    document.getElementById('card-qr-print-builder')?.focus()
  }

  function finishEditing() {
    setEditingItem(null)
    setItemDesign(null)
    setItemPostcard(null)
    setItemTheme(null)
  }

  function editItem(item: PrintCartItem) {
    setEditingItem(item)
    setItemDesign(item.design)
    setItemPostcard(item.postcardOptions)
    setItemTheme(item.theme)
    setPrintProduct(item.product)
    setQuantity(item.quantity)
    setDetailsConfirmedAt(null)
    setQrScannedAt(null)
    setCheckoutError(null)
    focusPrintSection()
  }

  async function removeItem(id: string) {
    setCartBusy(true)
    setCartError(null)
    try {
      const response = await fetch('/api/workspace/card-qr/cart?id=' + encodeURIComponent(id), { method: 'DELETE' })
      if (!response.ok) throw new Error(await readError(response))
      setItems(current => current.filter(item => item.id !== id))
      if (editingItem?.id === id) finishEditing()
    } catch (error) {
      setCartError(error instanceof Error ? error.message : 'Could not remove the item.')
    } finally {
      setCartBusy(false)
    }
  }

  async function addToOrder() {
    if (!printReady) return
    setBusy('checkout')
    setCheckoutError(null)
    try {
      const response = await fetch('/api/workspace/card-qr/cart', {
        method: editingItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingItem?.id, productType: printProduct, quantity, design: printDesign, theme: printTheme,
          ...(isPostcard && printPostcard && postcardPreview.proof ? {
            postcardOptions: printPostcard,
            postcardProof: { front: postcardPreview.proof.front.digest, back: postcardPreview.proof.back.digest },
          } : { cardProof: { front: cardFront?.digest, back: cardBack?.digest } }),
          approval: { detailsConfirmed: Boolean(detailsConfirmedAt), qrScanned: Boolean(qrScannedAt), detailsConfirmedAt, qrScannedAt },
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        if (body?.code === 'PRINT_CART_PROOF_CHANGED') {
          if (isPostcard) setPostcardRevision(revision => revision + 1)
          else setCardRevision(revision => revision + 1)
        }
        throw new Error(body?.error || 'Could not save the item.')
      }
      setItems(current => editingItem
        ? current.map(item => item.id === editingItem.id ? body.item : item)
        : [...current, body.item])
      if (editingItem) finishEditing()
      setDetailsConfirmedAt(null)
      setQrScannedAt(null)
      setNotice('Proof saved to your order.')
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Could not save the item.')
    } finally {
      setBusy(null)
    }
  }

  async function startCartCheckout() {
    setCartBusy(true)
    setCartError(null)
    try {
      const response = await fetch('/api/workspace/card-qr/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cart: true }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body?.url) throw new Error(body?.error || 'Could not open checkout.')
      window.location.assign(body.url)
    } catch (error) {
      setCartError(error instanceof Error ? error.message : 'Could not open checkout.')
    } finally {
      setCartBusy(false)
    }
  }

  const savedNumber = textLinkNumber
  const orderBlockers = cardQrOrderBlockers({ addressSaved: true, detailsConfirmed: Boolean(detailsConfirmedAt), qrScanned: Boolean(qrScannedAt) })
  const showAddressForm = !shipAddress || addressEditing
  const printReady = isPostcard
    ? Boolean(postcardPreview.proof) && !showAddressForm
    : !cardLoading && cardFront?.key === cardKey && cardBack?.key === cardKey && !cardPending
  const addressField = (key: keyof CardQrShipAddress, label: string, opts: { auto: string; optional?: boolean; wide?: boolean; max?: number; mode?: 'tel' | 'numeric' | 'text'; upper?: boolean; placeholder?: string }) => (
    <label className={`${styles.field} ${opts.wide ? styles.addrWide : ''}`}>
      <span className={styles.fieldLabel}>{label}{opts.optional ? <span className={styles.fieldOptional}> (optional)</span> : null}</span>
      <input
        className={styles.input}
        autoComplete={opts.auto}
        inputMode={opts.mode}
        maxLength={opts.max ?? 100}
        placeholder={opts.placeholder}
        aria-invalid={Boolean(addressErrors[key]) || undefined}
        value={addressDraft[key]}
        onChange={(event) => setAddressDraft((d) => ({ ...d, [key]: opts.upper ? event.target.value.toUpperCase() : event.target.value }))}
      />
      {addressErrors[key] ? <span className={styles.fieldError}>{addressErrors[key]}</span> : null}
    </label>
  )
  const draftClean = cleanTextLinkNumber(textLinkDraft)
  const numberDirty = draftClean !== savedNumber

  return (
    <div className={`${styles.stack} suite-marketing`} data-smoke-tool="card-qr">
      <header className={styles.opening}>
        <div className={styles.openingInner}>
          <div>
            <p className={styles.kicker}>Workspace tool</p>
            <h2 className={styles.pageTitle}>{CARD_QR_ENTRY_TITLE}</h2>
            <p className={styles.pageLede}>
              Five quick steps, top to bottom: pick your theme, add your
              text-to-link phone number (optional), get your QR code, download your
              free QR flyer, then order {postcardProfile ? 'business cards or postcards' : 'business cards'} (paid before anyone prints them).
            </p>
          </div>
          {process.env.NEXT_PUBLIC_SPARKLE_ENVIRONMENT === 'smoke' ? <span className={styles.eyebrow}>Smoke only</span> : null}
        </div>
        <ol className={styles.stepNav} aria-label="Steps">
          {STEPS.map((step) => (
            <li key={step.id}><a href={`#${step.id}`}><span className={styles.navNum}>{step.n}</span>{step.n === 5 && postcardProfile ? 'Print order' : step.short}</a></li>
          ))}
        </ol>
      </header>

      {orderMessage ? <div className={styles.banner}>{orderMessage}</div> : null}
      {notice ? <div className={styles.banner}>{notice}</div> : null}
      {status ? <div className={`${styles.banner} ${styles.warning}`}>{status}</div> : null}

      <div className={styles.steps}>
        <section className={styles.step} aria-labelledby="card-qr-theme">
          <StepHeader
            n={1}
            id="card-qr-theme"
            title="Pick your theme"
            lede="Starts on your site theme. Try another look for your QR, flyer and cards; your live site never changes, and this resets next visit."
          />
          <div className={styles.themeCurrent}>
            <ThemeTile option={activeTheme} selected={false} wide onPick={() => setThemeOpen((open) => !open)} />
            <button
              type="button"
              className={`${styles.button} ${styles.themeToggle}`}
              aria-expanded={themeOpen}
              aria-controls="card-qr-theme-grid"
              onClick={() => setThemeOpen((open) => !open)}
            >
              {themeOpen ? 'Done' : 'Change theme'}
              <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.chev} data-open={themeOpen || undefined}><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
          {themeOpen ? (
            <div id="card-qr-theme-grid" className={styles.themeRail} role="radiogroup" aria-labelledby="card-qr-theme">
              {printThemeOptions.map((option) => (
                <ThemeTile
                  key={option.id}
                  option={option}
                  selected={option.id === activeTheme.id}
                  onPick={() => {
                    if (themeOptions.some(item => item.id === option.id)) {
                      setDesignTheme(option.id)
                      setPostcardOnlyTheme(null)
                    } else {
                      setPostcardOnlyTheme(option.id)
                    }
                    setThemeOpen(false)
                  }}
                />
              ))}
            </div>
          ) : null}
          <p className={styles.hint} role="status">
            {activeTheme.isSite
              ? 'Using your site design.'
              : `Previewing ${activeTheme.label}${isPostcard && postcardOnlyTheme ? ' on your postcard' : ''}. Your live site is unchanged.`}
          </p>
        </section>

        <section className={styles.step} aria-labelledby="card-qr-text">
          <StepHeader
            n={2}
            id="card-qr-text"
            title="Enter your text-to-link phone number"
            optional
            lede="If you have a text-to-link number and want it on your QR flyer or business card, add it here. Otherwise, skip this step."
          />
          <div className={styles.numberRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Your text-to-link number</span>
              <input
                type="tel"
                inputMode="tel"
                className={styles.input}
                placeholder="(555) 201-4410"
                maxLength={24}
                value={textLinkDraft}
                onChange={(event) => setTextLinkDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitTextLink()
                }}
              />
            </label>
            <button
              type="button"
              className={numberDirty || !savedNumber ? `${styles.button} ${styles.buttonPrimary}` : `${styles.button} ${styles.savedButton}`}
              disabled={!numberDirty}
              onClick={commitTextLink}
            >
              {numberDirty ? (draftClean ? 'Save number' : 'Remove number') : savedNumber ? 'Saved' : 'Save number'}
            </button>
          </div>
          <p className={styles.hint} role="status">
            {savedNumber && !numberDirty
              ? `Saved: ${savedNumber}. It is never copied from your account phone.`
              : 'Leave it empty if you don\u2019t use one. It is never copied from your account phone.'}
          </p>
        </section>

        <section className={styles.step} aria-labelledby="card-qr-code">
          <StepHeader
            n={3}
            id="card-qr-code"
            title="QR code"
            lede="A short link to your customer site, colored for your theme. The flyer and cards use this same code."
          />
          <div className={`${styles.split} ${styles.qrSplit}`}>
            <div className={`${styles.controls} ${styles.qrControls}`}>
              <div>
                <p className={styles.fieldLabel} id="card-qr-mark-label">Center mark</p>
                <div className={styles.markPanel} role="radiogroup" aria-labelledby="card-qr-mark-label">
                  {CARD_QR_ICON_GROUPS.map((group) => (
                    <div key={group.id} className={styles.markGroup} role="group" aria-labelledby={`card-qr-mark-${group.id}`}>
                      <p className={styles.markGroupLabel} id={`card-qr-mark-${group.id}`}>{group.label}</p>
                      <div className={styles.marks}>
                        {group.icons.map((icon) => (
                          <button
                            key={icon}
                            type="button"
                            role="radio"
                            className={styles.mark}
                            aria-checked={qrIcon === icon}
                            aria-label={CARD_QR_ICON_LABELS[icon]}
                            title={CARD_QR_ICON_LABELS[icon]}
                            onClick={() => chooseIcon(icon)}
                          >
                            <IconMark icon={icon} dark={qrDark} />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <p className={styles.hint}>Selected: {CARD_QR_ICON_LABELS[qrIcon]}</p>
              </div>
              <div className={styles.linkBox}>
                <p className={styles.fieldLabel}>Goes to</p>
                <p className={styles.url}>{destinationUrl || 'Site address loading'}</p>
                {qrUrl ? <p className={styles.hint}>Short link {qrUrl}</p> : null}
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${styles.button} ${styles.buttonPrimary}`}
                  disabled={!qrBlob}
                  onClick={downloadQr}
                >
                  Download QR
                </button>
                <button type="button" className={styles.button} disabled={!qrBlob} onClick={copyQr}>
                  Copy QR
                </button>
              </div>
            </div>
            <div className={styles.stage}>
              <div className={styles.qrFrame}>
                {qrObjectUrl ? (
                  // The PNG is fetched with the signed-in session, then shown from a local object URL.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qrObjectUrl} alt="QR code for your Suite customer site" />

                ) : (
                  <p className={styles.hint}>
                    {destinationUrl ? 'Loading QR…' : 'QR appears when the site address is ready.'}
                  </p>
                )}
              </div>
              {qrObjectUrl ? (
                <p className={styles.scanNote}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.9"/><path d="M10 18.5h4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/></svg>
                  <span><strong>Scan this now</strong> with your phone camera. It should open your site.</span>
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <section className={styles.step} aria-labelledby="card-qr-flyer">
          <StepHeader
            n={4}
            id="card-qr-flyer"
            title="QR flyer"
            lede="Free digital download. Portrait 9:16 (1080×1920) for TikTok and other social posts. No Stripe charge. The preview is the file you download."
          />
          <div className={styles.split}>
            <div className={styles.controls}>
              <TextLinkCheck
                checked={design.fields.flyerTextLink}
                disabled={!savedNumber}
                onChange={() => toggleField('flyerTextLink')}
                where="under the steps on your flyer"
              />
              <div>
                <p className={styles.fieldLabel} id="card-qr-format-label">File type</p>
                <div className={styles.segment} role="radiogroup" aria-labelledby="card-qr-format-label">
                  {(['jpg', 'png'] as const).map((format) => (
                    <button
                      key={format}
                      type="button"
                      role="radio"
                      aria-checked={flyerFormat === format}
                      disabled={flyerPending}
                      onClick={() => setFlyerFormat(format)}
                    >
                      {format === 'png' ? 'PNG' : 'JPG'}
                    </button>
                  ))}
                </div>
                <p className={styles.hint}>
                  JPG is best for texting and posting from a phone. PNG is full quality.
                </p>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${styles.button} ${styles.buttonPrimary}`}
                  disabled={!destinationUrl || flyerLoading || flyerPending || !flyerCache}
                  onClick={downloadFlyer}
                >
                  {flyerPending
                    ? 'Flyer in progress'
                    : flyerLoading
                      ? 'Making flyer…'
                      : `Download ${flyerFormat === 'jpg' ? 'JPG' : 'PNG'}`}
                </button>
              </div>
              <p className={styles.hint}>
                The name and QR stay in the middle so story buttons don&apos;t cover them.
                Changing your site theme makes a new matching flyer and recolors the QR.
              </p>
              {flyerError ? <p className={styles.error} role="alert">{flyerError}</p> : null}
            </div>
            <div className={styles.stage}>
              <div className={styles.flyerFrame} aria-label="QR flyer preview">
                {flyerPending ? (
                  <p className={styles.hint} role="status">{CARD_QR_FLYER_BEING_BUILT_MESSAGE}</p>
                ) : flyerCache ? (
                  // The image is the server file for the selected type. Download uses these same bytes.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={flyerCache.url} alt="QR flyer preview" />
                ) : (
                  <p className={styles.hint}>
                    {flyerError
                      ? flyerError
                      : destinationUrl
                        ? 'Making your flyer…'
                        : 'The flyer appears when the site address is ready.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="card-qr-print-builder" tabIndex={-1} className={styles.step} aria-labelledby="card-qr-cards">
          <StepHeader
            n={5}
            id="card-qr-cards"
            title={postcardProfile ? 'Print order' : 'Business cards'}
            lede={postcardProfile
              ? 'Build business cards or postcards with your theme and shop QR, then order your prints.'
              : 'Same QR and the same theme, printed two-sided. Stripe checkout is required before anything prints.'}
          />
          {postcardProfile ? (
            <fieldset className={styles.printControls} disabled={busy === 'checkout'}>
              <legend className={styles.fieldLabel}>What are you printing?</legend>
              <label><input type="radio" name="card-qr-product" checked={!isPostcard} onChange={() => { setPrintProduct('business_cards'); setItemTheme(null) }} />Business cards</label>
              <label><input type="radio" name="card-qr-product" checked={isPostcard} onChange={() => { setPrintProduct('postcards'); setItemTheme(null) }} />Postcards</label>
            </fieldset>
          ) : null}
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Theme for this item</span>
            <select className={styles.input} value={printTheme} disabled={busy === 'checkout'}
              onChange={event => setItemTheme(event.target.value)}>
              {printThemeOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <fieldset className={styles.printControls} disabled={busy === 'checkout'}>
            <legend className={styles.fieldLabel}>Front message</legend>
            <div className={styles.toggles}>
              {(Object.entries(FRONT_MESSAGES) as [FrontMessage, string][]).map(([value, label]) => (
                <button key={value} type="button" className={styles.toggle}
                  aria-pressed={messageChoice === value} onClick={() => updateFrontMessage(value)}>
                  {label}
                </button>
              ))}
            </div>
            {messageChoice === 'custom' ? (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Custom message</span>
                <input className={styles.input} maxLength={FRONT_MESSAGE_LIMIT} value={messageCustom}
                  onChange={event => updateFrontMessage('custom', event.target.value)} />
                <span className={styles.hint}>{messageCustom.length}/{FRONT_MESSAGE_LIMIT}</span>
              </label>
            ) : null}
          </fieldset>
          {isPostcard && postcardProfile && printPostcard ? (
            <fieldset className={styles.printControls} disabled={busy === 'checkout'}>
              <legend className={styles.fieldLabel}>Postcard options</legend>
              {postcardProfile.hasProfilePhoto ? (
                <label>
                  <input type="checkbox" checked={printPostcard.showProfilePhoto}
                    onChange={event => updatePostcardOptions({ ...printPostcard, showProfilePhoto: event.target.checked })} />
                  Your photo on the back
                </label>
              ) : (
                <p className={styles.hint}>
                  <Link href="/nic-nac?section=site-settings" className={styles.photoLink}>Add a photo</Link> in My Website to use it on the back.
                </p>
              )}
            </fieldset>
          ) : null}
          <div className={styles.cardControls}>
            <TextLinkCheck
              checked={printDesign.fields.textLink}
              disabled={!savedNumber}
              onChange={() => togglePrintField('textLink')}
              where={`as a Text line on the back of your ${product}`}
            />
            <div>
              <p className={styles.fieldLabel} id="card-qr-back-label">Back of {product}</p>
              <div className={styles.toggles} role="group" aria-labelledby="card-qr-back-label">
                {CARD_BACK_TOGGLES.map(([field, label]) => (
                  <button
                    key={field}
                    type="button"
                    className={styles.toggle}
                    aria-pressed={printDesign.fields[field]}
                    disabled={field === 'website' && !hasCustomDomain}
                    onClick={() => togglePrintField(field)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!hasCustomDomain ? (
                <p className={styles.hint}>Website shows on the {product} once your site has its own domain.</p>
              ) : null}
              {printDesign.fields.discount ? (
                <p className={styles.hint}>The discount code is a blank line so you can write a code in by hand.</p>
              ) : null}
              {printDesign.fields.social ? (
                <fieldset className={styles.socialField}>
                  <legend className={styles.fieldLabel}>Social accounts</legend>
                  <p className={styles.hint}>Pick up to 3 in the order you want them printed.</p>
                  <ul className={styles.socialAccounts}>
                    {CARD_QR_SOCIAL_PLATFORMS.map(platform => {
                      const selected = socialPlatforms.indexOf(platform)
                      const hasLink = Boolean(socialHandles[platform]?.trim())
                      const label = CARD_QR_SOCIAL_PLATFORM_LABELS[platform]
                      return (
                        <li key={platform}>
                          <button type="button" className={styles.toggle} aria-label={label} aria-pressed={selected >= 0}
                            disabled={(!hasLink && selected < 0) || (selected < 0 && socialPlatforms.length >= 3)}
                            onClick={() => toggleSocial(platform)}>{label}{selected >= 0 ? <span aria-hidden="true"> · {selected + 1}</span> : null}</button>
                          {!hasLink ? <span className={styles.hint}>Not set yet. Add it in <Link href="/nic-nac?section=site-settings">My Website</Link>.</span> : null}
                        </li>
                      )
                    })}
                  </ul>
                  {socialPlatforms.includes('facebook') && socialHandles.facebook ? (
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Facebook VIP group name</span>
                      <input className={styles.input} maxLength={32}
                        value={printDesign.facebookVipLabel ?? facebookVipPrintLabel(socialHandles.facebook)}
                        onChange={event => savePrintDesign({ ...printDesign, facebookVipLabel: event.target.value })} />
                    </label>
                  ) : null}
                </fieldset>
              ) : null}
            </div>
          </div>

          {isPostcard ? (
            <>
              <div className={styles.cardStage} aria-label="Postcard preview" aria-busy={postcardPreview.loading}>
                {(['front', 'back'] as const).map(side => {
                  const file = postcardPreview.proof?.[side]
                  const label = side === 'back' ? 'Back' : messageText ? messageText + ' front' : 'Front'
                  return (
                    <CardQrPreviewSide key={side} url={file?.url} alt={`Postcard ${label.toLowerCase()}`}
                      label={label} width={960} height={653} onWarm={() => warmLightbox(side)} onOpen={() => openLightbox(side)} />
                  )
                })}
              </div>
              <div className={styles.postcardStatus} role="status">
                {postcardPreview.loading ? 'Making your postcard…' : proof?.warnings.map(warning => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
              {postcardPreview.error || postcardMessage ? (
                <p className={styles.error} role="alert">{postcardPreview.error ?? postcardMessage}</p>
              ) : null}
              {postcardPreview.error ? (
                <button type="button" className={styles.button} onClick={() => setPostcardRevision(revision => revision + 1)}>Retry preview</button>
              ) : null}
              <div className={styles.actions}>
                {([
                  ['pdf', 'Download print PDF'],
                  ['front', 'Front PNG'],
                  ...(messageText ? [['thank-you', messageText + ' front PNG']] as const : []),
                  ['back', 'Back PNG'],
                ] as const).map(([output, label]) => (
                  <button key={output} type="button" className={styles.button}
                    disabled={!postcardPreview.proof || Boolean(busy)}
                    onClick={() => void downloadPostcard(output)}>
                    {busy === `postcard-${output}` ? 'Preparing…' : label}
                  </button>
                ))}
              </div>
              <p className={styles.hint}>The 6 × 4 in postcard has 0.125 in bleed at 300 dpi. The PDF has both sides in CMYK with crop marks.</p>
            </>
          ) : (
            <>
              <div className={styles.cardStage} aria-label="Business card preview" aria-busy={cardLoading}>
                {cardPending ? (
                  <p className={styles.hint} role="status">{cardPending}</p>
                ) : cardFront && cardBack ? (
                  <>
                    <CardQrPreviewSide url={cardFront.url} alt="Business card front" label="Front"
                      width={1125} height={675} disabled={!lightboxProof} onWarm={() => warmLightbox('front')} onOpen={() => openLightbox('front')} />
                    <CardQrPreviewSide url={cardBack.url} alt="Business card back" label="Back"
                      width={1125} height={675} disabled={!lightboxProof} onWarm={() => warmLightbox('back')} onOpen={() => openLightbox('back')} />
                  </>
                ) : (
                  <p className={styles.hint}>
                    {cardError ?? (destinationUrl ? 'Making your card…' : 'The card appears when the site address is ready.')}
                  </p>
                )}
              </div>
              {cardWarnings.map((w) => <p key={w} className={styles.error} role="status">{w}</p>)}
              {cardError && cardFront ? <p className={styles.error} role="alert">{cardError}</p> : null}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.button}
                  disabled={!cardFront || !cardBack || cardLoading || busy === 'card-pdf' || Boolean(cardPending)}
                  onClick={downloadCardPdf}
                >
                  {busy === 'card-pdf' ? 'Making print PDF…' : 'Download print PDF'}
                </button>
                <button
                  type="button"
                  className={styles.button}
                  disabled={!cardFront || cardLoading || Boolean(cardPending)}
                  onClick={() => void downloadPlainCardFront()}
                >
                  Front PNG
                </button>
                {messageText ? (
                  <button type="button" className={styles.button} disabled={!cardFront || cardLoading}
                    onClick={() => downloadCardPng('front')}>{messageText} front PNG</button>
                ) : null}
                <button
                  type="button"
                  className={styles.button}
                  disabled={!cardBack || cardLoading || Boolean(cardPending)}
                  onClick={() => downloadCardPng('back')}
                >
                  Back PNG
                </button>
              </div>
              <p className={styles.hint}>
                The preview is the print file: 3.5 × 2 in with 0.125 in bleed at 300 dpi. The PDF
                has both sides in CMYK with crop marks. Your card follows your site theme and fonts.
              </p>
            </>
          )}

          <div className={styles.subPanel} id="card-qr-shipping" tabIndex={-1} aria-labelledby="card-qr-ship-label">
            <div className={styles.subHead}>
              <p className={styles.subTitle} id="card-qr-ship-label">Shipping address</p>
              <p className={styles.hint}>Save it once. You only need to edit it if you move. US addresses only.</p>
            </div>
            {showAddressForm ? (
              <form
                className={styles.addrGrid}
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  void saveAddress()
                }}
              >
                {addressField('name', 'Name', { auto: 'name', wide: true, max: 80 })}
                {addressField('street1', 'Street address', { auto: 'address-line1', wide: true })}
                {addressField('street2', 'Apt, suite, unit', { auto: 'address-line2', wide: true, optional: true })}
                {addressField('city', 'City', { auto: 'address-level2', max: 60 })}
                <div className={styles.addrPair}>
                  {addressField('state', 'State', { auto: 'address-level1', max: 2, upper: true, placeholder: 'TX' })}
                  {addressField('zip', 'ZIP', { auto: 'postal-code', max: 10, mode: 'numeric', placeholder: '78701' })}
                </div>
                {addressField('phone', 'Phone', { auto: 'tel', optional: true, max: 24, mode: 'tel' })}
                <div className={`${styles.actions} ${styles.addrWide}`}>
                  <button type="submit" className={`${styles.button} ${styles.buttonPrimary}`} disabled={busy === 'address'}>
                    {busy === 'address' ? 'Saving…' : 'Save address'}
                  </button>
                  {shipAddress ? (
                    <button
                      type="button"
                      className={styles.button}
                      onClick={() => {
                        setAddressDraft(shipAddress)
                        setAddressErrors({})
                        setAddressEditing(false)
                      }}
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </form>
            ) : (
              <div className={styles.shipSummary}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.shipIcon}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="7" cy="17.5" r="1.7" fill="currentColor"/><circle cx="17.5" cy="17.5" r="1.7" fill="currentColor"/></svg>
                <p className={styles.shipText}>
                  <strong>Ship to:</strong> {cardQrShipAddressSummary(shipAddress!)}
                  {shipAddress!.phone ? <span className={styles.shipPhone}> · {shipAddress!.phone}</span> : null}
                </p>
                <button type="button" className={styles.button} onClick={() => {
                  setAddressEditing(true)
                  setAddressMessage(null)
                  if (postcardProfile) {
                    setDetailsConfirmedAt(null)
                    setQrScannedAt(null)
                  }
                }}>
                  Edit
                </button>
              </div>
            )}
            {addressMessage ? <p className={styles.hint} role="status">{addressMessage}</p> : null}
          </div>

          <div className={styles.subPanel} aria-labelledby="card-qr-proof-label">
            <div className={styles.subHead}>
              <p className={styles.subTitle} id="card-qr-proof-label">Approve your proof</p>
              <p className={styles.hint}>The {products} print exactly like the preview above. We save this proof with your order.</p>
            </div>
            <div className={styles.proofChecks}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  disabled={isPostcard && (!postcardPreview.proof || showAddressForm)}
                  checked={Boolean(detailsConfirmedAt)}
                  onChange={(event) => setDetailsConfirmedAt(event.target.checked ? new Date().toISOString() : null)}
                />
                <span className={styles.checkBox} aria-hidden="true" />
                <span className={styles.checkText}>I&apos;ve checked my name, spelling, phone number and details, and want these printed exactly as shown.</span>
              </label>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  disabled={isPostcard && (!postcardPreview.proof || showAddressForm)}
                  checked={Boolean(qrScannedAt)}
                  onChange={(event) => setQrScannedAt(event.target.checked ? new Date().toISOString() : null)}
                />
                <span className={styles.checkBox} aria-hidden="true" />
                <span className={styles.checkText}>I scanned the {isPostcard ? 'QR code on the postcard back' : 'QR code'} with my phone and it opened my site.</span>
              </label>
            </div>
          </div>

          <div className={styles.order}>
            {isPostcard ? (
              <fieldset className={styles.postcardPacks} disabled={busy === 'checkout'}>
                <legend className={styles.fieldLabel}>Order printed postcards</legend>
                <div className={styles.prices}>
                  {Object.values(POSTCARD_PACKS).map(pack => (
                    <label key={pack.quantity} className={styles.price} data-selected={quantity === pack.quantity || undefined}>
                      <span>
                        <input type="radio" name="postcard-pack" checked={quantity === pack.quantity}
                          onChange={() => setQuantity(pack.quantity)} />{' '}
                        {pack.label}
                      </span>
                      <strong>{pack.priceLabel}</strong>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <div>
                <p className={styles.fieldLabel} id="card-qr-pack-label">Order printed cards</p>
                <div className={styles.prices} role="radiogroup" aria-labelledby="card-qr-pack-label">
                  {([500, 1000] as const).map((packQuantity) => {
                    const pack = CARD_QR_PACKS[packQuantity]
                    return (
                      <button
                        key={pack.quantity}
                        type="button"
                        role="radio"
                        className={styles.price}
                        aria-checked={quantity === pack.quantity}
                        onClick={() => setQuantity(pack.quantity)}
                      >
                        <span>{pack.label}</span>
                        <strong>{pack.priceLabel}</strong>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            <div className={styles.orderAction}>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonPrimary}`}
                disabled={!destinationUrl || busy === 'checkout' || !printReady || orderBlockers.length > 0}
                aria-describedby="card-qr-order-hint"
                onClick={addToOrder}
              >
                {busy === 'checkout' ? 'Saving proof…' : (editingItem ? 'Save item · ' : 'Add to order · ') + packs[quantity].priceLabel}
              </button>
              {checkoutError ? <p className={styles.error} role="alert">{checkoutError}</p> : null}
              {orderBlockers.length ? (
                <p className={styles.lockHint} id="card-qr-order-hint" role="status">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.9"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.9"/></svg>
                  To add to your order, {orderBlockers.join(', ').replace(/, ([^,]*)$/, ' and $1')}.
                </p>
              ) : (
                <p className={styles.readyHint} id="card-qr-order-hint" role="status">Ready to add. Your approved proof is saved with this item.</p>
              )}
              {editingItem ? <button type="button" className={styles.button} onClick={finishEditing}>Cancel edit</button> : null}
            </div>
          </div>
          <div className={styles.finePrint}>
            <p>{CARD_QR_PRICE_COPY} {CARD_QR_SHIPPING_COPY}</p>
            <p>{CARD_QR_TURNAROUND_COPY}</p>
            <p>{CARD_QR_REGION_COPY}</p>
            <p>
              Print spec: {printSpec.trim} trim, {printSpec.bleed} bleed, {printSpec.safe} safe, {printSpec.stock}.
            </p>
          </div>
          {lightboxProof ? (
            <CardQrLightbox
              key={lightboxProof.key}
              side={lightbox?.proofKey === lightboxProof.key ? lightbox.side : null}
              onSideChange={openLightbox}
              onClose={() => setLightbox(null)}
              source={lightboxProof.source}
              warmSide={warmPreview?.key === lightboxProof.key ? warmPreview.side : null}
              downloadPdf={postcardRequest ? () => void downloadPostcard('pdf') : downloadCardPdf}
              pdfLabel={busy === 'postcard-pdf' ? 'Preparing…' : busy === 'card-pdf' ? 'Making print PDF…' : 'Download print PDF'}
              pdfDisabled={postcardRequest ? Boolean(busy) : busy === 'card-pdf'}
              pdfError={postcardRequest ? postcardMessage : cardError}
            />
          ) : null}
        </section>
      </div>
      <CardQrOrderBar items={items} address={showAddressForm ? null : shipAddress} busy={cartBusy || busy === 'checkout'}
        error={cartError} onEdit={editItem} onRemove={removeItem} onCheckout={startCartCheckout}
        onAddress={() => {
          if (shipAddress) setAddressDraft(shipAddress)
          setAddressEditing(true)
          document.getElementById('card-qr-shipping')?.focus()
        }} />
    </div>
  )
}
