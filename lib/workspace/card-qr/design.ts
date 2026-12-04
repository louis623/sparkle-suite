import { SOCIAL_HERO_LABELS, SOCIAL_HERO_ORDER } from '@/lib/public-site/social-hero'
import { cleanPrintText, FRONT_MESSAGE_LIMIT, parseFrontMessage, type FrontMessageOptions } from './front-message'
import { ServiceError } from '@/lib/services/errors'

export const CARD_QR_TEMPLATE_IDS = [
  'match-site',
  'halloween',
  'classic-ivory',
] as const

export type CardQrTemplateId = (typeof CARD_QR_TEMPLATE_IDS)[number]

export interface CardQrFields {
  name: boolean
  email: boolean
  qr: boolean
  discount: boolean
  social: boolean
  /** Business card back: website line. */
  website: boolean
  /** Business card back: the rep's text-to-link number (checkbox in the card section). */
  textLink: boolean
  /** QR flyer: the rep's text-to-link number (checkbox in the flyer section). */
  flyerTextLink: boolean
}

export const CARD_QR_ICONS = [
  'none',
  'diamond-solid',
  'diamond-two-tone',
  'unicorn-line',
  'unicorn-two-tone',
  'heart',
  'smiley',
  'gem-ring',
  'crown',
  'butterfly',
  'heart-sparkle',
  'gift',
  'peace',
  'cross',
  'bath-bomb',
  'ladybug',
  'rose',
  'daisy',
  'tulips',
  'palm',
  'cowboy-hat',
  'cowboy-hat-side',
  'bat',
  'skull',
  'jack-o-lantern',
  'jack-o-lantern-spooky',
  'xmas-tree',
  'xmas-tree-ornaments',
  'snowflake',
  'wreath',
  'candy-cane',
  'santa-hat',
  'cowgirl-boot',
] as const

export type CardQrIcon = (typeof CARD_QR_ICONS)[number]

export const CARD_QR_ICON_LABELS: Record<CardQrIcon, string> = {
  none: 'None',
  'diamond-solid': 'Diamond',
  'diamond-two-tone': 'Shaded diamond',
  'unicorn-line': 'Unicorn',
  'unicorn-two-tone': 'Shaded unicorn',
  heart: 'Heart',
  smiley: 'Smiley',
  'gem-ring': 'Ring',
  crown: 'Crown',
  butterfly: 'Butterfly',
  'heart-sparkle': "Sparkling heart",
  'gift': "Gift",
  'peace': "Peace sign",
  'cross': "Cross",
  'bath-bomb': "Bath bomb",
  'ladybug': "Ladybug",
  'rose': "Rose",
  'daisy': "Daisy",
  'tulips': "Tulips",
  'palm': "Palm tree",
  'cowboy-hat': "Cowboy hat",
  'cowboy-hat-side': "Cowboy hat (side)",
  'bat': "Bat",
  'skull': "Skull",
  'jack-o-lantern': "Jack-o-lantern",
  'jack-o-lantern-spooky': "Spooky jack-o-lantern",
  'xmas-tree': "Christmas tree",
  'xmas-tree-ornaments': "Ornament tree",
  'snowflake': "Snowflake",
  'wreath': "Wreath",
  'candy-cane': "Candy cane",
  'santa-hat': "Santa hat",
  'cowgirl-boot': "Cowgirl boot",
}

/** Picker groups (Louis, Oct 11). Every icon appears in exactly one group. */
export const CARD_QR_ICON_GROUPS: ReadonlyArray<{ id: string; label: string; icons: readonly CardQrIcon[] }> = [
  { id: 'everyday', label: 'Everyday', icons: ['none', 'diamond-solid', 'diamond-two-tone', 'unicorn-line', 'unicorn-two-tone', 'heart', 'smiley', 'gem-ring', 'crown', 'butterfly', 'heart-sparkle', 'gift', 'peace', 'cross', 'bath-bomb', 'ladybug', 'rose', 'daisy', 'tulips'] },
  { id: 'beach-western', label: 'Beach and Western', icons: ['palm', 'cowboy-hat', 'cowboy-hat-side', 'cowgirl-boot'] },
  { id: 'halloween', label: 'Halloween', icons: ['bat', 'skull', 'jack-o-lantern', 'jack-o-lantern-spooky'] },
  { id: 'christmas', label: 'Christmas', icons: ['xmas-tree', 'xmas-tree-ornaments', 'snowflake', 'wreath', 'candy-cane', 'santa-hat'] },
]

