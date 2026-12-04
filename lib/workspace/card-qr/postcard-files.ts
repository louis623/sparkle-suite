import { frontMessageText } from './front-message'
import { createHash } from 'node:crypto'
import { ServiceError } from '@/lib/services/errors'
import { bizcardFrontCopy, bizcardName, printSocialAccounts, bizcardWebsite } from './bizcard-copy'
import { BIZCARD_THEMES, resolveBizcard } from './bizcard-themes'
import type { loadCardQrContext } from './context'
import type { CardQrDesign } from './design'
import { requireCardQrShortUrl } from './short-link'
import { getPostcardTheme } from './postcard-themes'
import { renderPostcardBack, renderPostcardFront } from './postcard-render'
import { snapshotPostcardOptions } from './postcard-profile'
import { loadPostcardPortrait } from './postcard-portrait'
import type { PostcardOptions } from './postcard-options'

type Context = Awaited<ReturnType<typeof loadCardQrContext>>

export function postcardProofDigest(data: Buffer) {
  return createHash('sha256').update(data).digest('hex')
}

export function postcardRenderInputs(context: Context, design: CardQrDesign, themeChoice: unknown, options: PostcardOptions) {
  const site = resolveBizcard({
    appearancePreset: context.settings.appearancePreset,
    publicSiteSlug: context.rep.public_site_slug,
    customDomain: context.customDomain,
  })
  const siteTheme = site.status === 'ready'
    ? BIZCARD_THEMES[site.key].qrTheme
    : context.settings.appearancePreset
  const isSite = themeChoice == null || themeChoice === 'site'
  const theme = isSite
    ? getPostcardTheme(siteTheme) ?? getPostcardTheme(context.settings.appearancePreset)
    : typeof themeChoice === 'string' ? getPostcardTheme(themeChoice) : undefined
  if (!theme || (!isSite && theme.visibility !== 'community')) {
    throw new ServiceError({
      code: 'POSTCARD_THEME_INVALID',
      message: 'Postcard theme is missing or unavailable to this rep.',
      userMessage: 'Pick one of the postcard themes shown.',
      statusCode: 400,
    })
  }
  const fullName = site.status === 'ready' ? site.fullName : undefined
  const snapshot = snapshotPostcardOptions(options, context.settings)
  const front = (withMessage = true, legacyDownload = false) => renderPostcardFront({
    theme, ...bizcardFrontCopy({ ...context.settings, fullName }), thankYou: false,
    frontMessage: withMessage ? frontMessageText(snapshot) || (legacyDownload ? 'Thank You' : '') : '',
    preferTwo: theme.group !== 'custom',
  })
  const back = async (onWarning?: (warning: string) => void) => renderPostcardBack({
    theme,
    design,
    qrUrl: requireCardQrShortUrl(context.origin, context.repId),
    name: bizcardName(context.settings.displayName, fullName),
    email: context.settings.email,
    website: bizcardWebsite(context.customDomain),
    social: { handle: '', platform: '' },
    socials: printSocialAccounts(context.settings.socialHandles, design),
    portrait: snapshot.profilePhotoUrl && snapshot.profilePhotoFraming
      ? await loadPostcardPortrait(snapshot.profilePhotoUrl, snapshot.profilePhotoFraming, theme.text_colors.back)
      : null,
  }, onWarning)
  return { theme, snapshot, front, back }
}
