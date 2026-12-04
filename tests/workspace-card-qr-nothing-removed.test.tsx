// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { CardQrTool } from '@/app/nic-nac/components/CardQrTool'
import {
  CARD_QR_ICON_GROUPS, CARD_QR_ICON_LABELS, DEFAULT_CARD_QR_DESIGN, textLinkLabel,
} from '@/lib/workspace/card-qr/design'
import { cardQrDesignThemeOptions } from '@/lib/workspace/card-qr/design-theme'
import { CARD_QR_FLYER_BEING_BUILT_MESSAGE, flyerTextLinkLine } from '@/lib/workspace/card-qr/flyer-copy'

export const CARD_QR_NOTHING_REMOVED = Object.freeze({
  1: 'Cards & QR heading',
  2: 'Five quick steps introduction',
  3: 'Five step links',
  4: 'Order return, notice, and error banners',
  5: 'Current theme and Your site badge',
  6: 'Change theme, Done, and complete theme grid',
  7: 'Current theme status',
  8: 'Text-to-link number field',
  9: 'Save number, Remove number, and Saved states',
  10: 'Saved number and account phone hint',
  11: 'All 33 center marks in four named groups',
  12: 'Selected center mark status',
  13: 'QR destination and short link',
  14: 'Download QR',
  15: 'Copy QR',
  16: 'QR preview and scan note',
  17: 'Flyer text-to-link checkbox and hint',
  18: 'JPG and PNG choices and hint',
  19: 'Flyer download, loading, and pending states',
  20: 'Flyer placement hint',
  21: 'Flyer preview, pending notice, and error',
  22: 'Flyer text-to-link print line',
  23: 'Step 5 heading and lede',
  24: 'Print text-to-link checkbox and hint',
  25: 'Five back-of-print toggles',
  26: 'Website gating and hint',
  27: 'Discount code line hint',
  28: 'Four social platforms and handle hint',
  29: 'Card previews, warnings, error, loading, and pending states',
  30: 'Download print PDF',
  31: 'Front PNG',
  32: 'Back PNG',
  33: 'Business card print spec hint',
  34: 'Shipping summary, Edit, and all address fields',
  35: 'Details proof checkbox',
  36: 'Scan proof checkbox',
  37: 'Both business card pack quantities and prices',
  38: 'Checkout, lock and ready hints, and error',
  39: 'After-payment guidance',
  40: 'Four fine-print lines',
  41: 'Print product choice',
  42: 'Thank You on the front',
  43: 'Photo checkbox and Add a photo when no portrait exists',
  44: 'Plain Front PNG and Thank You front PNG',
  45: 'Postcard previews, Retry preview, and print spec hint',
  46: 'Both postcard pack quantities and prices',
  48: 'Add to order',
  47: 'Postcard proof gating while loading and editing the address',
} as const)

const NUMBER = '(555) 201-4410'
const ADDRESS = {
  name: 'Test Rep', street1: '123 Test Way', street2: 'Unit 2', city: 'Austin', state: 'TX', zip: '78701', phone: NUMBER,
}
const PRESET = 'amethyst'
const REP = '00000000-0000-0000-0000-000000000001'
const ENDPOINT = '/api/workspace/card-qr'
const DETAILS = "I've checked my name, spelling, phone number and details, and want these printed exactly as shown."
const CARD_SCAN = 'I scanned the QR code with my phone and it opened my site.'
const POSTCARD_SCAN = 'I scanned the QR code on the postcard back with my phone and it opened my site.'

function required<T>(value: T | null | undefined, name: string): T {
  expect(value, name).toBeTruthy()
  return value!
}

function findButton(scope: ParentNode, label: string) {
  return required([...scope.querySelectorAll('button')].find(button =>
    !button.closest('dialog:not([open])') &&
    (button.getAttribute('aria-label') ?? button.textContent?.trim()) === label,
  ), label)
}

function labeledInput(scope: ParentNode, label: string) {
  const match = [...scope.querySelectorAll('label')].find(item => item.textContent?.trim() === label)
  return required(match?.querySelector('input'), label)
}

function previewImage(scope: ParentNode, alt: string) {
  return required([...scope.querySelectorAll('img')].find(img => img.alt === alt), alt)
}

function contains(scope: Element, copy: string) {
  expect(scope.textContent).toContain(copy)
}