/** Saved before the 2026-10-09 icon refresh. */
const LEGACY_CARD_QR_ICONS: Record<string, CardQrIcon> = {
  diamond: 'diamond-solid',
  unicorn: 'unicorn-two-tone',
}

/** Platforms the card back can show a brand mark for (Louis, Oct 11). */
export const CARD_QR_SOCIAL_PLATFORMS = ['tiktok', 'instagram', 'facebook', 'whatnot', 'youtube'] as const
export type CardQrSocialPlatform = (typeof CARD_QR_SOCIAL_PLATFORMS)[number]
export const CARD_QR_SOCIAL_PLATFORM_LABELS: Record<CardQrSocialPlatform, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook VIP',
  whatnot: 'Whatnot',
  youtube: 'YouTube',
}
export function parseCardQrSocialPlatform(value: unknown): CardQrSocialPlatform | null {
  return CARD_QR_SOCIAL_PLATFORMS.includes(value as CardQrSocialPlatform) ? (value as CardQrSocialPlatform) : null
}

export interface CardQrDesign extends FrontMessageOptions {
  templateId: CardQrTemplateId
  fields: CardQrFields
  discountCode: string
  qrIcon: CardQrIcon
  /** Entered by the rep. Never filled from the account phone. Empty = no text line. */
  textLinkNumber: string
  /** Which handle (and brand mark) the card back shows. */
  socialPlatform: CardQrSocialPlatform
  socialPlatforms?: CardQrSocialPlatform[]
  facebookVipLabel?: string
}

export const DEFAULT_CARD_QR_DESIGN: CardQrDesign = {
  templateId: 'match-site',
  fields: {
    name: true,
    email: true,
    qr: true,
    discount: false,
    social: true,
    website: true,
    textLink: false,
    flyerTextLink: false,
  },
  discountCode: '',
  qrIcon: 'none',
  textLinkNumber: '',
  socialPlatform: 'tiktok',
}

export function parseCardQrIcon(value: unknown): CardQrIcon | null {
  if (typeof value === 'string' && value in LEGACY_CARD_QR_ICONS) return LEGACY_CARD_QR_ICONS[value]
  return CARD_QR_ICONS.includes(value as CardQrIcon) ? (value as CardQrIcon) : null
}

/** Absent means None. A present unknown value is a bad request. */
export function cardQrIconFromRequest(value: unknown): CardQrIcon {
  if (value == null || value === '') return 'none'
  const icon = parseCardQrIcon(value)
  if (!icon) {
    throw new ServiceError({
      code: 'CARD_QR_ICON_INVALID',
      message: `QR icon must be one of: ${CARD_QR_ICONS.join(', ')}.`,
      userMessage: 'Choose a center mark from the list.',
      statusCode: 400,
    })
  }
  return icon
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function cleanDiscountCode(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40)
}

export const CARD_QR_TEXT_LINK_MAX = 24

/**
 * The number customers text to get the shop link. Digits and phone punctuation only.
 * Ten US digits (or 1 + ten) are shown as (555) 201-4410.
 */
export function cleanTextLinkNumber(value: unknown) {
  if (typeof value !== 'string') return ''
  const raw = value.replace(/[^0-9+().\- ]/g, '').replace(/\s+/g, ' ').trim().slice(0, CARD_QR_TEXT_LINK_MAX)
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  const us = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
  if (us.length === 10 && !raw.startsWith('+')) {
    return `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}`
  }
  return raw
}

export function textLinkLabel(number: string, product: 'card' | 'flyer' | 'postcard' = 'card') {
  const value = product === 'flyer' ? number.trim() : number
  if (!value) return ''
  if (product === 'flyer') return `Text ${value} for the shop link`
  if (product === 'postcard') return `Text ${value} for more info`
  return `Text ${value}`
}

/**
 * Old saved templateId values still parse, including halloween and classic-ivory.
 * The flyer ignores them and follows the current site theme. No migration:
 * the template_id column stays.
 */
export function parseCardQrDesign(value: unknown): CardQrDesign {
  const record = isRecord(value) ? value : {}
  const templateId = CARD_QR_TEMPLATE_IDS.includes(record.templateId as CardQrTemplateId)
    ? (record.templateId as CardQrTemplateId)
    : DEFAULT_CARD_QR_DESIGN.templateId
  const fields = isRecord(record.fields) ? record.fields : {}
  const readFlag = (key: keyof CardQrFields, fallback: boolean) =>
    typeof fields[key] === 'boolean' ? fields[key] : fallback

  const legacyPlatform = parseCardQrSocialPlatform(record.socialPlatform) ?? DEFAULT_CARD_QR_DESIGN.socialPlatform
  const platforms = Array.isArray(record.socialPlatforms)
    ? [...new Set(record.socialPlatforms.map(parseCardQrSocialPlatform).filter(platform => platform !== null))].slice(0, 3)
    : undefined

  return {
    templateId,
    fields: {
      name: readFlag('name', DEFAULT_CARD_QR_DESIGN.fields.name),
      email: readFlag('email', DEFAULT_CARD_QR_DESIGN.fields.email),
      qr: readFlag('qr', DEFAULT_CARD_QR_DESIGN.fields.qr),
      discount: readFlag('discount', DEFAULT_CARD_QR_DESIGN.fields.discount),
      social: readFlag('social', DEFAULT_CARD_QR_DESIGN.fields.social),
      website: readFlag('website', DEFAULT_CARD_QR_DESIGN.fields.website),
      textLink: readFlag('textLink', DEFAULT_CARD_QR_DESIGN.fields.textLink),
      flyerTextLink: readFlag('flyerTextLink', DEFAULT_CARD_QR_DESIGN.fields.flyerTextLink),
    },
    discountCode: cleanDiscountCode(record.discountCode),
    qrIcon: parseCardQrIcon(record.qrIcon) ?? DEFAULT_CARD_QR_DESIGN.qrIcon,
    textLinkNumber: cleanTextLinkNumber(record.textLinkNumber),
    socialPlatform: platforms?.[0] ?? legacyPlatform,
    ...(platforms ? { socialPlatforms: platforms } : {}),
    ...(typeof record.facebookVipLabel === 'string' ? { facebookVipLabel: cleanPrintText(record.facebookVipLabel, 32) } : {}),
    ...(parseFrontMessage(record.frontMessage) ? {
      frontMessage: parseFrontMessage(record.frontMessage),
      frontMessageCustom: cleanPrintText(record.frontMessageCustom, FRONT_MESSAGE_LIMIT),
    } : {}),
  }
}

export function formatCardQrSocialLine(
  socialHandles: Record<string, string | null | undefined> | null | undefined,
) {
  const handles = socialHandles ?? {}
  const parts = SOCIAL_HERO_ORDER.flatMap((platform) => {
    const raw = handles[platform]?.trim()
    if (!raw) return []
    const handle = raw
      .replace(/^https?:\/\/(www\.)?/i, '')
      .replace(/\/$/, '')
    const short = handle.length > 42 ? `${handle.slice(0, 39)}…` : handle
    return [`${SOCIAL_HERO_LABELS[platform]} ${short.startsWith('@') || short.includes('/') ? short : `@${short}`}`]
  })
  return parts.slice(0, 3).join(' · ')
}

export interface CardQrCopyInput {
  displayName?: string | null
  businessName?: string | null
  email?: string | null
  socialHandles?: Record<string, string | null | undefined> | null
}

/** Account lines for the flyer and card. Discount stays off. QR is always drawn separately. */
export function buildCardQrCopyLines(input: CardQrCopyInput) {
  const lines: string[] = []
  const name = input.displayName?.trim() || ''
  const business = input.businessName?.trim() || ''
  if (business) lines.push(business)
  if (name && name.localeCompare(business, undefined, { sensitivity: 'base' }) !== 0) {
    lines.push(name)
  }
  const email = input.email?.trim() || ''
  if (email) lines.push(email)
  const social = formatCardQrSocialLine(input.socialHandles)
  if (social) lines.push(social)
  return lines
}