function packs(scope: ParentNode, labels: string[]) {
  const choices = [...scope.querySelectorAll('[role="radio"], label:has(input[type="radio"])')]
  for (const label of labels) {
    expect(choices.some(choice => choice.textContent?.replace(/\s/g, '') === label.replace(/\s/g, '')), label).toBe(true)
  }
}

it('keeps every listed Cards & QR control available through the existing workspace flow', async () => {
  let photo: boolean | null = true
  let postcardError = true
  let flyerState: 'ready' | 'pending' | 'error' = 'ready'
  let cardState: typeof flyerState = 'ready'
  const fullDigest = 'proof'
  let cart: Array<Record<string, unknown>> = []
  const fullRequests: string[] = []
  const cardRequests: string[] = []
  const proofOptions: Array<{ thankYouFront: boolean; showProfilePhoto: boolean }> = []
  const warning = 'Your Facebook VIP line was left off so everything fits.'
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.split('?')[0]
    const body = JSON.parse(String(init?.body ?? '{}'))
    const image = (kind: string, headers: Record<string, string> = {}) =>
      new Response(new Blob(['image'], { type: kind }), { headers: { 'Content-Type': kind, ...headers } })
    if (path === ENDPOINT) {
      if (init?.method === 'PUT') return Response.json({ iconStored: false })
      return Response.json({
        profile: { design: { ...DEFAULT_CARD_QR_DESIGN, textLinkNumber: NUMBER } },
        postcards: photo === null ? null : { hasProfilePhoto: photo, thankYouFront: false, showProfilePhoto: false },
      })
    }
    if (path === ENDPOINT + '/address') return Response.json({ address: ADDRESS })
    if (path === ENDPOINT + '/order') return Response.json({ message: 'Order received for test proof.' })
    if (path === ENDPOINT + '/qr') return image('image/png')
    if (path === ENDPOINT + '/flyer') {
      if (flyerState === 'pending') return Response.json({ status: 'being_built' })
      if (flyerState === 'error') return Response.json({ error: 'Test flyer error' }, { status: 422 })
      return image(body.format === 'jpg' ? 'image/jpeg' : 'image/png')
    }
    if (path === ENDPOINT + '/card') {
      cardRequests.push(body.output)
      if (cardState === 'pending') return Response.json({ status: 'being_built', message: 'Your custom card is being built.' })
      if (cardState === 'error') return Response.json({ error: 'Test card error' }, { status: 422 })
      return image('image/png', body.output === 'back'
        ? { 'X-Card-Qr-Card-Warnings': encodeURIComponent(JSON.stringify(['Test card warning'])) } : {})
    }
    if (path === ENDPOINT + '/postcard') {
      if (init?.method === 'PUT') {
        proofOptions.push(body)
        return Response.json({ ok: true })
      }
      if (body.preview && postcardError) return Response.json({ error: 'Test postcard error' }, { status: 422 })
      if (!body.preview) fullRequests.push(body.output)
      return image(body.preview ? 'image/webp' : 'image/png', {
        'X-Postcard-Proof': body.preview ? 'proof' : fullDigest,
        ...(body.output === 'back' ? { 'X-Postcard-Warnings': encodeURIComponent(JSON.stringify([warning])) } : {}),
      })
    }
    if (path === ENDPOINT + '/cart') {
      if (!init?.method) return Response.json({ items: cart })
      const item = {
        id: 'print-line', product: 'business_cards', quantity: 500, amountCents: 10000, theme: 'site',
        themeLabel: 'Your site', design: DEFAULT_CARD_QR_DESIGN, postcardOptions: null, socials: [],
        approvedAt: '2026-12-03T00:00:00Z', thumbnail: 'blob:saved-proof',
      }
      cart = [item]
      return Response.json({ item })
    }
    if (path === ENDPOINT + '/checkout') return Response.json({ error: 'Test checkout error' }, { status: 409 })
    throw new Error(`Unexpected workspace request: ${path}`)
  })

  vi.useFakeTimers()
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', fetchMock)
  let decodeBack: (() => void) | undefined
  let deferBack = false
  vi.stubGlobal('Image', class {
    src = ''
    fetchPriority = ''
    decode() {
      if (!deferBack) return Promise.resolve()
      deferBack = false
      return new Promise<void>(resolve => { decodeBack = resolve })
    }
  })
  let nextUrl = 0
  const revokeObjectUrl = vi.fn()
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return `blob:card-qr-test-${++nextUrl}` }
    static revokeObjectURL = revokeObjectUrl
  })
  const dialogPrototype = HTMLDialogElement.prototype
  const showModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal')
  const close = Object.getOwnPropertyDescriptor(dialogPrototype, 'close')
  Object.defineProperties(dialogPrototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
    close: { configurable: true, value(this: HTMLDialogElement) {
      this.open = false
      this.dispatchEvent(new Event('close'))
    } },
  })

  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const checkedRows = new Set<string>()
  function check(row: keyof typeof CARD_QR_NOTHING_REMOVED, verify: () => void) {
    verify()
    checkedRows.add(CARD_QR_NOTHING_REMOVED[row])
  }
  const click = (element: HTMLElement) => act(async () => { element.click() })
  const flushProofs = () => act(async () => { await vi.advanceTimersByTimeAsync(350) })
  const section = (id: string) => required(host.querySelector<HTMLElement>(`section[aria-labelledby="card-qr-${id}"]`), id)
  const openDialog = () => required(host.querySelector<HTMLDialogElement>('dialog[open]'), 'Full-size preview dialog')
  let key = 0
  const mount = () => act(async () => {
    root.render(<CardQrTool key={++key} siteHref="/shop/test" displayName="Test Rep" businessName="Test Shop"
      email="rep@example.test" appearancePreset={PRESET} socialHandles={{ tiktok: '@testshop' }} repId={REP} />)
  })

  try {
    window.history.replaceState(null, '', '?cardOrder=success&session_id=test-proof')
    await mount()
    const theme = section('theme')
    const text = section('text')
    const qr = section('code')
    const flyer = section('flyer')
    const print = section('cards')
    for (const [step, heading] of [
      [theme, 'Pick your theme'], [text, 'Enter your text-to-link phone number'], [qr, 'QR code'], [flyer, 'QR flyer'],
    ] as const) {
      contains(required(step.querySelector('h3'), heading), heading)
    }

    check(1, () => expect(host.querySelector('header h2')?.textContent).toBe('Cards & QR'))
    check(2, () => {
      contains(host, 'Five quick steps, top to bottom')
      contains(host, 'order business cards or postcards (paid before anyone prints them)')
    })
    check(3, () => {
      expect([...host.querySelectorAll('[aria-label="Steps"] a')].map(link => link.textContent)).toEqual([
        '1Theme', '2Text-to-link (optional)', '3QR code', '4QR flyer', '5Print order',
      ])
    })
    check(5, () => contains(findButton(theme, 'Current theme: Chasing Unicorns (Amethyst). Change theme'), 'Your site'))
    await click(findButton(theme, 'Change theme'))
    check(6, () => {
      findButton(theme, 'Done')
      expect(theme.querySelectorAll('[role="radio"]')).toHaveLength(cardQrDesignThemeOptions(PRESET, null).length)
    })
    await click(findButton(theme, 'Done'))
    check(7, () => contains(theme, 'Using your site design.'))
    const number = labeledInput(text, 'Your text-to-link number')
    check(8, () => expect(number.type).toBe('tel'))
    const setNumber = (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(number, value)
      number.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(findButton(text, 'Saved').disabled).toBe(true)
    await setNumber('')
    expect(findButton(text, 'Remove number').disabled).toBe(false)
    await setNumber('(555) 201-4499')
    check(9, () => expect(findButton(text, 'Save number').disabled).toBe(false))
    await setNumber(NUMBER)
    check(10, () => contains(text, `Saved: ${NUMBER}. It is never copied from your account phone.`))

    check(11, () => {
      const radios = [...qr.querySelectorAll('[role="radio"]')]
      expect(radios).toHaveLength(33)
      expect(radios).toHaveLength(CARD_QR_ICON_GROUPS.reduce((total, group) => total + group.icons.length, 0))
      for (const group of CARD_QR_ICON_GROUPS) {
        const labelId = `card-qr-mark-${group.id}`
        expect(qr.querySelector(`#${labelId}`)?.textContent).toBe(group.label)
        expect([...qr.querySelectorAll(`[aria-labelledby="${labelId}"] [role="radio"]`)]
          .map(mark => mark.getAttribute('aria-label'))).toEqual(group.icons.map(icon => CARD_QR_ICON_LABELS[icon]))
      }
      findButton(qr, 'None')
    })
    check(12, () => contains(qr, 'Selected: None'))
    check(13, () => {
      contains(qr, 'Goes to')
      contains(qr, '/shop/test')
      expect(qr.textContent).toMatch(/Short link .*\/q\/[A-Za-z0-9]{6}\?src=qr/)
    })
    check(14, () => expect(findButton(qr, 'Download QR').disabled).toBe(false))
    check(15, () => expect(findButton(qr, 'Copy QR').disabled).toBe(false))
    check(16, () => {
      previewImage(qr, 'QR code for your Suite customer site')
      contains(qr, 'Scan this now')
    })
    check(17, () => {
      expect(labeledInput(flyer, 'Add text-to-link number').type).toBe('checkbox')
      contains(flyer, 'Shows your number under the steps on your flyer.')
    })
    check(18, () => {
      for (const label of ['JPG', 'PNG']) expect(findButton(flyer, label).getAttribute('role')).toBe('radio')
      contains(flyer, 'JPG is best for texting and posting from a phone. PNG is full quality.')
    })
    const flyerTextCheck = labeledInput(flyer, 'Add text-to-link number')
    await click(flyerTextCheck)
    await click(findButton(flyer, 'PNG'))
    expect(findButton(flyer, 'Download PNG').disabled).toBe(false)
    flyerState = 'error'
    await click(findButton(flyer, 'JPG'))
    contains(flyer, 'Test flyer error')
    flyerState = 'pending'
    await click(findButton(flyer, 'PNG'))
    expect(findButton(flyer, 'Flyer in progress').disabled).toBe(true)
    contains(flyer, CARD_QR_FLYER_BEING_BUILT_MESSAGE)
    flyerState = 'ready'
    expect(findButton(flyer, 'PNG').disabled).toBe(true)
    await click(flyerTextCheck)
    check(19, () => expect(findButton(flyer, 'Download PNG').disabled).toBe(false))
    await click(findButton(flyer, 'JPG'))
    expect(findButton(flyer, 'Download JPG').disabled).toBe(false)
    check(20, () => contains(flyer, 'The name and QR stay in the middle'))
    check(21, () => previewImage(flyer, 'QR flyer preview'))
    check(22, () => {
      expect(flyerTextLinkLine(NUMBER)).toBe(`Text ${NUMBER} for the shop link`)
      expect(textLinkLabel(NUMBER, 'card')).toBe(`Text ${NUMBER}`)
      expect(textLinkLabel(NUMBER, 'postcard')).toBe(`Text ${NUMBER} for more info`)
    })
    contains(host, 'Order received for test proof.')
    contains(host, 'Your choices are on the preview. They are not saved on the profile yet.')

    check(23, () => {
      contains(required(print.querySelector('h3'), 'Step 5'), 'Print order')
      contains(print, 'Build business cards or postcards with your theme and shop QR')
    })
    check(24, () => {
      expect(labeledInput(print, 'Add text-to-link number').type).toBe('checkbox')
      contains(print, 'Shows your number as a Text line on the back of your card.')
    })
    check(25, () => {
      const toggles = required(print.querySelector('[aria-labelledby="card-qr-back-label"]'), 'Back of card')
      for (const label of ['Name', 'Email', 'Website', 'Social handle', 'Discount code line']) {
        expect(findButton(toggles, label).hasAttribute('aria-pressed')).toBe(true)
      }
      contains(print, 'Back of card')
    })
    check(26, () => {
      expect(findButton(print, 'Website').disabled).toBe(true)
      contains(print, 'Website shows on the card once your site has its own domain.')
    })
    await click(findButton(print, 'Discount code line'))
    check(27, () => contains(print, 'The discount code is a blank line so you can write a code in by hand.'))
    check(28, () => {
      contains(print, 'Social accounts')
      for (const label of ['TikTok', 'Instagram', 'Facebook VIP', 'Whatnot', 'YouTube']) {
        expect(findButton(print, label).hasAttribute('aria-pressed')).toBe(true)
      }
      contains(print, 'Not set yet.')
    })
    contains(print, 'Making your card…')
    await flushProofs()
    check(29, () => {
      previewImage(print, 'Business card front')
      previewImage(print, 'Business card back')
      contains(print, 'Test card warning')
    })
    check(30, () => expect(findButton(print, 'Download print PDF').disabled).toBe(false))
    check(31, () => expect(findButton(print, 'Front PNG').disabled).toBe(false))
    check(32, () => expect(findButton(print, 'Back PNG').disabled).toBe(false))
    check(33, () => contains(print, '3.5 × 2 in with 0.125 in bleed at 300 dpi'))

    const cardRequestCount = cardRequests.length
    await click(findButton(print, 'Full size: Business card front'))
    let dialog = openDialog()
    expect(dialog.getAttribute('closedby')).toBe('any')
    expect(findButton(dialog, 'Front').getAttribute('aria-pressed')).toBe('true')
    expect(previewImage(dialog, 'Business card front full size').width).toBe(1125)
    await click(findButton(dialog, 'Back'))
    expect(previewImage(dialog, 'Business card back full size').height).toBe(675)
    await click(findButton(dialog, 'Actual size'))
    expect(findButton(dialog, 'Actual size').getAttribute('aria-pressed')).toBe('true')
    findButton(dialog, 'Download print PDF')
    findButton(dialog, 'Close preview')
    expect(cardRequests).toHaveLength(cardRequestCount)
    await act(async () => { dialog.close() })
    await click(findButton(print, 'Full size: Business card back'))
    dialog = openDialog()
    expect(findButton(dialog, 'Back').getAttribute('aria-pressed')).toBe('true')
    await act(async () => { dialog.close() })

    contains(print, 'Ship to:')
    contains(print, ADDRESS.street1)
    await click(findButton(print, 'Edit'))
    check(34, () => {
      contains(print, 'Shipping address')
      for (const field of ['Name', 'Street address', 'Apt, suite, unit (optional)', 'City', 'State', 'ZIP', 'Phone (optional)']) {
        labeledInput(print, field)
      }
      findButton(print, 'Save address')
      findButton(print, 'Cancel')
    })
    await click(findButton(print, 'Cancel'))
    check(35, () => expect(labeledInput(print, DETAILS).type).toBe('checkbox'))
    check(36, () => expect(labeledInput(print, CARD_SCAN).type).toBe('checkbox'))
    check(37, () => packs(print, ['500 cards $100', '1,000 cards $120']))
    const add = findButton(print, 'Add to order · $100')
    expect(add.disabled).toBe(true)
    contains(print, 'To add to your order,')
    await click(labeledInput(print, DETAILS))
    await click(labeledInput(print, CARD_SCAN))
    contains(print, 'Ready to add.')
    await click(add)
    check(48, () => contains(host, 'Your order · 1 item'))
    await click(findButton(host, 'Review order'))
    const cartDialog = openDialog()
    await click(findButton(cartDialog, 'Checkout $100'))
    check(38, () => contains(cartDialog, 'Test checkout error'))
    check(39, () => contains(cartDialog, 'After payment you get an order number by email. Prints ship in about 14 business days.'))
    await click(findButton(cartDialog, 'Keep building'))
    check(4, () => {
      expect(print.previousElementSibling?.getAttribute('aria-labelledby')).toBe('card-qr-flyer')
      const banners = [...required(host.firstElementChild, 'Cards & QR page').children].slice(1, 3)
      expect(banners.map(banner => banner.textContent)).toEqual([
        'Order received for test proof.', 'Proof saved to your order.',
      ])
    })
    check(40, () => expect([...print.querySelectorAll(':scope > div:last-of-type > p')].map(line => line.textContent?.trim())).toEqual([
      expect.stringMatching(/All-in price.*UPS Ground/),
      expect.stringContaining('14 business days'),
      expect.stringContaining('Hawaii and Alaska'),
      expect.stringContaining('Print spec: 3.5 × 2 in trim'),
    ]))

    check(41, () => {
      contains(print, 'What are you printing?')
      expect(labeledInput(print, 'Business cards').checked).toBe(true)
      expect(labeledInput(print, 'Postcards').type).toBe('radio')
    })
    await click(labeledInput(print, 'Postcards'))
    const thankYou = findButton(print, 'Thank You')
    const portrait = labeledInput(print, 'Your photo on the back')
    check(42, () => expect(thankYou.getAttribute('aria-pressed')).toBe('false'))
    await click(thankYou)
    await click(portrait)
    expect(thankYou.getAttribute('aria-pressed')).toBe('true')
    expect(portrait.checked).toBe(true)
    expect(proofOptions.at(-1)).toMatchObject({ thankYouFront: true, showProfilePhoto: true })
    expect(labeledInput(print, DETAILS).disabled).toBe(true)
    expect(labeledInput(print, POSTCARD_SCAN).disabled).toBe(true)
    contains(print, 'Making your postcard…')
    await flushProofs()
    const retry = findButton(print, 'Retry preview')
    postcardError = false
    await click(retry)
    await flushProofs()
    check(44, () => {
      expect(findButton(print, 'Front PNG').disabled).toBe(false)
      expect(findButton(print, 'Thank You front PNG').disabled).toBe(false)
    })
    check(45, () => {
      previewImage(print, 'Postcard thank you front')
      previewImage(print, 'Postcard back')
      contains(print, '6 × 4 in postcard has 0.125 in bleed at 300 dpi')
    })
    contains(print, warning)
    check(46, () => packs(print, ['500 postcards $150', '1,000 postcards $230']))
    expect(labeledInput(print, DETAILS).disabled).toBe(false)
    expect(labeledInput(print, POSTCARD_SCAN).disabled).toBe(false)
    await click(findButton(print, 'Edit'))
    check(47, () => {
      expect(labeledInput(print, DETAILS).disabled).toBe(true)
      expect(labeledInput(print, POSTCARD_SCAN).disabled).toBe(true)
    })
    await click(findButton(print, 'Cancel'))
    expect(fullRequests).toEqual([])
    await click(findButton(print, 'Full size: Postcard thank you front'))
    dialog = openDialog()
    expect(fullRequests).toEqual(['thank-you', 'back'])
    const fullFront = previewImage(dialog, 'Postcard front full size')
    expect([fullFront.width, fullFront.height]).toEqual([1875, 1275])
    await click(findButton(dialog, 'Back'))
    const fullBack = previewImage(dialog, 'Postcard back full size').src
    findButton(dialog, 'Download print PDF')
    await act(async () => { dialog.close() })
    await click(findButton(print, 'Full size: Postcard back'))
    dialog = openDialog()
    expect(document.activeElement).toBe(findButton(dialog, 'Close preview'))
    await click(findButton(dialog, 'Actual size'))
    expect(document.activeElement).toBe(findButton(dialog, 'Actual size'))
    expect(dialog.dispatchEvent(new Event('cancel', { cancelable: true }))).toBe(true)
    expect(previewImage(dialog, 'Postcard back full size').src).toBe(fullBack)
    expect(fullRequests).toEqual(['thank-you', 'back'])
    await act(async () => { dialog.close() })
    await click(findButton(print, 'Happy Holidays'))
    await flushProofs()
    const backThumbnail = findButton(print, 'Full size: Postcard back')
    deferBack = true
    await act(async () => { backThumbnail.focus() })
    expect(fullRequests.at(-1)).toBe('back')
    await click(findButton(print, 'Full size: Postcard happy holidays front'))
    dialog = openDialog()
    await click(findButton(dialog, 'Back'))
    contains(dialog, 'Loading full-size preview')
    expect(dialog.querySelector('.lightboxImage img')).toBeNull()
    expect(dialog.querySelector('img[alt="Postcard front full size"]')).toBeNull()
    await act(async () => { decodeBack?.() })
    previewImage(dialog, 'Postcard back full size')
    await act(async () => { dialog.close() })


    window.history.replaceState(null, '', '/')
    photo = false
    await mount()
    await click(labeledInput(section('cards'), 'Postcards'))
    check(43, () => {
      expect(portrait.type).toBe('checkbox')
      const link = required(section('cards').querySelector('a[href="/nic-nac?section=site-settings"]'), 'Add a photo')
      expect(link.textContent).toBe('Add a photo')
    })
    photo = null
    flyerState = 'error'
    cardState = 'pending'
    await mount()
    contains(section('cards'), 'Business cards')
    expect(host.querySelector('[aria-label="Steps"] li:last-child')?.textContent).toBe('5Business cards')
    await flushProofs()
    contains(section('cards'), 'Your custom card is being built.')
    cardState = 'error'
    await click(findButton(section('cards'), 'Email'))
    await flushProofs()
    contains(section('cards'), 'Test card error')
    expect(revokeObjectUrl).toHaveBeenCalledWith(fullBack)
    expect([...checkedRows].sort()).toEqual(Object.values(CARD_QR_NOTHING_REMOVED).sort())
  } finally {
    await act(async () => root.unmount())
    host.remove()
    window.history.replaceState(null, '', '/')
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    if (close) Object.defineProperty(dialogPrototype, 'close', close)
    else Reflect.deleteProperty(dialogPrototype, 'close')
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
