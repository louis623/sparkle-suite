import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync as readFileSyncRaw } from 'node:fs'
import { resolve } from 'node:path'
import { File } from 'node:buffer'

// Source assertions use LF snippets; Windows checkouts may contain CRLF.
function readFileSync(path: string, encoding: 'utf8') {
  return readFileSyncRaw(path, encoding).replace(/\r\n/g, '\n')
}

function toolsHubButtonMarkup(html: string, label: string) {
  const labelAt = html.indexOf(`>${label}<`)
  if (labelAt < 0) return ''
  const start = html.lastIndexOf('<button', labelAt)
  const end = html.indexOf('</button>', labelAt)
  return start < 0 || end < 0 ? '' : html.slice(start, end)
}

import {
  AccountBillingCard,
  BusinessCalculatorCard,
  DashboardPlaceholder,
  HelpResourcesCard,
  JewelryLibraryCard,
  LiveQueueTool,
  MessagesCenterCard,
  ReferralProgramCard,
  RecipesCard,
  CustomerRosterCard,
  SiteSettingsCard,
  ShowCalendarCard,
  TeamManagementCard,
  PublicTeamRosterPanel,
  applyJoinTeamRosterDraftPatch,
  resolveTeamPhotoPolishSource,
  resolveTeamPhotoSelectionFraming,
  createTeamPhotoPolishReviewState,
  advanceTeamPhotoPolishReview,
  buildTeamPhotoRemovalPatch,
  WalletSummaryCard,
  WorkspaceAppHeader,
  ToolsComingSoonPanel,
  ToolsHub,
  WisprFlowCard,
  WorkspaceAccessNotice,
  buildWorkspacePublicSiteLocation,
  buildJoinTeamRosterSavePayload,
  buildJoinTeamRosterRemovalPayload,
  buildTeamSignInHref,
  fetchTeamRequest,
  normalizeTeamRequestFailure,
  resolveTeamPersonSelection,
  TEAM_REQUEST_TIMEOUT_MESSAGE,
  TEAM_SESSION_EXPIRED_MESSAGE,
  teamResponseErrorMessage,
  confirmJoinTeamRosterRemoval,
  getJoinTeamRosterDraft,
  moveJoinTeamRosterMember,
  buildShowCalendarCells,
  buildHomeNextShowSummary,
  buildCustomerSparkleSiteHref,
  getAutoRechargeAmountOptions,
  getAutoRechargeDraft,
  getAutoRechargeThresholdOptions,
  getInitialWorkspaceSection,
  syncWorkspaceSectionSearch,
  getWorkspaceDeepLinkTargets,
  getWorkspaceBackDestination,
  getVisibleWorkspaceSections,
  hasBlingKitchenRecipeWorkspaceAccess,
  hasPaidWorkspaceSubscription,
  getWorkspaceToolSections,
  isWorkspaceToolSection,
  isComingSoonWorkspaceSection,
  resolveWorkspaceSectionForAccess,
  shouldShowWorkspaceLoadingSkeleton,
  shouldShowWorkspaceAccessNotice,
  filterRosterCustomers,
  readRosterFilter,
  readRosterSince,
  filterMessageCenterMessages,
  getSafeMessageActionUrl,
  getWalletBannerMessage,
  getWalletLoadOptions,
  getCustomerOutreachActions,
  getCustomerActions,
  getCustomerChannelStatuses,
  getCustomerDuplicateSummary,
  getVisibleContactValues,
  getCustomerRecoveryActions,
  getCustomerTimeline,
  parseCustomerImportFile,
  getEstimatedTextsRemaining,
  getCalendarEventDetailGroups,
  getShowCalendarMetrics,
  getSiteSettingsManualSaveStatusText,
  getSiteSettingsDraft,
  hasSiteSettingsUnsavedChanges,
  getWorkspaceSkinPreset,
  calculateBusinessCalculator,
  calculateSingleShowCalculator,
  buildTradeBoardFetchUrl,
  buildSiteRecipesFetchUrl,
  createTickerLinkFromSelection,
  makeTickerLinksPlainText,
  getRecipeDraft,
  getRecipeDraftSavePayload,
  getRecipeSaveStatusText,
  getJewelryLibrarySearchErrorMessage,
  getLatestYouTubeResourceHref,
  getLatestPublishedYouTubeResource,
  getYouTubeResourceThumbnail,
  type DashboardPlaceholderProps,
  type WorkspaceMessageSummary,
  formatHeaderRepName,
  formatHeaderRepShow,
  formatHeaderShowName,
  formatWalletAmount,
  needsFreshOptIn,
  sortRosterCustomers,
  searchRosterCustomers,
} from '@/app/nic-nac/components/DashboardPlaceholder'
import { TradeBoardWorkspaceCard } from '@/app/nic-nac/components/TradeBoardWorkspaceCard'
import { getHelpResources } from '@/lib/services/help-resources'

function getTradeBoardSectionLabels(html: string) {
  return Array.from(
    html.matchAll(
      /<h[12][^>]*>(Dance Floor|Swap requests|Follow-ups to finish|Add dancers|My Dance Floor|Swap history)</g,
    ),
    (match) => match[1].replace('&#x27;', "'"),
  )
}

const READY_STATE = {
  status: 'ready' as const,
  summary: {
    totalCustomers: 3,
    smsReachableCount: 1,
    emailReachableCount: 2,
    marketingConsentCount: 2,
    smsOptedOutCount: 1,
    emailOptedOutCount: 0,
    addedLast30DaysCount: 2,
  },
  customers: [
    {
      id: 'aud-1',
      name: 'Jamie Lane',
      phone: '+15555550101',
      email: 'jamie@example.com',
      birthday: '10-12',
      favoriteGemOrStone: 'Opal',
      favoriteMaterial: 'Silver',
      favoriteCut: 'Oval',
      favoriteCollection: 'Simply Stunning',
      smsConsent: true,
      emailConsent: true,
      marketingConsent: true,
      canReceiveSms: true,
      canReceiveEmail: true,
      consentDate: '2026-05-05T12:00:00Z',
      createdAt: '2026-05-05T12:00:00Z',
      smsOptedOutAt: null,
      emailOptedOutAt: null,
      stopKeywordReceivedAt: null,
    },
    {
      id: 'aud-2',
      name: 'Morgan Lee',
      phone: '+15555550102',
      email: null,
      birthday: '03-04',
      favoriteGemOrStone: 'Turquoise',
      favoriteMaterial: 'Gold',
      favoriteCut: 'Round',
      favoriteCollection: 'Glamour',
      smsConsent: true,
      emailConsent: false,
      marketingConsent: false,
      canReceiveSms: false,
      canReceiveEmail: false,
      consentDate: '2026-05-04T12:00:00Z',
      createdAt: '2026-05-04T12:00:00Z',
      smsOptedOutAt: '2026-05-05T14:00:00Z',
      emailOptedOutAt: null,
      stopKeywordReceivedAt: '2026-05-05T14:00:00Z',
    },
    {
      id: 'aud-3',
      name: 'Taylor Brooks',
      phone: null,
      email: 'taylor@example.com',
      smsConsent: false,
      emailConsent: true,
      marketingConsent: true,
      canReceiveSms: false,
      canReceiveEmail: true,
      consentDate: '2026-05-03T12:00:00Z',
      createdAt: '2026-05-03T12:00:00Z',
      smsOptedOutAt: null,
      emailOptedOutAt: null,
      stopKeywordReceivedAt: null,
    },
  ],
}

describe('workspace request error copy', () => {
  it('keeps jewelry library search failures plain-English for reps', () => {
    expect(getJewelryLibrarySearchErrorMessage(500)).toBe(
      'Unable to search the jewelry library right now. Try again in a minute, or ask Nic-Nac to help look up the piece.',
    )
    expect(getJewelryLibrarySearchErrorMessage(401)).not.toContain('401')
    expect(getJewelryLibrarySearchErrorMessage(500)).not.toContain(
      'jewelry library request failed',
    )
  })
})

describe('Team photo selection', () => {
  it('lets the reviewer reach the four-attempt limit and reset using unchanged sample images', () => {
    const original = '/sample-photo.jpg'
    let sample = createTeamPhotoPolishReviewState(original)
    for (let attempt = 0; attempt < 6; attempt += 1) sample = advanceTeamPhotoPolishReview(sample)
    expect(sample).toMatchObject({ attemptsUsed: 4, remainingAttempts: 0, supportRequired: true })
    expect(sample.jobs).toHaveLength(4)
    expect(sample.jobs.every((job) => job.imageUrl === original)).toBe(true)
    expect(createTeamPhotoPolishReviewState(original)).toMatchObject({ attemptsUsed: 0, remainingAttempts: 4, jobs: [] })
  })

  it('retries approved polished photos from the original while preferring a newly uploaded source', () => {
    const original = 'https://cdn.example.com/rep/profile/original.jpg'
    const approved = 'https://cdn.example.com/rep/profile/polished-job.jpg'
    const jobs = [
      { approvedImageUrl: 'https://cdn.example.com/rep/profile/polished-newer.jpg', originalUrl: 'https://cdn.example.com/rep/profile/newer-original.jpg' },
      { approvedImageUrl: approved, originalUrl: original },
    ]
    expect(resolveTeamPhotoPolishSource(approved, jobs)).toBe(original)
    expect(resolveTeamPhotoPolishSource('https://cdn.example.com/rep/profile/new-upload.jpg', jobs)).toBe('https://cdn.example.com/rep/profile/new-upload.jpg')
    expect(resolveTeamPhotoPolishSource(original)).toBe(original)
  })

  it('removes only the draft photo and its old crop while keeping card details', () => {
    const draft = { displayName: 'Dara', businessName: 'Highland Hearts', photoUrl: '/old.jpg', imageClassName: 'ss-frame:90,10,1.22,12', tiktok: 'https://www.tiktok.com/@dara' }
    const cleared = { ...draft, ...buildTeamPhotoRemovalPatch() }
    expect(cleared).toMatchObject({ displayName: 'Dara', businessName: 'Highland Hearts', photoUrl: '', tiktok: 'https://www.tiktok.com/@dara' })
    expect(cleared.imageClassName).not.toBe(draft.imageClassName)
    expect(Object.keys(buildTeamPhotoRemovalPatch()).sort()).toEqual(['imageClassName', 'photoUrl'])
  })

  it('restores the full original unless the server supplies saved framing', () => {
    expect(resolveTeamPhotoSelectionFraming('restore')).toEqual({ focusX: 50, focusY: 50, zoom: 0.7, rotation: 0 })
    expect(resolveTeamPhotoSelectionFraming('restore', { focusX: 64, focusY: 20 })).toMatchObject({ focusX: 64, focusY: 20 })
    expect(resolveTeamPhotoSelectionFraming('use').fit).not.toBe('contain')
  })
})

describe('Dance Floor add retry keys', () => {
  it('persists pending mutation keys across a page refresh and clears them only after success', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('window.localStorage.getItem(storageKey)')
    expect(source).toContain('window.localStorage.setItem(storageKey, mutationKey)')
    expect(source).toContain('getOrCreateTradeAddMutationKey(logicalMutation)')
    expect(source).toContain('clearTradeAddMutationKey(logicalMutation)')
    expect(source).toContain('window.localStorage.removeItem(')
    expect(source).toContain('payload?.result?.mutationReplayed')
    expect(source).toContain('No new copy was added. Tap Add again')
    expect(source).toContain('body: JSON.stringify({\n          designId,')

    const libraryAddSource = source.slice(
      source.indexOf('async function handleAddFromLibrary'),
      source.indexOf('async function patchMessageDelivery'),
    )
    expect(libraryAddSource.indexOf('await Promise.all([')).toBeLessThan(
      libraryAddSource.indexOf('clearTradeAddMutationKey(logicalMutation)'),
    )
  })
})

const DUPLICATE_CUSTOMERS = [
  {
    id: 'dup-1',
    name: 'Jamie Lane',
    phone: '+15555550101',
    email: 'jamie@example.com',
    smsConsent: true,
    emailConsent: true,
    marketingConsent: true,
    canReceiveSms: true,
    canReceiveEmail: true,
    consentDate: '2026-05-05T12:00:00Z',
    createdAt: '2026-05-05T12:00:00Z',
    smsOptedOutAt: null,
    emailOptedOutAt: null,
    stopKeywordReceivedAt: null,
  },
  {
    id: 'dup-2',
    name: 'Jamie Lane Alt',
    phone: '+1 (555) 555-0101',
    email: 'JAMIE@example.com',
    smsConsent: true,
    emailConsent: true,
    marketingConsent: true,
    canReceiveSms: true,
    canReceiveEmail: true,
    consentDate: '2026-05-04T12:00:00Z',
    createdAt: '2026-05-04T12:00:00Z',
    smsOptedOutAt: null,
    emailOptedOutAt: null,
    stopKeywordReceivedAt: null,
  },
]

const WALLET_READY_STATE = {
  status: 'ready' as const,
  summary: {
    balanceMils: 24991,
    balanceUsd: 24.991,
    estimatedTextsRemaining: 2776,
    messagesSentThisMonth: 7,
    messagesSpendThisMonthMils: 63,
    messagesSpendThisMonthUsd: 0.063,
    autoRechargeEnabled: true,
    autoRechargePending: false,
    autoRechargeThresholdMils: 5000,
    autoRechargeThresholdUsd: 5,
    autoRechargeAmountMils: 25000,
    autoRechargeAmountUsd: 25,
    minimumLoadAmountMils: 25000,
    minimumLoadAmountUsd: 25,
    lastLoadedAt: '2026-05-05T12:00:00Z',
    recentTransactions: [
      {
        id: 'tx-1',
        type: 'load' as const,
        amountMils: 25000,
        description: 'Wallet load',
        createdAt: '2026-05-05T12:00:00Z',
      },
      {
        id: 'tx-2',
        type: 'sms_charge' as const,
        amountMils: 9,
        description: 'SMS send',
        createdAt: '2026-05-05T14:00:00Z',
      },
    ],
  },
}

const CALENDAR_READY_STATE = {
  status: 'ready' as const,
  summary: {
    upcomingEvents: [
      {
        id: 'show-1',
        repId: 'rep-1',
        platform: 'Facebook Live',
        eventTime: '2026-05-15T19:00:00.000Z',
        timeZone: 'America/New_York',
        durationMinutes: 60,
        title: 'Thursday reveal',
        description: null,
        discountCodes: [],
        featuredCollections: null,
        isRecurring: true,
        recurrenceGroupId: 'group-1',
        recurrenceRule: 'FREQ=WEEKLY',
        status: 'scheduled' as const,
        createdAt: '2026-05-01T10:00:00.000Z',
        updatedAt: '2026-05-01T10:00:00.000Z',
      },
      {
        id: 'show-2',
        repId: 'rep-1',
        platform: 'TikTok Live',
        eventTime: '2026-05-18T20:30:00.000Z',
        timeZone: 'America/New_York',
        durationMinutes: 90,
        title: '',
        description: 'Sunday party',
        discountCodes: [],
        featuredCollections: null,
        isRecurring: false,
        recurrenceGroupId: null,
        recurrenceRule: null,
        status: 'scheduled' as const,
        createdAt: '2026-05-02T10:00:00.000Z',
        updatedAt: '2026-05-02T10:00:00.000Z',
      },
    ],
    recentEvents: [
      {
        id: 'show-3',
        repId: 'rep-1',
        platform: 'Facebook Live',
        eventTime: '2026-05-05T19:00:00.000Z',
        timeZone: 'America/New_York',
        durationMinutes: 60,
        title: 'Launch party',
        description: null,
        discountCodes: [],
        featuredCollections: null,
        isRecurring: false,
        recurrenceGroupId: null,
        recurrenceRule: null,
        status: 'completed' as const,
        createdAt: '2026-05-01T10:00:00.000Z',
        updatedAt: '2026-05-05T21:00:00.000Z',
      },
    ],
  },
}

const SITE_SETTINGS_READY_STATE = {
  status: 'ready' as const,
  settings: {
    displayName: 'Louis',
    businessName: 'Sparkle by Sasha',
    email: 'hello@sparklebysasha.com',
    phone: '+19045551234',
    bannerText: 'Going live tonight',
    bannerVisible: true,
    tickerText: 'Fresh reveals every Tuesday',
    tickerVisible: false,
    tagline: 'Live sparkle, zero stress.',
    heroImageUrl: 'https://cdn.example.com/hero.jpg',
    heroAnimationType: 'soft_glow' as const,
    teamName: 'Moonstone Squad',
    showJoinPage: true,
    customerSiteTemplate: 'amethyst' as const,
    appearancePreset: 'amethyst' as const,
    socialHandles: {
      instagram: '@sparklebysasha',
      facebook: 'sparklebysasha',
    },
  },
}

const RECIPES_READY_STATE = {
  status: 'ready' as const,
  recipes: [
    {
      id: 'recipe-1',
      repId: 'rep-1',
      title: 'Bling Kitchen Chicken Dip',
      slug: 'bling-kitchen-chicken-dip',
      description: 'Creamy party dip for live night.',
      category: 'Appetizer',
      prepTime: '30 min',
      servings: 8,
      imageUrl: 'https://cdn.example.com/chicken-dip.jpg',
      imageAlt: 'Chicken dip in a baking dish',
      imagePosition: 'center',
      modalImageUrl: 'https://cdn.example.com/chicken-dip-large.jpg',
      modalImagePosition: 'center',
      tiktokUrl: 'https://www.tiktok.com/@blingkitchen/video/123',
      ingredients: ['Chicken', 'Cream cheese', 'Ranch'],
      steps: ['Mix everything', 'Bake until bubbly'],
      note: 'Serve warm.',
      sortOrder: 0,
      isVisible: true,
      sourceRecipeId: 'source-1',
      recipeSourceImageUrls: ['https://cdn.example.com/chicken-card.jpg'],
      createdAt: '2026-06-19T12:00:00.000Z',
      updatedAt: '2026-06-19T12:00:00.000Z',
    },
    {
      id: 'recipe-2',
      repId: 'rep-1',
      title: 'Hidden Draft Dessert',
      slug: 'hidden-draft-dessert',
      description: 'Draft recipe copy.',
      category: 'Dessert',
      prepTime: '15 min',
      servings: null,
      imageUrl: '',
      imageAlt: '',
      imagePosition: 'center',
      modalImageUrl: '',
      modalImagePosition: 'center',
      tiktokUrl: '',
      ingredients: ['Chocolate'],
      steps: ['Chill'],
      note: '',
      sortOrder: 1,
      isVisible: false,
      sourceRecipeId: 'source-2',
      recipeSourceImageUrls: [],
      createdAt: '2026-06-19T12:00:00.000Z',
      updatedAt: '2026-06-19T12:00:00.000Z',
    },
  ],
}

const ACCOUNT_BILLING_READY_STATE = {
  status: 'ready' as const,
  summary: {
    stripeConfigured: true,
    checkoutMode: 'standard' as const,
    subscription: {
      status: 'active' as const,
      planType: 'monthly' as const,
      currentPeriodEnd: '2026-06-01T00:00:00Z',
      cancelAtPeriodEnd: true,
      cancelledAt: null,
      livemode: false,
    },
    paymentMethod: {
      brand: 'visa',
      last4: '4242',
      expMonth: 12,
      expYear: 2028,
    },
    invoices: [
      {
        id: 'in_1',
        createdAt: '2026-05-01T12:00:00Z',
        amountPaidCents: 9900,
        currency: 'usd',
        status: 'paid',
        hostedInvoiceUrl: 'https://stripe.test/in_1',
        invoicePdfUrl: 'https://stripe.test/in_1.pdf',
      },
    ],
    referral: {
      code: 'SS-K7M4Q9',
      link: 'https://sparkle-suite.example/start?ref=SS-K7M4Q9',
      pendingCount: 2,
      earnedCount: 1,
      creditedCount: 3,
    },
    grandfatheredCheckout: null,
    canStartSubscription: false,
    canManageBilling: true,
  },
}

const TRADE_BOARD_READY_STATE = {
  status: 'ready' as const,
  board: {
    summary: {
      totalPieces: 2,
      totalMsrp: 78,
      typeBreakdown: { RG: 1, NK: 0, ER: 0, ST: 1, BR: 0 },
      pendingRequestCount: 0,
    },
    listings: [
      {
        id: 'listing-1',
        rep_id: 'rep-1',
        status: 'available' as const,
        rep_notes: null,
        trade_preferences: null,
        listing_photo_url: 'https://cdn.example.com/sapphire-halo.jpg',
        uses_canonical_photo: false,
        listed_at: '2026-05-05T12:00:00Z',
        removal_reason: null,
        deleted_at: null,
        created_at: '2026-05-05T12:00:00Z',
        updated_at: '2026-05-05T12:00:00Z',
        design: {
          id: 'design-1',
          item_number: 'RG100',
          design_name: 'Sapphire Halo',
          material: 'Sterling',
          main_stone: 'Sapphire',
          bp_msrp: 39,
          canonical_photo_url: null,
          type_prefix: 'RG' as const,
          collection: { id: 'collection-1', name: 'Birthday' },
        },
      },
      {
        id: 'listing-2',
        rep_id: 'rep-1',
        status: 'available' as const,
        rep_notes: null,
        trade_preferences: null,
        listing_photo_url: null,
        uses_canonical_photo: true,
        listed_at: '2026-05-06T12:00:00Z',
        removal_reason: null,
        deleted_at: null,
        created_at: '2026-05-06T12:00:00Z',
        updated_at: '2026-05-06T12:00:00Z',
        design: {
          id: 'design-2',
          item_number: 'ST200',
          design_name: 'Rose Quartz Stack',
          material: 'Rose gold',
          main_stone: 'Quartz',
          bp_msrp: 39,
          canonical_photo_url: null,
          type_prefix: 'ST' as const,
          collection: { id: 'collection-2', name: 'OG' },
        },
      },
    ],
  },
}

describe('DashboardPlaceholder', () => {
  it('uses a saved custom domain for the Workspace header while keeping preview same-origin', () => {
    expect(
      buildWorkspacePublicSiteLocation({
        customDomain: 'https://www.BrisGlowtique.com/',
        publicSiteSlug: 'brisglowtique',
        repId: 'rep-bri',
      }),
    ).toEqual({
      href: 'https://www.brisglowtique.com',
      previewHref: '/brisglowtique',
      url: 'https://www.brisglowtique.com',
      display: 'brisglowtique.com',
    })
  })

  it('keeps the Sparkle Suite slug as the Workspace header fallback', () => {
    expect(
      buildWorkspacePublicSiteLocation({
        customDomain: null,
        publicSiteSlug: 'brisglowtique',
        repId: 'rep-bri',
      }),
    ).toEqual({
      href: '/brisglowtique',
      previewHref: '/brisglowtique',
      url: 'https://www.yoursparklesuite.com/brisglowtique',
      display: 'yoursparklesuite.com/brisglowtique',
    })
  })

  it('replaces the redundant membership chip with a bug report action', () => {
    const html = renderToStaticMarkup(
      createElement(WorkspaceAppHeader, {
        repName: 'Sasha',
        showName: 'Sparkle by Sasha',
        publicSiteUrl: null,
        unreadMessageCount: 0,
        onOpenPublicSite: () => {},
        onOpenMessages: () => {},
        onReportBug: () => {},
        onGoHome: () => {},
      }),
    )

    expect(html).toContain('Report a bug')
    expect(html).not.toContain('Team I belong to')
    expect(html).not.toContain('Team I manage')
    expect(
      readFileSync(
        resolve(process.cwd(), 'app/nic-nac/components/SiteSettingsBody.tsx'),
        'utf8',
      ),
    ).toContain('<span className={styles.searchLabel}>Team I belong to (shown in small print)</span>')
  })

  it('disables copying a missing lineup code and routes bug reports to the selected support form', () => {
    const html = renderToStaticMarkup(
      createElement(WorkspaceAppHeader, {
        repName: 'Sasha',
        showName: 'Sparkle by Sasha',
        publicSiteUrl: null,
        liveQueueSyncCode: null,
        unreadMessageCount: 0,
        onOpenPublicSite: () => {},
        onOpenMessages: () => {},
        onReportBug: () => {},
        onGoHome: () => {},
      }),
    )
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(html).toContain('Live Lineup code')
    expect(html).toContain('Not set')
    expect(html).toMatch(/disabled="" aria-label="Copy Live Lineup code"/)
    expect(source).toContain("supportType: 'bug'")
    expect(source).toContain("source: 'workspace-header'")
    expect(source).toContain("window.dispatchEvent(new CustomEvent('workspace:message-center-navigate'))")
  })

  it('keeps help resources out of old first-run checklist framing', () => {
    const helpText = getHelpResources()
      .flatMap((resource) => [
        resource.title,
        resource.summary,
        resource.body,
        ...resource.quickActions,
      ])
      .join(' ')

    expect(helpText).not.toContain('after checkout')
    expect(helpText).not.toContain('setup checklist')
    expect(helpText).not.toContain('Start setup checklist')
  })

  it('renders the Sparkle Suite Nic-Nac workspace shell', () => {
    const html = renderToStaticMarkup(createElement(DashboardPlaceholder))
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(html).toContain('Hi there, how can I help you today?')
    expect(html).not.toContain('Ask Nic-Nac anything...')
    expect(html).not.toContain('aria-label="Notifications"')
    expect(html).toContain('Sparkle Suite')
    expect(html).toContain('Workspace')
    expect(html).toContain('Rep info loading')
    expect(html).toContain('Live show name loading')
    expect(html).not.toContain('>Rep<')
    expect(html).not.toContain('>Show<')
    expect(html).not.toContain('Secret Rep ID Number')
    expect(source).toContain('function WorkspaceAppHeader')
    expect(html).not.toContain('Saved here for future extension setup.')
    expect(html).not.toContain('Checking workspace access')
    expect(html).toContain('Add a dancer')
    expect(html).not.toContain('Check my board')
    expect(html).toContain('Add a show')
    expect(source).not.toContain('styles.railLaunchAction')
    expect(source).not.toContain('styles.heroQuickActions')
    expect(html).not.toContain('Swap Info')
    expect(html).toContain('aria-label="Live Lineup at a glance"')
    expect(html).not.toContain('Swap requests')
    expect(html).not.toContain('Dancers on the Floor')
    expect(html).not.toContain('New dancers today')
    expect(html).not.toContain('Swap follow-up')
    expect(html).not.toContain('Fulfillment swaps')
    expect(html).not.toContain('Open Dance Floor')
    expect(html).not.toContain('Active Board')
    expect(html).not.toContain('View board')
    expect(html.match(/Upcoming Show/g)).toHaveLength(1)
    expect(html).toContain('No upcoming shows')
    expect(html).toContain('Add a show')
    expect(html).toContain('Public Site')
    expect(html).toContain('Site setup in progress')
    expect(html).not.toContain('Sparkle with us.')
    expect(html).toContain('>Help &amp; Resources<')
    expect(html).toContain('Visit resources')
    expect(html).toContain('Get the meeting link')
    expect(html).not.toContain('Need help?')
    expect(html).toContain('Coffee with Louis')
    expect(html).toContain('Next session ·')
    expect(html).not.toContain('Join Google Meet')
    expect(html).not.toContain('meet.google.com')
    expect(html).toContain('More help on YouTube')
    expect(html.match(/More help on YouTube/g)).toHaveLength(1)
    expect(html).toContain('Get tips, demos, and step-by-step how-tos.')
    expect(html).toContain('Visit YouTube channel')
    expect(html).toContain('https://www.youtube.com/@SparkleSuite')
    expect(html).toContain('target="_blank"')
    expect(source).not.toContain('title="More help on YouTube"')
    const defaultHelpAt = html.indexOf('Help &amp; Resources')
    const defaultYoutubeAt = html.indexOf('More help on YouTube')
    expect(defaultHelpAt).toBeLessThan(defaultYoutubeAt)
    expect(html.slice(defaultHelpAt, defaultYoutubeAt)).not.toContain('conceptPanel')
    expect(html).not.toContain('Trade history')
    expect(html).toContain('Nic-Nac')
    expect(html).toContain('Dance Floor')
    expect(html).not.toContain('Jewelry Library')
    expect(html).toContain('Calendar')
    expect(html).toContain('Tools')
    expect(source).toContain("label: 'Live Lineup'")
    expect(source).not.toContain("label: 'Live Queue'")
    expect(html).not.toContain('Setup Checklist')
    expect(html).not.toContain('Confirm business/profile basics')
    expect(html).not.toContain('Understand the Chrome extension and Live Queue')
  })

  it('renders Live Lineup first and alone in the home left column without Add a dancer or Swap Info cards', () => {
    const html = renderToStaticMarkup(createElement(DashboardPlaceholder))
    const leftRail = html.match(/<aside\b[^>]*aria-label="Live Lineup at a glance"[^>]*>([\s\S]*?)<\/aside>/)?.[1]
    expect(leftRail).toBeDefined()
    expect(leftRail).toMatch(/^<div\b[^>]*railLiveLineup/)
    expect(leftRail).toContain('Live Lineup')
    expect(leftRail).not.toContain('Add a dancer')
    expect(leftRail).not.toContain('Swap Info')
    expect(leftRail).not.toContain('Swap requests')
    expect(leftRail).not.toContain('Dancers on the Floor')
    expect(leftRail).not.toContain('New dancers today')
    expect(leftRail).not.toContain('Open Dance Floor')
    // The separate phone shortcut belongs to the unchanged center section.
    expect(html).toContain('Add a dancer')
    expect(html).toContain('aria-label="Workspace glance"')
    expect(html).toContain('Nic-Nac')
    expect(html).toContain('Dance Floor')
    expect(html).toContain('Calendar')
    expect(html).toContain('Tools')
  })

  it('uses only the first name in the Nic-Nac Workspace welcome', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        initialSiteSettings: {
          ...SITE_SETTINGS_READY_STATE.settings,
          displayName: 'Brianna Williams',
        },
      }),
    )

    expect(html).toContain('Hi Brianna, how can I help you today?')
    expect(html).not.toContain('Hi Brianna Williams, how can I help you today?')
  })

  it('keeps the SMS wallet out of Account until customer messaging launches', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        initialSectionOverride: 'account',
      }),
    )

    expect(html).toContain('Billing')
    expect(html).not.toContain('SMS Wallet')
    expect(html).not.toContain('Monitor text balance, reloads, and auto-recharge')
  })

  it('treats a rep-targeted customer site as live even without a vanity slug', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        repIdOverride: 'rep-1',
      }),
    )

    expect(html).toContain('Your site is live')
    expect(html).toContain('Open site')
    expect(html).not.toContain('Site setup in progress')
    expect(html).toContain('/amethyst/Homepage.html?c=rep-1')
  })

  it('formats the next upcoming show for the workspace glance card', () => {
    expect(
      buildHomeNextShowSummary([
        {
          id: 'show-1',
          repId: 'rep-1',
          platform: 'TikTok Live',
          eventTime: '2026-07-14T23:00:00.000Z',
          timeZone: 'America/New_York',
          durationMinutes: 180,
          title: 'Tuesday Night Sparkle Party',
          description: null,
          discountCodes: [],
          featuredCollections: null,
          isRecurring: false,
          recurrenceGroupId: null,
          recurrenceRule: null,
          status: 'scheduled',
          createdAt: '2026-07-01T12:00:00.000Z',
          updatedAt: '2026-07-01T12:00:00.000Z',
        },
      ]),
    ).toEqual({
      title: 'Tuesday Night Sparkle Party',
      weekday: 'Tuesday',
      date: 'Jul 14, 2026',
      time: '7:00 PM',
      timeZone: 'EDT',
    })
  })

  it('does not render fake workspace preview thumbnails', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const html = renderToStaticMarkup(
      createElement(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        initialSiteSettings: SITE_SETTINGS_READY_STATE.settings,
      }),
    )

    expect(source).not.toContain('/nic-nac/concept-trade-card.png')
    expect(source).not.toContain('/nic-nac/concept-board-gold.png')
    expect(source).not.toContain('/nic-nac/concept-board-silver.png')
    expect(source).not.toContain('/nic-nac/concept-public-site.png')
    expect(source).not.toContain('boardPreviewImageUrl')
    expect(source).not.toContain('publicSitePreviewImageUrl')
    expect(html).not.toContain('https://cdn.example.com/hero.jpg')
    expect(html).not.toContain('/nic-nac/concept-')
    expect(html).toContain('Hi Louis, how can I help you today?')
  })

  it('renders Finder-matching jewelry library search controls and board actions', () => {
    const html = renderToStaticMarkup(
      createElement(JewelryLibraryCard, {
        state: {
          status: 'ready',
          results: [
            {
              designId: 'design-1',
              itemNumber: 'RG100',
              designName: 'Aurora Diamond Ring',
              material: 'Rose gold',
              mainStone: 'Pink opal',
              bpMsrp: 19.95,
              canonicalPhotoUrl: 'https://cdn.example.com/aurora.jpg',
              typePrefix: 'RG',
              collectionName: 'Birthday',
              collectionYear: 2026,
              searchTags: ['diamond', 'garden'],
              isOnMyBoard: false,
              activeListingsCount: 2,
            },
            {
              designId: 'design-2',
              itemNumber: 'NK200',
              designName: 'Moonlit Necklace',
              material: 'Silver',
              mainStone: 'Moonstone',
              bpMsrp: 24.95,
              canonicalPhotoUrl: null,
              typePrefix: 'NK',
              collectionName: 'Celestial',
              collectionYear: 2025,
              searchTags: [],
              isOnMyBoard: true,
              activeListingsCount: 1,
            },
          ],
          facets: {
            collections: [{ value: 'Birthday', count: 1 }],
            materials: [{ value: 'Rose gold', count: 1 }],
            stones: [{ value: 'Pink opal', count: 1 }],
            types: [{ value: 'ring', count: 1 }],
            labels: [{ value: 'diamond', count: 1 }],
            years: [{ value: '2026', count: 1 }],
          },
        },
        searchQuery: 'aurora',
        filters: {
          q: 'aurora',
          type: 'ring',
          collection: '',
          material: '',
          stone: '',
          label: '',
          year: '',
          limit: 24,
        },
        onSearchQueryChange: () => {},
        onSearch: () => {},
        onFilterChange: () => {},
        onClear: () => {},
        onAddToBoard: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
      }),
    )

    expect(html).toContain('Master Jewelry Library')
    expect(html).toContain('Search the Jewelry Library')
    expect(html).toContain('Try a stone, collection, item number, or piece name')
    expect(html).toContain('Not sure what it is called? Ask Nic-Nac from here.')
    expect(html).toContain('Ask Nic-Nac')
    expect(html).toContain('Clear')
    expect(html).toContain('Selected filters')
    expect(html).toContain('Search: aurora')
    expect(html).toContain('Type: ring')
    expect(html).toContain('Filters')
    expect(html).toContain('2 active')
    expect(html).toContain('Collections')
    expect(html).toContain('Materials')
    expect(html).toContain('Stone / gem')
    expect(html).toContain('Label')
    expect(html).toContain('Year')
    expect(html).toContain('Aurora Diamond Ring')
    expect(html).toContain('2 available')
    expect(html).toContain('Add dancer')
    expect(html).toContain('Already listed')
  })

  it('renders Help & Resources as a workflow playbook with a secondary feature index', () => {
    const html = renderToStaticMarkup(
      createElement(HelpResourcesCard, {
        state: { status: 'ready', resources: getHelpResources() },
        hasPaidWorkspace: true,
      }),
    )

    expect(html).toContain('Pick what you are trying to do')
    expect(html).toContain('Workflow Playbook')
    expect(html).toContain('Start here: Learn your Sparkle Suite workspace')
    expect(html).toContain('Add a dancer to your Dance Floor')
    expect(html).toContain('Goal')
    expect(html).toContain('Use this when')
    expect(html).toContain('Before you start')
    expect(html).toContain('Good result')
    expect(html).toContain('Ask Nic-Nac')
    expect(html).toContain('Still stuck')
    expect(html).toContain('Feature Index')
    expect(html).toContain('Support Path')
    expect(html).not.toContain('Choose your look')
    expect(html).not.toContain('Customer Site Looks')
    expect(html).not.toContain('Full skin gallery')
    expect(html).not.toContain('Classic Sparkle')
    expect(html).not.toContain('meet.google.com/rzy-rqsd-qvo')
  })

  it('shows the next Coffee with Louis session on Help & Resources', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T00:59:00.000Z'))

    try {
      const html = renderToStaticMarkup(
        createElement(HelpResourcesCard, {
          state: { status: 'ready', resources: getHelpResources() },
          hasPaidWorkspace: true,
          initialTab: 'learn',
          learningContent: createElement('div', null, 'Video tiles'),
        }),
      )

      expect(html).toContain('Coffee with Louis')
      expect(html).toContain('Thursday, Nov 12, 2026 · 8 PM ET')
      expect(html).toContain('Every 14 days · Thursdays, 8–9 PM ET.')
      expect(html).toContain('href="https://meet.google.com/ydu-jgut-drf"')
      expect(html).toContain('>https://meet.google.com/ydu-jgut-drf<')
      expect(html).not.toContain('meet.google.com/rzy-rqsd-qvo')
      expect(html).toContain('Join Google Meet')
      expect(html).toContain('target="_blank"')
      expect(html).toContain('Video tiles')
      expect(html.indexOf('Coffee with Louis')).toBeLessThan(html.indexOf('Video tiles'))
    } finally {
      vi.useRealTimers()
      vi.unstubAllEnvs()
    }
  })

  it('shows the Coffee with Louis reminder on the overview', () => {
    vi.useFakeTimers()

    try {
      vi.setSystemTime(new Date('2026-11-13T00:59:00.000Z'))
      const beforeSession = renderToStaticMarkup(createElement(DashboardPlaceholder))

      expect(beforeSession).toContain('Coffee with Louis')
      expect(beforeSession).toContain('Next session · Thursday, Nov 12 · 8–9 PM ET')
      expect(beforeSession).toContain('>Help &amp; Resources<')
      expect(beforeSession).toContain('>Get the meeting link<')
      expect(beforeSession).not.toContain('Need help?')
      expect(beforeSession).toContain('Visit resources')
      expect(beforeSession).toContain('Guides, playbooks, and quick answers')
      const helpAt = beforeSession.indexOf('Help &amp; Resources')
      const coffeeAt = beforeSession.indexOf('Coffee with Louis')
      const youtubeAt = beforeSession.indexOf('More help on YouTube')
      expect(helpAt).toBeLessThan(coffeeAt)
      expect(coffeeAt).toBeLessThan(youtubeAt)
      expect(beforeSession.slice(helpAt, youtubeAt)).not.toContain('conceptPanel')
      expect(beforeSession.match(/More help on YouTube/g)).toHaveLength(1)
      expect(beforeSession).toContain('Get tips, demos, and step-by-step how-tos.')
      expect(beforeSession).toContain('Visit YouTube channel')
      expect(beforeSession).toContain('href="https://www.youtube.com/@SparkleSuite"')
      expect(beforeSession).toContain('target="_blank"')
      expect(beforeSession).not.toContain('Join Google Meet')
      expect(beforeSession).not.toContain('meet.google.com')
      expect(beforeSession).not.toContain('Every 14 days')

      vi.setSystemTime(new Date('2026-11-13T01:00:00.000Z'))
      const duringSession = renderToStaticMarkup(createElement(DashboardPlaceholder))

      expect(duringSession).toContain('Next session · Thursday, Nov 26 · 8–9 PM ET')
      expect(duringSession).not.toContain('Next session · Thursday, Nov 12 · 8–9 PM ET')
    } finally {
      vi.useRealTimers()
      vi.unstubAllEnvs()
    }
  })

  it('places learning resources and help behind one accessible tab switcher', () => {
    const html = renderToStaticMarkup(
      createElement(HelpResourcesCard, {
        state: { status: 'ready', resources: getHelpResources() },
        hasPaidWorkspace: true,
        initialTab: 'learn',
        learningContent: createElement('div', null, 'Video tiles'),
      }),
    )

    expect(html).toContain('>Resources<')
    expect(html).toContain('Watch a quick how-to')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('>Learn<')
    expect(html).toContain('>Help<')
    expect(html).toContain('Video tiles')
    expect(html).not.toContain('Workflow Playbook')
  })

  it('keeps Help & Resources scannable with collapsed section disclosures', () => {
    const html = renderToStaticMarkup(
      createElement(HelpResourcesCard, {
        state: { status: 'ready', resources: getHelpResources() },
        hasPaidWorkspace: true,
      }),
    )

    expect(html).toContain('<details class="')
    expect(html).toContain('Setup')
    expect(html).toContain('Live Shows')
    expect(html).toContain('Feature Index')
    expect(html).toContain('Support Path')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('Open section')
    expect(html).not.toContain('<section class="')
  })

  it('deep-links workspace sections without self-serve-started first-run routing', () => {
    expect(getInitialWorkspaceSection('?section=account')).toBe('account')
    expect(getInitialWorkspaceSection('?section=trade-board')).toBe('trade-board')
    expect(getInitialWorkspaceSection('?section=jewelry-library')).toBe('jewelry-library')
    expect(getInitialWorkspaceSection('?section=live-queue')).toBe('live-queue')
    expect(getInitialWorkspaceSection('?section=recipes')).toBe('recipes')
    expect(getInitialWorkspaceSection('?section=business-tools')).toBe('more')
    expect(getInitialWorkspaceSection('?section=business-calculator')).toBe(
      'business-calculator',
    )
    expect(getInitialWorkspaceSection('?section=wispr-flow')).toBe('wispr-flow')
    expect(getInitialWorkspaceSection('?section=team-management')).toBe('team-management')
    expect(getInitialWorkspaceSection('?section=collection-intake')).toBe(
      'collection-intake',
    )
    expect(getInitialWorkspaceSection('?section=customer-list')).toBe('customer-list')
    expect(getInitialWorkspaceSection('?section=messages')).toBe('messages')
    expect(getInitialWorkspaceSection('?section=resources')).toBe('resources')
    expect(getInitialWorkspaceSection('?section=unknown')).toBe('home')
    expect(getInitialWorkspaceSection('?onboarding=self-serve-started')).toBe(
      'home',
    )
    expect(getInitialWorkspaceSection('')).toBe('home')
    expect(getInitialWorkspaceSection('?conversationId=nic-nac-thread')).toBe('home')
  })

  it('keeps a bare Workspace refresh on Nic-Nac and preserves explicit sections', () => {
    expect(syncWorkspaceSectionSearch('', 'home')).toBe('')
    expect(
      syncWorkspaceSectionSearch('?conversationId=nic-nac-thread', 'home'),
    ).toBe('conversationId=nic-nac-thread')
    expect(
      syncWorkspaceSectionSearch(
        '?section=messages&view=support&compose=support&type=bug&source=workspace-header&conversationId=message-thread',
        'home',
        { clearMessageConversation: true },
      ),
    ).toBe('')
    expect(
      syncWorkspaceSectionSearch(
        '?section=messages&view=team&conversationId=message-thread',
        'messages',
      ),
    ).toBe('section=messages&view=team&conversationId=message-thread')
    expect(
      syncWorkspaceSectionSearch('?section=site-settings', 'site-settings'),
    ).toBe('section=site-settings')
    expect(
      syncWorkspaceSectionSearch(
        '?section=messages&view=support&conversationId=message-thread&review=token',
        'site-settings',
        { clearMessageConversation: true },
      ),
    ).toBe('section=site-settings&review=token')
  })

  it('keeps the primary dashboard section list streamlined for unlocked workspace reps', () => {
    expect(hasPaidWorkspaceSubscription(null)).toBe(false)
    expect(
      hasPaidWorkspaceSubscription({
        ...ACCOUNT_BILLING_READY_STATE.summary,
        subscription: null,
      }),
    ).toBe(false)
    expect(
      hasPaidWorkspaceSubscription({
        ...ACCOUNT_BILLING_READY_STATE.summary,
        subscription: {
          ...ACCOUNT_BILLING_READY_STATE.summary.subscription!,
          status: 'active',
        },
      }),
    ).toBe(true)
    expect(getVisibleWorkspaceSections(false, false).map((section) => section.key)).toEqual([
      'home',
      'trade-board',
      'show-calendar',
      'more',
    ])
    expect(getVisibleWorkspaceSections(false, true).map((section) => section.key)).not.toContain('recipes')
    expect(resolveWorkspaceSectionForAccess('trade-board', false)).toBe('trade-board')
    expect(resolveWorkspaceSectionForAccess('help-resources', false)).toBe('help-resources')
    expect(isComingSoonWorkspaceSection('business-calculator')).toBe(true)
    expect(isComingSoonWorkspaceSection('team-management')).toBe(false)
    expect(isComingSoonWorkspaceSection('collection-intake')).toBe(true)
    expect(isWorkspaceToolSection('collection-intake')).toBe(false)
    expect(getWorkspaceToolSections().map((section) => section.key)).not.toContain('collection-intake')
    expect(isComingSoonWorkspaceSection('customer-list')).toBe(false)
    expect(isComingSoonWorkspaceSection('messages')).toBe(false)
    expect(isComingSoonWorkspaceSection('resources')).toBe(false)
    expect(isComingSoonWorkspaceSection('jewelry-library')).toBe(false)
    expect(isComingSoonWorkspaceSection('recipes')).toBe(false)
    expect(resolveWorkspaceSectionForAccess('recipes', true, false)).toBe(
      'more',
    )
    expect(resolveWorkspaceSectionForAccess('recipes', true, true)).toBe(
      'recipes',
    )
    expect(resolveWorkspaceSectionForAccess('business-tools', true)).toBe('more')
    expect(resolveWorkspaceSectionForAccess('business-calculator', true)).toBe(
      'business-calculator',
    )
    expect(resolveWorkspaceSectionForAccess('team-management', true)).toBe(
      'team-management',
    )
    expect(resolveWorkspaceSectionForAccess('collection-intake', true)).toBe(
      'collection-intake',
    )
    expect(resolveWorkspaceSectionForAccess('customer-list', true)).toBe('customer-list')
    expect(resolveWorkspaceSectionForAccess('resources', true)).toBe('resources')
  })

  it('only shows Recipes for Heather BlingKitchen workspaces', () => {
    expect(
      hasBlingKitchenRecipeWorkspaceAccess({
        repId: 'rep-1',
        publicSiteSlug: 'sparklebysasha',
      }),
    ).toBe(false)
    expect(
      hasBlingKitchenRecipeWorkspaceAccess({
        repId: '9a971c05-3631-443e-bcb8-4e9a26e15885',
        publicSiteSlug: null,
      }),
    ).toBe(true)
    expect(
      hasBlingKitchenRecipeWorkspaceAccess({
        repId: 'rep-1',
        publicSiteSlug: 'blingkitchen',
      }),
    ).toBe(true)

    const genericHtml = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        repIdOverride: 'rep-1',
        publicSiteSlugOverride: 'sparklebysasha',
        initialSectionOverride: 'more',
      }),
    )
    const blingKitchenHtml = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        repIdOverride: '9a971c05-3631-443e-bcb8-4e9a26e15885',
        publicSiteSlugOverride: 'blingkitchen',
        initialSectionOverride: 'more',
      }),
    )

    expect(genericHtml).not.toContain('>Recipes<')
    expect(blingKitchenHtml).toContain('>Recipes<')
  })

  it('shows account access guidance instead of a blank panel for locked workspace sections', () => {
    expect(shouldShowWorkspaceAccessNotice('trade-board', false)).toBe(true)
    expect(shouldShowWorkspaceAccessNotice('trade-board', false, true)).toBe(false)
    expect(shouldShowWorkspaceAccessNotice('show-calendar', false)).toBe(true)
    expect(shouldShowWorkspaceAccessNotice('recipes', false)).toBe(true)
    expect(shouldShowWorkspaceAccessNotice('help-resources', false)).toBe(false)
    expect(shouldShowWorkspaceAccessNotice('messages', false)).toBe(false)
    expect(shouldShowWorkspaceAccessNotice('account', false)).toBe(false)
    expect(shouldShowWorkspaceAccessNotice('trade-board', true)).toBe(false)
    expect(shouldShowWorkspaceLoadingSkeleton('trade-board', true)).toBe(true)
    expect(shouldShowWorkspaceLoadingSkeleton('account', true)).toBe(false)
    expect(shouldShowWorkspaceLoadingSkeleton('help-resources', true)).toBe(false)
    expect(shouldShowWorkspaceLoadingSkeleton('messages', true)).toBe(false)
    expect(shouldShowWorkspaceLoadingSkeleton('trade-board', false)).toBe(false)

    const html = renderToStaticMarkup(
      createElement(WorkspaceAccessNotice, {
        sectionLabel: 'Dance Floor',
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            paymentMethod: null,
            invoices: [],
            canStartSubscription: true,
            canManageBilling: true,
          },
        },
        agreementAccepted: false,
      }),
    )

    expect(html).toContain('Dance Floor needs account setup')
    expect(html).toContain('Your account page has the current checkout or billing step.')
    expect(html).toContain('Open account')
    expect(html).toContain('Stripe Billing and Payments')
  })

  it('starts workspace section data loading without waiting on billing access data', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const loadEffectStart = source.indexOf('void loadPaidWorkspaceData(controller.signal)')
    const loadEffectSource = source.slice(
      source.lastIndexOf('useEffect(() => {', loadEffectStart),
      source.indexOf('}, [operatorSupportMode, reviewWorkspaceMode])', loadEffectStart),
    )

    expect(loadEffectStart).toBeGreaterThan(-1)
    expect(loadEffectSource).not.toContain("accountBillingState.status !== 'ready'")
    expect(loadEffectSource).not.toContain('hasPaidWorkspaceSubscription(accountBillingState.summary)')
  })

  it('lazy-loads Pantry recipes only when the Recipes workspace opens', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const paidLoaderStart = source.indexOf('async function loadPaidWorkspaceData')
    const paidLoaderSource = source.slice(
      paidLoaderStart,
      source.indexOf('  useEffect(() => {', paidLoaderStart),
    )

    expect(buildSiteRecipesFetchUrl()).toBe('/api/nic-nac/site-recipes')
    expect(source).toContain("activeSection !== 'recipes'")
    expect(source).toContain('void loadSiteRecipes(controller.signal)')
    expect(paidLoaderSource).not.toContain('loadSiteRecipes')
  })

  it('keeps the Pantry recipe fetch alive after switching from idle to loading', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const recipesEffectStart = source.indexOf("if (activeSection !== 'recipes') return")
    const recipesEffectSource = source.slice(
      source.lastIndexOf('useEffect(() => {', recipesEffectStart),
      source.indexOf('\n  useEffect(() => {', recipesEffectStart + 1),
    )

    expect(recipesEffectSource).toContain("if (activeSection !== 'recipes') return")
    expect(recipesEffectSource).toContain("recipesState.status !== 'idle'")
    expect(recipesEffectSource).toContain('void loadSiteRecipes(controller.signal)')
    expect(recipesEffectSource).toContain('return () => controller.abort()')
    expect(recipesEffectSource).toContain('}, [activeSection])')
    expect(recipesEffectSource).not.toContain('}, [activeSection, recipesState.status])')
  })

  it('renders Team Management as coming soon without SMS invite tooling', () => {
    const html = renderToStaticMarkup(
      createElement(TeamManagementCard, {
        state: {
          status: 'locked',
          access: { enabled: false, status: 'not_enabled', source: null },
        },
      }),
    )

    expect(html).toContain('Team Management')
    expect(html).toContain('Coming soon')
    expect(html).toContain('Team Management is coming soon.')
    expect(html).not.toContain('Stripe upgrade')
    expect(html).toContain('Private onboarding actions')
    expect(html).not.toContain('Send text')
    expect(html).not.toContain('SMS')
  })

  it('renders beta Team Management as a managed-team invite and tracking workspace', () => {
    const html = renderToStaticMarkup(
      createElement(TeamManagementCard, {
        state: {
          status: 'ready',
          access: { enabled: true, status: 'manual_beta', source: 'manual_beta' },
          participants: [
            {
              id: 'participant-1',
              joinTeamMemberId: 'member-lindsey',
              displayName: 'Lindsey',
              contactEmail: 'lindsey@example.com',
              status: 'started',
              accessUrl:
                'https://brittwithbling-start-strong.louis526569.chatgpt.site/?invite=token',
              progress: { completed: 3, needsHelp: 1, total: 8 },
              unreadMessageCount: 1,
              lastActivityAt: '2026-07-02T12:20:00.000Z',
              createdAt: '2026-07-02T12:00:00.000Z',
              workspaceConversationId: '11111111-1111-4111-8111-111111111111',
              latestMessagePreview: 'Can you help me choose my first show date?',
            },
          ],
          publicTeamRoster: [
            {
              id: 'member-lindsey',
              repId: 'rep-britt',
              displayName: 'Lindsey',
              businessName: 'Mile High Fizz',
              state: 'Colorado',
              city: 'Denver',
              initials: 'L',
              photoUrl: '/britt-with-bling/team/lindsey.jpg',
              photoAlt: 'Lindsey from Mile High Fizz',
              imageClassName: '',
              bio: '',
              links: {},
              sortOrder: 0,
              isVisible: true,
              createdAt: '2026-07-02T12:00:00.000Z',
              updatedAt: '2026-07-02T12:00:00.000Z',
            },
          ],
        },
        teamName: 'Moonstone Squad',
        publicTeamDraft: { ...getJoinTeamRosterDraft(), id: 'member-lindsey' },
        recruitingLink: 'https://bombparty.com/moonstone-squad/packs',
        onCreateParticipant: () => {},
        onRefreshInvite: () => {},
        onCopyInvite: () => {},
        onArchiveParticipant: () => {},
        onOpenMessages: () => {},
      }),
    )

    expect(html).toContain('Replace link')
    expect(html).toContain('Team I manage')
    expect(html).toContain('Moonstone Squad')
    expect(html).toContain('Bomb Party recruiting link')
    expect(html).toContain('https://bombparty.com/moonstone-squad/packs')
    expect(html).toContain('Every Join My Team action on your customer site uses this')
    expect(html).toContain('Save team details')
    expect(html).toContain('Private onboarding')
    expect(html).toContain('Workspace only')
    expect(html).toContain('Private onboarding link')
    expect(html).toContain('Copy link')
    expect(html).not.toContain('Email with my email app')
    expect(html).toContain('Lindsey')
    expect(html).toContain('3 of 8 steps completed')
    expect(html).toContain('Needs help')
    expect(html).toContain('1 new')
    expect(html).toContain('Open in Messages')
    expect(html).toContain('Latest: Can you help me choose my first show date?')
    expect(html).not.toContain('Reply composer')
    expect(html).not.toContain('Send reply')
    expect(html).toContain('Archive')
    expect(html).not.toContain('Send text')
    expect(html).not.toContain('Sparkle Suite SMS')
  })

  it('keeps Team Management top actions in balanced panels without a forced empty grid row', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(css).toMatch(
      /\.teamManagementGrid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/,
    )
    expect(css).toContain('align-items: stretch;')
    expect(css).toContain(
      '.teamManagementGrid > .teamManagementPanel:first-child',
    )
    expect(css).toContain('.teamPublicCardsPanel {')
    expect(css).not.toContain('grid-row: span 2;')
  })

  it('selects the newest published YouTube tutorial for the Workspace card', () => {
    const latest = getLatestPublishedYouTubeResource([
      {
        id: 'older',
        resourceKey: 'older-video',
        resourceType: 'video',
        title: 'Older tutorial',
        summary: '',
        body: '',
        category: 'Tutorials',
        tags: [],
        thumbnailUrl: null,
        videoProvider: 'youtube',
        videoUrl: 'https://youtu.be/olderVideo1',
        actionUrl: null,
        status: 'published',
        version: 1,
        changeSummary: '',
        isFeatured: true,
        authorLabel: 'Sparkle Suite',
        publishedAt: '2026-09-01T12:00:00.000Z',
      },
      {
        id: 'newer',
        resourceKey: 'newer-video',
        resourceType: 'video',
        title: 'Newest tutorial',
        summary: '',
        body: '',
        category: 'Tutorials',
        tags: [],
        thumbnailUrl: null,
        videoProvider: 'youtube',
        videoUrl: 'https://www.youtube.com/watch?v=newerVideo2',
        actionUrl: null,
        status: 'published',
        version: 1,
        changeSummary: '',
        isFeatured: false,
        authorLabel: 'Sparkle Suite',
        publishedAt: '2026-09-15T12:00:00.000Z',
      },
    ])

    expect(latest?.title).toBe('Newest tutorial')
    expect(getYouTubeResourceThumbnail(latest?.videoUrl ?? null)).toBe(
      'https://i.ytimg.com/vi/newerVideo2/hqdefault.jpg',
    )
    expect(getLatestYouTubeResourceHref(latest)).toBe(
      'https://www.youtube.com/watch?v=newerVideo2',
    )
  })

  it('keeps shared action buttons painted and readable on hover', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceSurface.module.css'),
      'utf8',
    )

    expect(css).toContain('.actionButton:hover:not(:disabled)')
    expect(css).toContain('var(--nic-nac-accent-hover, #d91d89)')
    expect(css).toContain('color: #fff6fb;')
  })

  it('renders private onboarding controls inside each public team card workspace record', () => {
    const html = renderToStaticMarkup(
      createElement(TeamManagementCard, {
        state: {
          status: 'ready',
          access: { enabled: true, status: 'manual_beta', source: 'manual_beta' },
          participants: [],
          publicTeamRoster: [
            {
              id: 'member-lindsey',
              repId: 'rep-britt',
              displayName: 'Lindsey',
              businessName: 'Mile High Fizz',
              state: 'Colorado',
              city: 'Denver',
              initials: 'L',
              photoUrl: '/britt-with-bling/team/lindsey.jpg',
              photoAlt: 'Lindsey from Mile High Fizz',
              imageClassName: '',
              bio: 'Mountain sparkle energy.',
              links: {
                tiktok: 'https://www.tiktok.com/@milehighfizz',
                facebook: 'https://www.facebook.com/groups/milehighfizz',
                website: 'https://milehighfizz.example',
              },
              sortOrder: 0,
              isVisible: true,
              createdAt: '2026-07-02T12:00:00.000Z',
              updatedAt: '2026-07-02T12:00:00.000Z',
            },
          ],
        },
        publicTeamDraft: {
          displayName: 'Rayna',
          businessName: 'Queen of Blingy Thingz',
          state: 'Georgia',
          photoUrl: '/team/rayna.jpg',
          tiktok: 'https://www.tiktok.com/@queenofblingythingz',
          facebook: '',
          instagram: '',
          website: '',
          youtube: '',
          isVisible: true,
        },
        onPublicTeamDraftChange: () => {},
        onSavePublicTeamMember: () => {},
        onEditPublicTeamMember: () => {},
        onTogglePublicTeamMember: () => {},
        onMovePublicTeamMember: () => {},
        onRemovePublicTeamMember: () => {},
      }),
    )

    expect(html).toContain('Public Team Cards')
    expect(html).toContain('Add team member card')
    expect(html).toContain('Save team member card')
    expect(html).toContain('First name')
    expect(html).toContain('Show name')
    expect(html).toContain('State')
    expect(html).toContain('value="Georgia"')
    expect(html).toContain('Shown on this team member&#x27;s customer-facing card.')
    expect(html).toContain('Choose a person')
    expect(html).toContain('Profile photo process')
    expect(html).toContain('Choose a clear, well-lit photo showing the rep’s full head and shoulders.')
    expect(html).toContain('Save this card first to unlock optional photo polish.')
    expect(html).toContain('Save this card first to unlock optional photo polish.')
    expect(html).toContain('Show the full photo')
    expect(html).toContain('Fill the portrait panel')
    expect(html).toContain('photo quality and framing automatically using AI')
    expect(html).toContain('I have permission to publish this team member&#x27;s photo')
    expect(html).toContain('New team member')
    expect(html).toContain('Replace photo')
    expect(html).toContain('Remove photo')
    expect(html).not.toContain('Photo URL or saved path (optional fallback)')
    expect(html).not.toContain('Upload profile photo')
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"')
    expect(html).toContain('Mile High Fizz')
    expect(html).toContain('Lindsey')
    expect(html).toContain('Private Onboarding')
    expect(html).toContain('Save this team member first to create their private onboarding link.')
    expect(html).toContain('Private links never appear on the customer-facing site.')
    expect(html).toContain('Visible on Join Team page')
    expect(html).toContain('Preview Join Team page')
    expect(html).toContain('Before you share the Join Team page')
    expect(html).toContain('At least one public team card is visible.')
    expect(html).toContain('current official starter-pack link')
    expect(html).toContain('new rep&#x27;s first name and your lead identity')
    expect(html).toContain('Message Center')
    expect(html).not.toContain('Optional email')
    expect(html).not.toContain('Send text')

    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    expect(source).toContain("fetchTeamRequest('/api/nic-nac/join-team-roster/photo'")
    expect(source).toContain('TEAM_PROFILE_PHOTO_MAX_BYTES = 3 * 1024 * 1024')
    expect(source).toContain('profilePhotoUrl: imageUrl')
    expect(source).toContain('profilePhotoFraming: framing')
    expect(source).toContain('<fieldset className={styles.teamPhotoFrameControls}>')
  })

  it('lets a lead and members upload or replace Join Team photos on the shared Team Management path', () => {
    const kellyHtml = renderToStaticMarkup(
      createElement(TeamManagementCard, {
        state: {
          status: 'ready',
          access: { enabled: true, status: 'active', source: null },
          participants: [],
          publicTeamRoster: [
            {
              id: 'member-dara',
              repId: 'rep-kelly',
              displayName: 'Dara',
              businessName: 'Dara Sparkle',
              state: 'Texas',
              city: '',
              initials: 'D',
              photoUrl: '',
              photoAlt: '',
              imageClassName: '',
              bio: '',
              links: {},
              sortOrder: 1,
              isVisible: true,
              createdAt: '2026-09-17T12:00:00.000Z',
              updatedAt: '2026-09-17T12:00:00.000Z',
            },
            {
              id: 'member-erika',
              repId: 'rep-kelly',
              displayName: 'Erika',
              businessName: 'Erika Sparkle',
              state: 'Texas',
              city: '',
              initials: 'E',
              photoUrl: 'https://cdn.example.com/public-site-media/erika.jpg',
              photoAlt: 'Erika',
              imageClassName: 'ss-frame:62,27,1.00,0 ss-fit:contain',
              bio: '',
              links: {},
              sortOrder: 2,
              isVisible: true,
              createdAt: '2026-09-17T12:00:00.000Z',
              updatedAt: '2026-09-17T12:00:00.000Z',
            },
          ],
        },
        leadCard: {
          displayName: 'Kelly',
          businessName: 'Sparkly Butterflies',
          photoUrl: 'https://cdn.example.com/public-site-media/kelly.jpg',
        },
      }),
    )
    const heatherHtml = renderToStaticMarkup(
      createElement(TeamManagementCard, {
        state: {
          status: 'ready',
          access: { enabled: true, status: 'active', source: null },
          participants: [],
          publicTeamRoster: [],
        },
        leadCard: {
          displayName: 'Heather',
          businessName: 'The Bling Kitchen',
          photoUrl: 'https://cdn.example.com/public-site-media/heather.jpg',
        },
      }),
    )

    expect(kellyHtml).toContain('Your Join Team card')
    expect(kellyHtml).toContain('Kelly')
    expect(kellyHtml).toContain('Sparkly Butterflies')
    expect(kellyHtml).toContain('Lead card photo')
    expect(kellyHtml).toContain('Smart Frame')
    expect(kellyHtml).toContain('Straighten')
    expect(kellyHtml).not.toContain('src="https://cdn.example.com/public-site-media/erika.jpg"')
    expect(kellyHtml).toContain('Choose a person')
    expect(kellyHtml).not.toContain('circle preview')
    expect(kellyHtml).toContain('Dara')
    expect(kellyHtml).toContain('Erika')
    expect(kellyHtml).toContain('+ Add team member')
    expect(kellyHtml).toContain('Replace photo')
    expect(kellyHtml).not.toContain('Photo URL or saved path')
    expect(heatherHtml).toContain('Your Join Team card')
    expect(heatherHtml).toContain('Heather')
    expect(heatherHtml).toContain('Replace photo')
    expect(heatherHtml).not.toContain('Photo URL or saved path')

    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    expect(source).toContain('handleLeadCardPhotoUpload')
    expect(source).toContain('handleLeadCardFramingChange')
    expect(source).toContain('getSmartLeadPhotoFraming')
    expect(source).toContain('handleMemberCardPhotoUpload')
    expect(source).toContain("fetchTeamRequest('/api/nic-nac/join-team-roster/photo'")
    expect(source).toContain('profilePhotoUrl')
    expect(source).not.toContain('Photo URL or saved path')
  })

  it('explains current-skin refresh without automatic regeneration or a new allowance', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    expect(source).toContain("status?.attemptsUsed ? 'Refresh photo for my current skin' : 'Create polished preview'")
    expect(source).toContain('Each polish uses your current site skin.')
    expect(source).toContain('your saved photo stays the same until you choose to refresh it')
    expect(source).toContain('Refreshing starts from the original photo')
    expect(source).toContain('remaining attempts.')
    expect(source).not.toContain('Try another polish')
  })

  it('starts a new person without carrying another card identity, photo, crop or private metadata', () => {
    const previous = { ...getJoinTeamRosterDraft(), id: 'old-person', displayName: 'Alex', photoUrl: '/alex.jpg', photoAlt: 'Alex', imageClassName: 'ss-frame:62,27,1.00,0', bio: 'Private draft', city: 'Miami', sortOrder: 5 }
    const fresh = applyJoinTeamRosterDraftPatch(previous, { ...getJoinTeamRosterDraft(), id: undefined })
    expect(buildJoinTeamRosterSavePayload(fresh)).toEqual(buildJoinTeamRosterSavePayload(getJoinTeamRosterDraft()))
    expect(applyJoinTeamRosterDraftPatch(previous, { businessName: 'New show' })).toMatchObject({ id: 'old-person', photoUrl: '/alex.jpg', businessName: 'New show' })
  })

  it('renders only the selected ID photo and preserves every saved-card tool even with duplicate names and reordered cards', () => {
    const members = ['person-b', 'person-a'].map((id, sortOrder) => ({
      id, repId: 'rep-test', displayName: 'Alex', businessName: id, state: 'Florida', city: '', initials: 'A',
      photoUrl: `/${id}.jpg`, photoAlt: `${id} portrait`, imageClassName: 'ss-frame:62,27,1.00,0 ss-fit:contain', bio: '', links: { whatnot: 'https://www.whatnot.com/user/alex' },
      sortOrder, isVisible: true, createdAt: '', updatedAt: '',
    }))
    for (const member of members) {
      const html = renderToStaticMarkup(createElement(PublicTeamRosterPanel, {
        members, participants: [], draft: getJoinTeamRosterDraft(member), isLoading: false,
        joinTeamPreviewHref: '/amethyst/Join.html', onSaveTeamPhoto: async () => {},
      }))
      expect(html).toContain(`src="/${member.id}.jpg"`)
      expect(html).not.toContain(`src="/${members.find((other) => other.id !== member.id)!.id}.jpg"`)
      expect(html.match(/aria-label="Profile photo preview"/g)).toHaveLength(1)
      for (const label of ['Details &amp; Links', 'Private Onboarding', 'Save card changes', 'Create onboarding link', 'Remove photo', 'Polish my photo', 'Save framing', 'Move up', 'Move down', 'Remove team member', 'Whatnot']) expect(html).toContain(label)
      expect(html).toContain('--jp-team-photo-focus-x:62%')
      expect(html).toContain('--jp-team-photo-focus-y:27%')
      expect(html).toContain('--jp-team-photo-fit:contain')
      expect(html.match(new RegExp(`<img [^>]*src="/${member.id}\\.jpg"`, 'g'))).toHaveLength(2)
      expect(html).not.toContain('teamPhotoBackdrop')
      expect(html).toContain('aria-valuetext="70%"')
      expect(html).toContain('min="0.4" max="2" step="0.01"')
    }
  })

  it('keeps one lead option and a single lead photo editor when a lead roster card exists', () => {
    const member = { id: 'lead-roster-id', repId: 'rep', displayName: 'Kelly', businessName: 'Sparkly Butterflies', state: '', city: '', initials: 'K', photoUrl: '/kelly.jpg', photoAlt: 'Kelly', imageClassName: '', bio: '', links: {}, sortOrder: 0, isVisible: true, createdAt: '', updatedAt: '' }
    const html = renderToStaticMarkup(createElement(PublicTeamRosterPanel, {
      members: [member], participants: [], draft: getJoinTeamRosterDraft(member), isLoading: false,
      joinTeamPreviewHref: '/amethyst/Join.html', leadCard: { displayName: 'Kelly', businessName: 'Sparkly Butterflies', photoUrl: '/kelly.jpg' },
    }))
    expect(html.match(/aria-label="Profile photo preview"/g)).toHaveLength(1)
    expect(html).not.toContain('<option value="lead-roster-id"')
    expect(html).toContain('Your saved lead roster card uses this same photo.')
  })

  it('guards person switching and keeps tabs mounted so framing and polish previews are not lost', () => {
    const source = readFileSync(resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'), 'utf8')
    expect(source).toContain('Keep editing')
    expect(source).toContain('Discard and switch')
    expect(source).toContain('if (nextKey === selectedKey) return')
    expect(source).not.toContain('const editorBusy = isLoading || Boolean(actionState?.pendingKey) || photoState.busy')
    expect(source).toContain('resolveTeamPersonSelection')
    expect(source).toContain('detailsDirty || photoState.dirty')
    expect(source).toContain('hidden={editorTab !==')
    expect(source).toContain('setPublicTeamDraft(getJoinTeamRosterDraft(savedMember))')
  })

  it('keeps the person picker, tabs, and add button usable while another team action is busy', () => {
    const member = {
      id: 'member-lindsey',
      repId: 'rep-britt',
      displayName: 'Lindsey',
      businessName: 'Mile High Fizz',
      state: 'Colorado',
      city: 'Denver',
      initials: 'L',
      photoUrl: '',
      photoAlt: '',
      imageClassName: '',
      bio: '',
      links: {},
      sortOrder: 0,
      isVisible: true,
      createdAt: '',
      updatedAt: '',
    }
    const html = renderToStaticMarkup(createElement(PublicTeamRosterPanel, {
      members: [member],
      participants: [],
      draft: getJoinTeamRosterDraft(member),
      isLoading: true,
      joinTeamPreviewHref: '/amethyst/Join.html',
      actionState: {
        pendingKey: 'public-team:toggle:member-lindsey',
        error: null,
        helperMessage: null,
      },
    }))
    const select = html.match(/<select\b[^>]*>/)?.[0] ?? ''
    const addButton = html.match(/<button\b[^>]*>\+ Add team member<\/button>/)?.[0] ?? ''
    const photoTab = html.match(/<button\b[^>]*>Photo<\/button>/)?.[0] ?? ''
    const saveButton = html.match(/<button\b[^>]*>Save card changes<\/button>/)?.[0] ?? ''
    const hideButton = html.match(/<button\b[^>]*>Hide<\/button>/)?.[0] ?? ''

    expect(select).not.toContain('disabled')
    expect(addButton).not.toContain('disabled')
    expect(photoTab).not.toContain('disabled')
    expect(saveButton).not.toContain('disabled')
    expect(hideButton).toContain('disabled')
  })

  it('shows save errors and success beside the Save button, including a session sign-in link', () => {
    const draft = { ...getJoinTeamRosterDraft(), displayName: 'Lindsey', businessName: 'Mile High Fizz' }
    const expired = renderToStaticMarkup(createElement(PublicTeamRosterPanel, {
      members: [],
      participants: [],
      draft,
      isLoading: false,
      joinTeamPreviewHref: '/amethyst/Join.html',
      actionState: {
        pendingKey: null,
        error: TEAM_SESSION_EXPIRED_MESSAGE,
        helperMessage: null,
        feedbackAnchor: 'public-card',
      },
    }))
    const saveAt = expired.indexOf('Save team member card')
    const errorAt = expired.indexOf(TEAM_SESSION_EXPIRED_MESSAGE)
    expect(saveAt).toBeGreaterThan(-1)
    expect(errorAt).toBeGreaterThan(saveAt)
    expect(expired).toContain('href="/login?redirect=%2Fnic-nac"')
    expect(expired).toContain('>Sign in<')
    expect(expired).toContain('value="Lindsey"')

    const saved = renderToStaticMarkup(createElement(PublicTeamRosterPanel, {
      members: [],
      participants: [],
      draft,
      isLoading: false,
      joinTeamPreviewHref: '/amethyst/Join.html',
      actionState: {
        pendingKey: null,
        error: null,
        helperMessage: 'Public team card saved to the Join Team page.',
        feedbackAnchor: 'public-card',
      },
    }))
    expect(saved.indexOf('Public team card saved to the Join Team page.')).toBeGreaterThan(saved.indexOf('Save team member card'))
  })

  it('offers Retry when the team list fails to load', () => {
    const html = renderToStaticMarkup(createElement(TeamManagementCard, {
      state: {
        status: 'error',
        listError: TEAM_REQUEST_TIMEOUT_MESSAGE,
        access: { enabled: true, status: 'active', source: null },
        participants: [],
        publicTeamRoster: [],
      },
      publicTeamDraft: { ...getJoinTeamRosterDraft(), displayName: 'Lindsey', businessName: 'Mile High Fizz' },
      onRetryTeamList: () => {},
    }))
    expect(html).toContain(TEAM_REQUEST_TIMEOUT_MESSAGE)
    expect(html).toContain('>Retry<')
    expect(html).toContain('Add team member card')
    expect(html).toContain('value="Lindsey"')
    const picker = html.match(/<select\b[^>]*>/)?.[0] ?? ''
    expect(picker).not.toContain('disabled')
  })

  it('preserves an in-progress new team member when the loaded list no longer matches the picker', () => {
    const draft = { ...getJoinTeamRosterDraft(), displayName: 'Lindsey', businessName: 'Mile High Fizz' }
    expect(resolveTeamPersonSelection({
      selectedKey: 'missing-after-reload',
      selectedMemberId: null,
      isLoading: false,
      draft,
    })).toBe('restore-new-draft')
    expect(resolveTeamPersonSelection({
      selectedKey: 'new',
      selectedMemberId: null,
      isLoading: false,
      draft,
    })).toBe('keep')
    expect(resolveTeamPersonSelection({
      selectedKey: 'member-lindsey',
      selectedMemberId: null,
      isLoading: true,
      draft: { ...getJoinTeamRosterDraft(), id: 'member-lindsey', displayName: 'Lindsey' },
    })).toBe('keep')
    expect(resolveTeamPersonSelection({
      selectedKey: 'member-lindsey',
      selectedMemberId: null,
      isLoading: false,
      draft: { ...getJoinTeamRosterDraft(), id: 'member-lindsey', displayName: 'Lindsey' },
    })).toBe('reset-missing-member')
  })

  it('turns team 401s into a sign-in prompt and times out a hung team request', async () => {
    expect(teamResponseErrorMessage({ ok: false, status: 401 }, { error: 'unauthenticated' }, 'failed')).toBe(TEAM_SESSION_EXPIRED_MESSAGE)
    expect(normalizeTeamRequestFailure(new Error('unauthenticated'), 'failed')).toBe(TEAM_SESSION_EXPIRED_MESSAGE)
    expect(buildTeamSignInHref('/nic-nac?section=team-management')).toBe('/login?redirect=%2Fnic-nac%3Fsection%3Dteam-management')
    expect(buildTeamSignInHref('https://evil.example')).toBe('/login?redirect=%2Fnic-nac')

    vi.useFakeTimers()
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      const signal = init?.signal
      if (!signal) return
      const abort = () => reject(Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' }))
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
    }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const timedOut = fetchTeamRequest('/api/nic-nac/join-team-roster', {}, undefined, 25_000)
      const timedOutAssertion = expect(timedOut).rejects.toThrow(TEAM_REQUEST_TIMEOUT_MESSAGE)
      await vi.advanceTimersByTimeAsync(25_000)
      await timedOutAssertion

      const parent = new AbortController()
      const aborted = fetchTeamRequest('/api/nic-nac/team-onboarding/participants', {}, parent.signal, 25_000)
      const abortedAssertion = expect(aborted).rejects.toMatchObject({ name: 'AbortError' })
      parent.abort()
      await abortedAssertion
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  it('requires explicit UI confirmation and sends the confirmed hard-delete contract', () => {
    const confirmRemoval = vi.fn<(message: string) => boolean>(() => false)
    expect(
      confirmJoinTeamRosterRemoval(
        { displayName: 'Alex' },
        confirmRemoval,
      ),
    ).toBe(false)
    expect(confirmRemoval).toHaveBeenCalledWith(
      expect.stringContaining('Remove Alex'),
    )
    expect(confirmRemoval.mock.calls[0][0]).toContain(
      'onboarding history will be preserved',
    )
    expect(buildJoinTeamRosterRemovalPayload('member-alex')).toEqual({
      action: 'remove',
      memberId: 'member-alex',
      confirmed: true,
    })
  })

  it('keeps onboarding usable if public team cards fail to load', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const loaderStart = source.indexOf('async function loadTeamManagement')
    const loaderSource = source.slice(
      loaderStart,
      source.indexOf('  async function loadResources', loaderStart),
    )

    expect(loaderSource).toContain('let publicTeamRoster: JoinTeamMember[] = []')
    expect(loaderSource).toContain('try {')
    expect(loaderSource).toContain('publicTeamRoster = await loadJoinTeamRoster(signal)')
    expect(loaderSource).toContain('catch')
    expect(loaderSource).toContain('participants: payload.participants ?? []')
    expect(loaderSource).toContain('publicTeamRoster')
    expect(loaderSource).not.toContain('const roster = await loadJoinTeamRoster(signal)')
  })

  it('builds public team card save payloads with trimmed social links', () => {
    expect(
      buildJoinTeamRosterSavePayload({
        id: 'member-rayna',
        displayName: ' Rayna ',
        businessName: ' Queen of Blingy Thingz ',
        photoUrl: ' /team/rayna.jpg ',
        tiktok: ' https://www.tiktok.com/@queenofblingythingz ',
        facebook: '',
        instagram: '   ',
        website: ' https://rayna.example ',
        youtube: '',
        isVisible: false,
      }),
    ).toEqual({
      id: 'member-rayna',
      displayName: 'Rayna',
      businessName: 'Queen of Blingy Thingz',
      photoUrl: '/team/rayna.jpg',
      photoAlt: 'Rayna team profile photo',
      links: {
        tiktok: 'https://www.tiktok.com/@queenofblingythingz',
        website: 'https://rayna.example',
      },
      isVisible: false,
    })
  })

  it('moves public team card ids one slot at a time for reorder saves', () => {
    const members = [
      { id: 'member-a' },
      { id: 'member-b' },
      { id: 'member-c' },
    ]

    expect(moveJoinTeamRosterMember(members, 'member-b', 'up')).toEqual([
      'member-b',
      'member-a',
      'member-c',
    ])
    expect(moveJoinTeamRosterMember(members, 'member-b', 'down')).toEqual([
      'member-a',
      'member-c',
      'member-b',
    ])
    expect(moveJoinTeamRosterMember(members, 'member-a', 'up')).toEqual([
      'member-a',
      'member-b',
      'member-c',
    ])
  })

  it('turns an existing public roster card into an editable draft', () => {
    expect(
      getJoinTeamRosterDraft({
        id: 'member-lindsey',
        repId: 'rep-britt',
        displayName: 'Lindsey',
        businessName: 'Mile High Fizz',
        state: 'Colorado',
        city: 'Denver',
        initials: 'L',
        photoUrl: '/team/lindsey.jpg',
        photoAlt: 'Lindsey profile',
        imageClassName: 'object-top',
        bio: 'Mountain sparkle energy.',
        birthday: '09-22',
        links: {
          tiktok: 'https://www.tiktok.com/@milehighfizz',
          facebook: 'https://www.facebook.com/groups/milehighfizz',
        },
        sortOrder: 0,
        isVisible: true,
        createdAt: null,
        updatedAt: null,
      }),
    ).toEqual({
      id: 'member-lindsey',
      displayName: 'Lindsey',
      businessName: 'Mile High Fizz',
      state: 'Colorado',
      city: 'Denver',
      initials: 'L',
      photoUrl: '/team/lindsey.jpg',
      photoAlt: 'Lindsey profile',
      imageClassName: 'object-top',
      bio: 'Mountain sparkle energy.',
      birthdayMonth: '09',
      birthdayDay: '22',
      sortOrder: 0,
      tiktok: 'https://www.tiktok.com/@milehighfizz',
      facebook: 'https://www.facebook.com/groups/milehighfizz',
      instagram: '',
      website: '',
      youtube: '',
      whatnot: '',
      isVisible: true,
    })
  })

  it('preserves public team card fields in edit save payloads', () => {
    expect(
      buildJoinTeamRosterSavePayload({
        id: 'member-lindsey',
        displayName: 'Lindsey',
        businessName: 'Mile High Fizz',
        state: 'Colorado',
        city: 'Denver',
        initials: 'L',
        photoUrl: '/team/lindsey.jpg',
        photoAlt: 'Lindsey profile',
        imageClassName: 'object-top',
        bio: 'Mountain sparkle energy.',
        sortOrder: 3,
        tiktok: 'https://www.tiktok.com/@milehighfizz',
        facebook: '',
        instagram: '',
        website: '',
        youtube: '',
        whatnot: 'https://www.whatnot.com/user/milehighfizz',
        isVisible: false,
      }),
    ).toEqual({
      id: 'member-lindsey',
      displayName: 'Lindsey',
      businessName: 'Mile High Fizz',
      state: 'Colorado',
      city: 'Denver',
      initials: 'L',
      photoUrl: '/team/lindsey.jpg',
      photoAlt: 'Lindsey profile',
      imageClassName: 'object-top',
      bio: 'Mountain sparkle energy.',
      sortOrder: 3,
      links: {
        tiktok: 'https://www.tiktok.com/@milehighfizz',
        whatnot: 'https://www.whatnot.com/user/milehighfizz',
      },
      isVisible: false,
    })
  })

  it('formats the workspace header rep/show label without deriving sync codes from rep ids', () => {
    expect(formatHeaderRepShow('Louis', 'Sparkle by Sasha')).toBe(
      'Louis / Sparkle by Sasha',
    )
    expect(formatHeaderRepShow('', 'Sparkle by Sasha')).toBe('Sparkle by Sasha')
    expect(formatHeaderRepShow(undefined, undefined)).toBe('Rep info loading')
    expect(formatHeaderRepName('Louis')).toBe('Louis')
    expect(formatHeaderRepName(undefined)).toBe('Rep info loading')
    expect(formatHeaderShowName('Sparkle by Sasha')).toBe('Sparkle by Sasha')
    expect(formatHeaderShowName('Louis Chapman', 'Louis Chapman')).toBe(
      'Live show name not set',
    )
    expect(formatHeaderShowName('louis chapman', 'Louis Chapman')).toBe(
      'Live show name not set',
    )
    expect(formatHeaderShowName(undefined, 'Louis Chapman')).toBe(
      'Live show name not set',
    )
    expect(formatHeaderShowName(undefined, 'Louis Chapman', true)).toBe(
      'Live show name loading',
    )
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    expect(source).not.toContain('formatExtensionRepId(')
  })

  it('keeps a compact workspace app header without the duplicate Nic-Nac search', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        repIdOverride: 'rep-1',
        publicSiteSlugOverride: 'milehighfizz',
        liveQueueSyncCodeOverride: 'MHF-7342',
      }),
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(html).toContain('Hi there, how can I help you today?')
    expect(html).not.toContain('Ask Nic-Nac anything...')
    expect(html).not.toContain('aria-label="Notifications"')
    expect(html).toContain('Public site')
    expect(html).toContain('yoursparklesuite.com/milehighfizz')
    expect(html).toContain('aria-label="Copy public site address"')
    expect(html).toContain('Live Lineup code')
    expect(html).toContain('MHF-7342')
    expect(html).toContain('aria-label="Copy Live Lineup code"')
    expect(html).toContain('Report a bug')
    expect(html).toContain('aria-label="Open Message Center, 5 unread messages"')
    expect(html).toContain('title="Message Center"')
    expect(html).not.toContain('Secret Rep ID Number')
    expect(html).not.toContain('>Rep<')
    expect(html).not.toContain('>Show<')
    expect(html).not.toContain('Rep / show')
    expect(html).not.toContain('Saved here for future extension setup.')
    expect(html).not.toContain('Extension code')
    expect(html).not.toContain('Live Queue sync code')
    expect(css).toContain('.appHeader')
    expect(css).toContain('.appBrand')
    expect(css).toContain('.appHeaderReferences')
    expect(css).toContain('.appHeaderCopyButton')
    expect(css).toContain('.appMessageButton')
    expect(css).toContain('.appMessageBadge')
    expect(css).toContain('.appProfile')
    expect(css).not.toContain('.appSearch')
    expect(css).not.toContain('.appSearchInput')
    expect(css).not.toContain('grid-template-columns: minmax(180px, 0.8fr) minmax(280px, 1.35fr) minmax(220px, 0.9fr);')
  })

  it('renders one friendly Message Center with unified category views', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const messages: WorkspaceMessageSummary[] = [
      {
        id: 'delivery-report',
        deliveryId: 'delivery-report',
        title: 'Your July report',
        summary: 'A quick look at last month and August birthdays.',
        body: [
          { type: 'heading', text: 'Last month at a glance' },
          { type: 'metric', label: 'New customers', value: 8 },
          { type: 'list', items: ['Jamie — August 12', 'Morgan — August 28'] },
        ],
        category: 'monthly_report',
        priority: 'important',
        actionLabel: 'Open customer list',
        actionUrl: '/nic-nac?section=customer-list',
        isRead: false,
        readAt: null,
        archivedAt: null,
        deliveredAt: '2026-08-01T12:00:00.000Z',
      },
      {
        id: 'delivery-video',
        deliveryId: 'delivery-video',
        messageType: 'announcement',
        direction: 'nr_to_rep',
        subject: 'New video resource',
        body: 'Watch the new customer follow-up walkthrough.',
        category: 'video',
        priority: 'normal',
        actionLabel: 'Watch video',
        actionUrl: 'https://www.yoursparklesuite.com/resources/customer-follow-up',
        isRead: true,
        readAt: '2026-08-03T13:00:00.000Z',
        archivedAt: '2026-08-04T13:00:00.000Z',
        createdAt: '2026-08-03T12:00:00.000Z',
      },
    ]
    const html = renderToStaticMarkup(
      createElement(MessagesCenterCard, {
        state: {
          status: 'ready',
          inbox: { unreadCount: 1, messages },
        },
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onUpdatePublication: vi.fn(),
        onRetry: vi.fn(),
      }),
    )

    expect(html).toContain('Message Center')
    expect(html).toContain('Team conversations, rep connections, Support, and Sparkle Suite updates')
    expect(html).toContain('aria-label="Message Center views"')
    expect(html).toContain('>All<')
    expect(html).toContain('>Team<')
    expect(html).toContain('>Rep Network<')
    expect(html).toContain('>Support<')
    expect(html).toContain('>Sparkle Suite<')
    expect(html).toContain('>Archived<')
    expect(html).toContain('Your July report')
    expect(html).toContain('A quick look at last month and August birthdays.')
    expect(html).toContain('Official update')
    expect(html).toContain('New message')
    expect(html).not.toContain('Backup support request')
    expect(html).not.toContain('Send support request')
    expect(source).not.toContain('create_support_request')
    expect(source).toContain("method: 'PATCH'")
    expect(source).toContain('body: JSON.stringify({ deliveryId, ...patch })')
  })

  it('shows one combined Resources & Help workspace tool', () => {
    const toolsHtml = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        initialSectionOverride: 'more',
      }),
    )
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(toolsHtml).toContain('Resources &amp; Help')
    expect(source).toContain("key: 'resources'")
    expect(source).toContain("activeSection === 'resources'")
    expect(source).toContain("activeSection === 'help-resources'")
    expect(source).toContain('<WorkspaceResourceLibrary />')
  })

  it('opens the combined resource hub on Learn for the Resources deep link', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        reviewWorkspaceMode: true,
        initialSectionOverride: 'resources',
      }),
    )

    expect(html).toContain('>Resources<')
    expect(html).toContain('>Learn<')
    expect(html).toContain('>Help<')
    expect(html).toContain('aria-selected="true"')
  })

  it('filters inbox categories and accepts only safe message actions', () => {
    const baseMessage: WorkspaceMessageSummary = {
      id: 'delivery-base',
      messageType: 'announcement',
      direction: 'nr_to_rep',
      subject: 'Update',
      body: 'Update body',
      isRead: true,
      readAt: '2026-08-01T12:00:00.000Z',
      createdAt: '2026-08-01T12:00:00.000Z',
    }
    const messages: WorkspaceMessageSummary[] = [
      { ...baseMessage, id: 'report', category: 'monthly_report', isRead: false },
      { ...baseMessage, id: 'help', category: 'help_update' },
      { ...baseMessage, id: 'blog', category: 'blog' },
      { ...baseMessage, id: 'archived', category: 'video', archivedAt: '2026-08-02T00:00:00.000Z' },
    ]

    expect(filterMessageCenterMessages(messages, 'all').map((message) => message.id)).toEqual([
      'report',
      'help',
      'blog',
    ])
    expect(filterMessageCenterMessages(messages, 'unread').map((message) => message.id)).toEqual([
      'report',
    ])
    expect(filterMessageCenterMessages(messages, 'reports').map((message) => message.id)).toEqual([
      'report',
    ])
    expect(filterMessageCenterMessages(messages, 'updates').map((message) => message.id)).toEqual([
      'help',
    ])
    expect(filterMessageCenterMessages(messages, 'resources').map((message) => message.id)).toEqual([
      'blog',
    ])
    expect(filterMessageCenterMessages(messages, 'archived').map((message) => message.id)).toEqual([
      'archived',
    ])

    expect(getSafeMessageActionUrl('/nic-nac?section=customer-list')).toBe(
      '/nic-nac?section=customer-list',
    )
    expect(getSafeMessageActionUrl('https://www.yoursparklesuite.com/resources')).toBe(
      'https://www.yoursparklesuite.com/resources',
    )
    expect(getSafeMessageActionUrl('javascript:alert(1)')).toBeNull()
    expect(getSafeMessageActionUrl('http://example.com')).toBeNull()
    expect(getSafeMessageActionUrl('//example.com/path')).toBeNull()
  })

  it('keeps the workspace shell on the Morganite Sparkle Suite skin regardless of saved or draft appearance rows', () => {
    expect(getWorkspaceSkinPreset()).toBe('sparkle_suite_morganite')
    expect(
      getWorkspaceSkinPreset({
        ...SITE_SETTINGS_READY_STATE.settings,
        appearancePreset: 'velvet',
      }),
    ).toBe('sparkle_suite_morganite')
    expect(
      getWorkspaceSkinPreset(
        {
          ...SITE_SETTINGS_READY_STATE.settings,
          appearancePreset: 'rose_gold',
        },
        {
          ...SITE_SETTINGS_READY_STATE.settings,
          appearancePreset: 'black_diamond',
        },
      ),
    ).toBe('sparkle_suite_morganite')
    expect(
      getWorkspaceSkinPreset({
        ...SITE_SETTINGS_READY_STATE.settings,
        appearancePreset: 'softGlam' as never,
      }),
    ).toBe('sparkle_suite_morganite')
  })

  it('marks the workspace shell with the normalized site appearance preset', () => {
    const html = renderToStaticMarkup(
      createElement<DashboardPlaceholderProps>(DashboardPlaceholder, {
        initialSiteSettings: {
          ...SITE_SETTINGS_READY_STATE.settings,
          appearancePreset: 'velvet',
        },
      }),
    )

    expect(html).toContain('data-workspace-skin="concept-one"')
    expect(html).toContain('data-customer-site-skin="sparkle_suite_morganite"')
    expect(html).not.toContain('data-nic-nac-skin="velvet"')
  })

  it('keeps workspace skin tokens scoped away from Nic-Nac brand tokens', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const styles = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.module.css',
      ),
      'utf8',
    )

    expect(source).toContain('data-workspace-skin="concept-one"')
    expect(source).toContain('data-customer-site-skin={workspaceSkinPreset}')
    expect(styles).toContain(".main[data-workspace-skin='velvet']")
    expect(styles).toContain('--workspace-accent')
    expect(styles).not.toContain('--nic-nac-accent: #9333EA')
    expect(styles).not.toContain(".main[data-workspace-skin='velvet'] .nic")
  })

  it('refreshes an open live-site preview after saving site settings', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('refreshLiveSitePreviewAfterSiteSettingsSave')
    expect(source).toContain("workspacePreview.mode === 'live_site_preview'")
    expect(source).toContain('setPreviewFrameKey((current) => current + 1)')
  })

  it('keeps Black Diamond workspace surfaces readable with dark-theme overrides', () => {
    const dashboardCss = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.module.css',
      ),
      'utf8',
    )
    const shellCss = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceShell.module.css'),
      'utf8',
    )
    const tabsCss = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceSectionTabs.module.css'),
      'utf8',
    )

    const siteSettingsBaseIndex = dashboardCss.indexOf('.siteSettingsTextarea:focus')
    const blackDiamondSiteSettingsIndex = dashboardCss.lastIndexOf(
      ".main[data-workspace-skin='black_diamond'] .siteSettingsSection",
    )

    expect(blackDiamondSiteSettingsIndex).toBeGreaterThan(
      siteSettingsBaseIndex,
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .topbar",
    )
    expect(shellCss).toContain('--workspace-surface: rgba(255, 255, 255, 0.94);')
    expect(shellCss).toContain(
      ":global([data-workspace-skin='black_diamond']) .tabsWrap",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .timelineItem",
    )
    expect(dashboardCss).not.toContain(
      ".main[data-workspace-skin='black_diamond'] .rosterTag",
    )
    expect(tabsCss).toContain(
      ":global([data-workspace-skin='black_diamond']) .tabActive",
    )
    expect(dashboardCss).not.toContain(
      ".main[data-workspace-skin='black_diamond'] .emptyState",
    )
    expect(dashboardCss).not.toContain(
      ".main[data-workspace-skin='black_diamond'] .searchInput",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .sortSelect",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .siteSettingsTextarea",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .siteSettingsPreviewNote",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .customerSiteLooks",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .accountDetailRow",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .referralCodePanel",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .playbookGroup",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .supportPath",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .supportReportChoice",
    )
    expect(dashboardCss).toContain(
      ".main[data-workspace-skin='black_diamond'] .supportReportTextarea",
    )
    expect(dashboardCss).toContain('#15110f')
    expect(dashboardCss).toContain('#211c18')
    expect(dashboardCss).toContain('color: #f8efe4')
    expect(dashboardCss).toContain('color: #d8cbbd')
  })

  it('uses light utility shell surfaces and avoids espresso-heavy active tabs', () => {
    const dashboardCss = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.module.css',
      ),
      'utf8',
    )
    const shellCss = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceShell.module.css'),
      'utf8',
    )
    const tabsCss = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceSectionTabs.module.css'),
      'utf8',
    )

    expect(shellCss).toContain('--workspace-shell-bg: #f8f5ff;')
    expect(shellCss).toContain('--workspace-surface: rgba(255, 255, 255, 0.94);')
    expect(shellCss).toContain('--workspace-surface-border: rgba(67, 42, 116, 0.12);')
    expect(shellCss).toContain('--workspace-surface-shadow: 0 16px 44px rgba(48, 30, 92, 0.08);')
    expect(shellCss).toContain('--workspace-tab-active-bg: #fff0f8;')
    expect(shellCss).toContain('bottom: 0;')
    expect(shellCss).toContain('env(safe-area-inset-bottom)')
    expect(shellCss).toContain('border-radius: 24px;')
    expect(shellCss).toContain('backdrop-filter: blur(18px);')
    expect(tabsCss).not.toContain('linear-gradient(145deg, #402924 0%, #36221d 100%)')
    expect(tabsCss).toContain('min-height: 54px;')
    expect(tabsCss).toContain('background: transparent;')
    expect(tabsCss).toContain('justify-content: space-around;')
    expect(tabsCss).toContain('scroll-snap-align: start;')
    expect(dashboardCss).toContain('.workspacePanel,')
    expect(dashboardCss).toContain('.librarySearchCard {')
    expect(dashboardCss).toContain(
      'linear-gradient(180deg, rgba(255, 255, 255, 0.97), rgba(255, 250, 247, 0.90));',
    )
    expect(dashboardCss).toContain('border: 1px solid rgba(64, 41, 36, 0.10);')
    expect(dashboardCss).not.toContain(
      'linear-gradient(145deg, #402924 0%, #36221d 100%);',
    )
    expect(dashboardCss).toContain(".main[data-workspace-skin='black_diamond'] :where(")
  })

  it('ships a mobile-first workspace bottom nav treatment for the section rail', () => {
    const tabsSource = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceSectionTabs.tsx'),
      'utf8',
    )
    const tabsCss = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/WorkspaceSectionTabs.module.css'),
      'utf8',
    )

    expect(tabsSource).toContain('role="tablist"')
    expect(tabsSource).toContain('aria-label="Workspace sections"')
    expect(tabsSource).toContain('role="tab"')
    expect(tabsSource).toContain('aria-selected={active}')
    expect(tabsSource).toContain('tabIndex={active ? 0 : -1}')
    expect(tabsSource).toContain('tab.shortLabel')
    expect(tabsSource).not.toContain('workspaceNavStatusTag')
    expect(tabsSource).not.toContain('tab.subtitle')
    expect(tabsSource).not.toContain('subtitle: string')
    expect(tabsCss).toContain('scroll-snap-type: x proximity;')
    expect(tabsCss).toContain('overscroll-behavior-x: contain;')
    expect(tabsCss).toContain('border-radius: 18px;')
    expect(tabsCss).toContain('min-height: 54px;')
    expect(tabsCss).not.toContain('min-height: 58px;')
    expect(tabsCss).toContain('.tabs::-webkit-scrollbar')
    expect(tabsCss).toContain('.labelShort')
  })

  it('keeps the extracted dance floor surfaces light instead of reverting to espresso-heavy cards', () => {
    const css = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/TradeBoardWorkspaceCard.module.css',
      ),
      'utf8',
    )

    expect(css).toContain('.heroCard')
    expect(css).toContain('.summaryCard')
    expect(css).toContain('.sectionCard')
    expect(css).toContain('linear-gradient(180deg, rgba(255, 255, 255')
    expect(css).toContain('box-shadow:')
    expect(css).not.toContain('linear-gradient(145deg, #402924 0%, #36221d 100%)')
    expect(css).not.toContain('rgba(32, 24, 20, 0.96)')
    expect(css).not.toContain('rgba(21, 17, 15, 0.94)')
  })

  it('keeps the workspace Nic-Nac glyph backed by the shared mark', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/NicNacGlyph.tsx'),
      'utf8',
    )

    expect(source).toContain("from '@/app/_components/nic-nac-mark'")
    expect(source).toContain('NicNacMark')
  })

  it('uses compact shared workspace marks instead of an oversized fake Nic-Nac hero logo', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(source).toContain('styles.nicNacHeroBadge')
    expect(source).not.toContain('styles.nicNacHeroMark')
    expect(css).toContain('.nicNacHeroBadge')
    expect(css).toContain('background: #e2198f;')
    expect(css).not.toContain('.nicNacHeroMark')
  })

  it('uses the official Sparkle Suite Workspace logo in the app header', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(source).toContain('styles.appBrandLogoFrame')
    expect(source).toContain('src="/email-signatures/sparkle-suite-logo.png"')
    expect(source).toContain('alt="Sparkle Suite Workspace"')
    expect(source).not.toContain('<SparkleSeal')
    expect(source).not.toContain('styles.appSearch')
    expect(css).toContain('.appBrandLogoFrame')
    expect(css).toContain('.appBrandLogo')
  })

  it('wires idle refresh hooks for the trade workspace', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('TRADE_WORKSPACE_REFRESH_MS')
    expect(source).toContain("activeSection !== 'trade-board'")
    expect(source).toContain("document.addEventListener('visibilitychange'")
    expect(source).toContain("window.addEventListener('focus'")
    expect(source).toContain('refreshTradeWorkspaceSettled()')
    expect(source).toContain('window.setTimeout(refresh, Math.min(60_000, TRADE_WORKSPACE_REFRESH_MS * 2 ** failures))')
    expect(source).toContain('fulfillmentLogViewRef')
    expect(source).toContain('fulfillmentLogViewForRequest')
    expect(source).toContain('shouldApplyFulfillmentLogPage')
    expect(source).not.toMatch(/\(signal\?: AbortSignal, view = fulfillmentLogView\)/)
  })

  it('wires Nic-Nac mutation refresh events into the workspace views', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('NIC_NAC_WORKSPACE_REFRESH_EVENT')
    expect(source).toContain('refreshAfterNicNacMutation')
    expect(source).toContain("topic === 'trade'")
    expect(source).toContain("topic === 'site'")
    expect(source).toContain("topic === 'calendar'")
    expect(source).toContain('void refreshTradeWorkspace()')
    expect(source).toContain('void loadCalendar().catch')
    expect(source).toContain('/api/nic-nac/calendar-summary?upcoming=180&history=60')
    expect(source).toContain('nextShow={tileShowFromCalendar(calendarState.summary?.upcomingEvents?.[0])}')
    expect(source.match(/calendarState.summary\?\.upcomingEvents/g)?.length).toBeGreaterThanOrEqual(3)
    expect(source).toContain('readOnly={reviewWorkspaceMode || operatorSupportMode}')
    expect(source).toContain("topic === 'site' && activeSection === 'recipes'")
    expect(source).toContain('void loadSiteRecipes(undefined, {')
    expect(source).toContain('preferredRecipeId: selectedRecipeId')
    expect(source).toContain('Unable to refresh site recipes right now.')
    expect(source).toContain('setPreviewFrameKey')
    expect(source).toContain('window.addEventListener(')
    expect(source).toContain('NIC_NAC_WORKSPACE_REFRESH_EVENT')
    expect(source).not.toContain("if (activeSection !== 'trade-board') return\n\n    const refreshAfterNicNacMutation")
  })

  it('keeps site previews inside the Nic-Nac workspace shell without a separate Dance Floor preview', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('type WorkspacePreviewState')
    expect(source).not.toContain('handleOpenLiveSitePreview')
    expect(source).not.toContain('handleOpenTradeBoardPreview')
    expect(source).toContain('workspacePreview.mode === \'live_site_preview\'')
    expect(source).toContain('Live Site Preview')
    expect(source).toContain('Back to workspace')
    expect(source).not.toContain('Refresh preview')
    expect(source).toContain('<iframe')
    expect(source).toContain('title="Sparkle Suite live site preview"')
    expect(source).toContain('fullSiteHref: customerSparkleSiteHref ?? customerSparkleSitePreviewHref')
    expect(source).toContain('activeWorkspacePreview.fullSiteHref ?? activeWorkspacePreview.href')
    expect(source).not.toContain('Preview site')
    expect(source).not.toContain('Sparkle with us.')
    expect(source).not.toContain('href={customerSparkleSiteHref}\n              target="_blank"')
  })

  it('provides a consistent back path for primary and nested tool sections', () => {
    expect(getWorkspaceBackDestination('home')).toBeNull()
    expect(getWorkspaceBackDestination('trade-board')).toEqual({
      section: 'home',
      label: 'Nic-Nac',
    })
    expect(getWorkspaceBackDestination('more')).toEqual({
      section: 'home',
      label: 'Nic-Nac',
    })
    expect(getWorkspaceBackDestination('collection-intake')).toEqual({
      section: 'trade-board',
      label: 'Dance Floor',
    })
    expect(getWorkspaceBackDestination('jewelry-library')).toEqual({
      section: 'more',
      label: 'Tools',
    })
    expect(getWorkspaceBackDestination('live-queue')).toEqual({
      section: 'more',
      label: 'Tools',
    })
    expect(getWorkspaceBackDestination('wispr-flow')).toEqual({
      section: 'more',
      label: 'Tools',
    })
    expect(getWorkspaceBackDestination('business-calculator')).toEqual({
      section: 'more',
      label: 'Tools',
    })
    expect(getWorkspaceBackDestination('account')).toEqual({
      section: 'more',
      label: 'Tools',
    })
  })

  it('keeps the live preview focused on the site with two centered actions', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(source).toContain('styles.previewWorkbench')
    expect(source).toContain('desktopChat')
    expect(source).toContain('Open full site')
    expect(source).toContain('Back to workspace')
    expect(source).not.toContain('Open Nic-Nac')
    expect(source).not.toContain('Close Nic-Nac')
    expect(source).not.toContain('Refresh preview')
    expect(source).not.toContain('aria-controls="nic-nac-workspace-chat"')
    expect(source).not.toContain('previewNicNacOpen')
    expect(source).not.toContain('showPreviewNicNacSidecar')
    expect(source).not.toContain('onOpenNicNac')
    expect(css).toContain('.previewFocusActions')
    expect(css).toContain('grid-template-columns: repeat(2, minmax(150px, 1fr));')
    expect(css).toContain('.previewAction')
    expect(css).toContain('min-height: 44px;')
    expect(css).not.toContain('.previewAction:nth-child(2)')
    expect(css).toContain('.previewWorkbench')
    expect(css).not.toContain('.previewWorkbenchWithSidecar')
    expect(css).not.toContain('.previewNicNacSidecar')
    expect(css).not.toContain('.previewNicNacDrawerToggle')
  })

  it('keeps live site focus preview available on narrow workspaces', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(source).toContain('styles.previewFocusFrame')
    expect(source).toContain('Open full site')
    expect(source).not.toContain('LIVE_SITE_PREVIEW_MIN_WIDTH_QUERY')
    expect(source).not.toContain('canUseEmbeddedLiveSitePreview')
    expect(source).not.toContain('Use a wider screen to preview and edit the live site with Nic-Nac side by side.')
    expect(css).not.toMatch(/\.previewFrame\s*{[^}]*display:\s*none/s)
    expect(css).toContain('min-height: 68vh')
  })

  it('renders matching customer-style dancer cards after a search', () => {
    const html = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: TRADE_BOARD_READY_STATE,
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeBoardSearchQuery: 'RG',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
      }),
    )

    expect(html).toContain('My Dance Floor')
    expect(html).toContain('src="https://cdn.example.com/sapphire-halo.jpg"')
    expect(html).toContain('alt="Sapphire Halo"')
    expect(html).toContain('Sapphire Halo')
    expect(html).toContain('Qty 1')
    expect(html).toContain('No requests yet')
    expect(html).toContain('>Edit<')
    expect(html).not.toContain('>Remove<')
    expect(html).toContain('Clear filters')
    expect(html).not.toContain('Customer view')
  })

  it('shows the available customer-style grid by default with the same browse controls', () => {
    const html = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: TRADE_BOARD_READY_STATE,
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeBoardSearchQuery: '',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
        hasMoreListings: true,
        isInventoryBrowseLoading: true,
      }),
    )

    expect(getTradeBoardSectionLabels(html)).toEqual(['Dance Floor','My Dance Floor','Swap history'])
    for (const label of ['Type','Collection','type="search"','Sort','More filters','Available','Pending swap','Swapped','Sitting 30+ days']) expect(html).toContain(label)
    expect(html).not.toContain('Know the item number? Add a dancer in one step.')
    expect(html).toContain('Sapphire Halo')
    expect(html).toContain('Rose Quartz Stack')
    expect(html).not.toContain('Request inbox')
    expect(html).not.toContain('Fulfillment queue')
    expect(html).not.toContain('Coming soon in this rebuild.')
  })

  it('keeps rarity choices and empty Floor filters available', () => {
    const rareListing = {
      ...TRADE_BOARD_READY_STATE.board.listings[0],
      rarity_classification: 'diamond' as const,
    }
    const rareHtml = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: {
          ...TRADE_BOARD_READY_STATE,
          board: {
            ...TRADE_BOARD_READY_STATE.board,
            listings: [rareListing, TRADE_BOARD_READY_STATE.board.listings[1]],
          },
        },
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeBoardSearchQuery: '',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
      }),
    )
    expect(rareHtml).toContain('Rarity')
    expect(rareHtml).toContain('Rare first')
    expect(rareHtml).toContain('diamond')

    const emptyHtml = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: {
          ...TRADE_BOARD_READY_STATE,
          board: {
            ...TRADE_BOARD_READY_STATE.board,
            listings: [],
          },
        },
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeBoardSearchQuery: '',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
      }),
    )
    expect(emptyHtml).toContain('Your Dance Floor is empty. Add a dancer to show it here.')
    expect(emptyHtml).toContain('All types')
    expect(emptyHtml).toContain('type="search"')
    expect(emptyHtml).not.toContain('All rarity')
  })

  it('lets Home metric badges grow for double and triple digit counts', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )
    expect(css).toMatch(/\.metricRow\s*\{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/s)
    expect(css).toMatch(/\.metricRow span\s*\{[^}]*width:\s*max-content/s)
    expect(css).toMatch(/\.metricRow span\s*\{[^}]*white-space:\s*nowrap/s)
  })

  it('renders trade follow-up items in the Dance Floor workspace', () => {
    const html = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: TRADE_BOARD_READY_STATE,
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeSwapCleanupState: {
          status: 'ready',
          items: [
            {
              swapId: 'swap-1',
              requestId: 'request-1',
              customerName: 'Jamie',
              outgoingListingId: 'listing-1',
              revealedItemNumber: 'ER00001',
              revealedRingSize: null,
              replacementStatus: 'needs_catalog_details',
              missingFields: ['collectionName', 'material'],
              createdAt: '2026-06-11T20:00:00.000Z',
            },
          ],
        },
        tradeBoardSearchQuery: '',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
      }),
    )

    expect(html).toContain('Follow-ups to finish')
    expect(html).toContain('Jamie · revealed ER00001')
    expect(html).toContain('Finish the catalog details')
    expect(html).toContain('Collection')
    expect(html).toContain('Material')
    expect(html).toContain('Add to Floor')
    expect(html).not.toContain('finish these here soon')
  })

  it('routes trade-board decisions through shared review before the decision API', () => {
    const dashboardSource = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )
    expect(dashboardSource).toContain('/api/nic-nac/trade-swap-cleanup')
    expect(dashboardSource).toContain('onReviewRequest={(requestId, action) => void openTradeReview(requestId, action)}')
    expect(dashboardSource).toContain('<TradeRequestReviewDialog')
    expect(dashboardSource).toContain('body: JSON.stringify(decision)')
    expect(dashboardSource).toContain(
      'Swap approved. Added the revealed dancer back to your Dance Floor.',
    )
    expect(dashboardSource).toContain(
      'I saved the item number to this swap; finish the catalog details after the show.',
    )
    expect(dashboardSource).toContain(
      'Swap approved. Add the revealed dancer later with Nic-Nac when you are ready.',
    )
  })

  it('does not render the retired trade-history Top design metric', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).not.toContain('Top design')
    expect(source).not.toContain('topDesign')
  })

  it('builds active dance floor fetch URLs with limit and offset', () => {
    expect(buildTradeBoardFetchUrl()).toBe(
      '/api/nic-nac/trade-board?status=available&limit=24',
    )
    expect(buildTradeBoardFetchUrl({ offset: 24 })).toBe(
      '/api/nic-nac/trade-board?status=available&limit=24&offset=24',
    )
  })

  it('keeps removed listings out of the active dance floor cards', () => {
    const html = renderToStaticMarkup(
      createElement(TradeBoardWorkspaceCard, {
        tradeBoardState: {
          status: 'ready',
          board: {
            ...TRADE_BOARD_READY_STATE.board,
            listings: [
              ...TRADE_BOARD_READY_STATE.board.listings,
              {
                ...TRADE_BOARD_READY_STATE.board.listings[0],
                id: 'listing-removed',
                status: 'removed' as const,
                design: {
                  ...TRADE_BOARD_READY_STATE.board.listings[0].design,
                  item_number: 'RG999',
                  design_name: 'Removed Clutter Piece',
                },
              },
            ],
          },
        },
        tradeRequestsState: { status: 'ready', requests: [] },
        fulfillmentQueueState: { status: 'ready', items: [] },
        tradeBoardSearchQuery: 'RG',
        onTradeBoardSearchQueryChange: () => {},
        quickAddItemNumber: '',
        onQuickAddItemNumberChange: () => {},
        actionState: { pendingKey: null, error: null, helperMessage: null },
        onQuickAddListing: () => {},
        onRemoveListing: () => {},
        onApproveRequest: () => {},
        onRejectRequest: () => {},
        onAdvanceFulfillment: () => {},
      }),
    )

    expect(html).not.toContain('Removed Clutter Piece')
    expect(html).not.toContain('RG999')
  })

  it('builds the rep customer-facing Sparkle Suite homepage link', () => {
    expect(buildCustomerSparkleSiteHref()).toBe('/amethyst/Homepage.html')
    expect(buildCustomerSparkleSiteHref('rep-1')).toBe(
      '/amethyst/Homepage.html?c=rep-1',
    )
  })

  it('allows required setup review mode to preview the claimed public show link', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(source).toContain('publicSiteSlugOverride?: string | null')
    expect(source).toContain('publicSiteSlug: publicSiteSlugOverride ?? null')
    expect(source).toContain(
      'publicSiteSlug: publicSiteSlugOverride ?? repProfileState.publicSiteSlug',
    )
  })

  it('filters the roster down to opted-out customers', () => {
    expect(filterRosterCustomers(READY_STATE.customers, 'opted_out')).toEqual([
      READY_STATE.customers[1],
    ])
  })

  it('filters the roster for the customers card deep links', () => {
    const people = [
      {
        ...READY_STATE.customers[0],
        id: 'mail',
        email: 'ada@example.com',
        phone: '555',
        canReceiveEmail: true,
        canReceiveSms: false,
        createdAt: '2026-09-02T12:00:00.000Z',
      },
      {
        ...READY_STATE.customers[0],
        id: 'text',
        email: '',
        phone: '555',
        canReceiveEmail: false,
        canReceiveSms: true,
        createdAt: '2026-10-03T12:00:00.000Z',
      },
      {
        ...READY_STATE.customers[0],
        id: 'blank',
        email: '   ',
        phone: null,
        canReceiveEmail: false,
        canReceiveSms: false,
        createdAt: '2026-10-04T12:00:00.000Z',
      },
    ]
    expect(filterRosterCustomers(people, 'email_reachable').map((customer) => customer.id)).toEqual(['mail'])
    expect(filterRosterCustomers(people, 'sms_reachable').map((customer) => customer.id)).toEqual(['text'])
    expect(filterRosterCustomers(people, 'missing_contact').map((customer) => customer.id)).toEqual(['blank'])
    expect(
      filterRosterCustomers(people, 'new_this_month', { since: '2026-10-01T04:00:00.000Z' }).map((customer) => customer.id),
    ).toEqual(['text', 'blank'])
    expect(readRosterFilter('?section=customer-list&filter=missing_contact')).toBe('missing_contact')
    expect(readRosterFilter('?filter=ordered_during_live_90')).toBe('ordered_during_live_90')
    expect(readRosterFilter('?filter=gone_quiet')).toBe('gone_quiet')
    expect(readRosterFilter('?filter=nope')).toBe('all')
    const livePeople = [
      {
        ...READY_STATE.customers[0],
        id: 'recent',
        name: 'Dana Miller',
        lastSeenInLineupAt: '2026-09-01T12:00:00.000Z',
      },
      {
        ...READY_STATE.customers[0],
        id: 'quiet',
        name: 'Cara Hughes',
        lastSeenInLineupAt: '2026-05-01T12:00:00.000Z',
      },
      {
        ...READY_STATE.customers[0],
        id: 'never',
        name: 'Sam Rivers',
        lastSeenInLineupAt: null,
      },
    ]
    expect(
      filterRosterCustomers(livePeople, 'ordered_during_live_90', { since: '2026-07-15T00:00:00.000Z' }).map(
        (customer) => customer.name,
      ),
    ).toEqual(['Dana Miller'])
    expect(
      filterRosterCustomers(livePeople, 'gone_quiet', { since: '2026-07-15T00:00:00.000Z' }).map(
        (customer) => customer.name,
      ),
    ).toEqual(['Cara Hughes'])
    expect(
      filterRosterCustomers(livePeople, 'ordered_during_live_90', { since: '2026-07-15T00:00:00.000Z' }).some(
        (customer) => customer.name.includes('Dana M.'),
      ),
    ).toBe(false)
    expect(readRosterSince('?since=2026-10-01T04:00:00.000Z')).toBe('2026-10-01T04:00:00.000Z')
    expect(readRosterSince('?since=not-a-date')).toBeNull()
  })

  it('searches the roster across name, phone, and email', () => {
    expect(searchRosterCustomers(READY_STATE.customers, 'jamie')).toEqual([
      READY_STATE.customers[0],
    ])
    expect(searchRosterCustomers(READY_STATE.customers, '55550102')).toEqual([
      READY_STATE.customers[1],
    ])
    expect(searchRosterCustomers(READY_STATE.customers, 'taylor@example')).toEqual([
      READY_STATE.customers[2],
    ])
  })

  it('parses CSV contact imports without sending blank columns as profile updates', async () => {
    const contacts = await parseCustomerImportFile(
      new File([
        'Name,Email,Favorite Material,Birthday,Tags\nJamie Lane,jamie@example.com,Silver,10/12,"VIP, local"',
      ], 'customers.csv', { type: 'text/csv' }),
    )

    expect(contacts).toEqual([
      {
        name: 'Jamie Lane',
        email: 'jamie@example.com',
        favoriteMaterial: 'Silver',
        birthday: '10-12',
        tags: ['VIP', 'local'],
      },
    ])
  })

  it('keeps exact customer and team-member targets from birthday-report links', () => {
    expect(
      getWorkspaceDeepLinkTargets('?section=customer-list&customer=customer-1'),
    ).toEqual({ customerId: 'customer-1', teamMemberId: null })
    expect(
      getWorkspaceDeepLinkTargets('?section=team-management&teamMember=member-1'),
    ).toEqual({ customerId: null, teamMemberId: 'member-1' })
  })

  it('rejects birth years in imported customer birthdays', async () => {
    await expect(
      parseCustomerImportFile(
        new File(['Name,Birthday\nJamie Lane,10/12/1990'], 'customers.csv', {
          type: 'text/csv',
        }),
      ),
    ).rejects.toThrow('must use MM-DD or M/D with no year')
  })

  it('sorts the roster by dates, names, and saved customer preferences', () => {
    expect(
      sortRosterCustomers(READY_STATE.customers, 'newest').map((customer) => customer.id),
    ).toEqual(['aud-1', 'aud-2', 'aud-3'])
    expect(
      sortRosterCustomers(READY_STATE.customers, 'oldest').map((customer) => customer.id),
    ).toEqual(['aud-3', 'aud-2', 'aud-1'])
    expect(
      sortRosterCustomers(READY_STATE.customers, 'name_asc').map((customer) => customer.id),
    ).toEqual(['aud-1', 'aud-2', 'aud-3'])
    expect(
      sortRosterCustomers(READY_STATE.customers, 'birthday_asc').map((customer) => customer.id),
    ).toEqual(['aud-2', 'aud-1', 'aud-3'])
    expect(
      sortRosterCustomers(READY_STATE.customers, 'favorite_material').map((customer) => customer.id),
    ).toEqual(['aud-2', 'aud-1', 'aud-3'])
  })

  it('renders a useful customer roster with statuses and contact details', () => {
    const html = renderToStaticMarkup(
      createElement(CustomerRosterCard, {
        state: READY_STATE,
        activeFilter: 'all',
        onFilterChange: () => {},
        searchQuery: '',
        sortOrder: 'newest',
        activeComposerAudienceId: 'aud-1',
        composerSubject: 'Your order is ready',
        composerBody: 'Pickup is available now.',
      }),
    )

    expect(html).toContain('Filter roster')
    expect(html).toContain('Customer List')
    expect(html).toContain('Add customer')
    expect(html).toContain('Download full list (CSV)')
    expect(html).toContain('/api/nic-nac/customer-audience?format=csv')
    expect(html).toContain('Search customers')
    expect(html).toContain('Sort roster')
    expect(html).toContain('Newest first')
    expect(html).toContain('Birthday (month and day)')
    expect(html).toContain('Favorite collection A-Z')
    expect(html).toContain('Copy visible SMS')
    expect(html).toContain('Copy visible emails')
    expect(html).toContain('Jamie Lane')
    expect(html).toContain('+15555550101')
    expect(html).toContain('jamie@example.com')
    expect(html).toContain('SMS opted in')
    expect(html).toContain('Email reachable')
    expect(html).toContain('STOP received')
    expect(html).toContain('Joined 2026-05-05')
    expect(html).toContain('Unsubscribe SMS')
    expect(html).toContain('Unsubscribe email')
    expect(html).toContain('Edit details')
    expect(html).toContain('Email customer')
    expect(html).toContain('Open signup form')
    expect(html).toContain('Copy signup link')
    expect(html).toContain('Fresh consent must come from the customer.')
    expect(html).toContain('SMS status')
    expect(html).toContain('Email status')
    expect(html).toContain('Favorite gem or stone')
    expect(html).toContain('Opal')
    expect(html).toContain('Favorite material')
    expect(html).toContain('Silver')
    expect(html).toContain('SMS opted in')
    expect(html).toContain('Opted out')
    expect(html).toContain('Consent captured 2026-05-04')
    expect(html).toContain('STOP received 2026-05-05')
    expect(html).toContain('Email subject')
    expect(html).toContain('Email message')
    expect(html).toContain('Send email')
    expect(html).toContain('Cancel')
  })

  it('shows an empty message when a filter has no matching customers', () => {
    const html = renderToStaticMarkup(
      createElement(CustomerRosterCard, {
        state: READY_STATE,
        activeFilter: 'email_reachable',
        onFilterChange: () => {},
        customersOverride: [],
        searchQuery: 'nobody',
        sortOrder: 'newest',
      }),
    )

    expect(html).toContain('No customers match this filter yet.')
  })

  it('only offers unsubscribe actions for channels that are still active', () => {
    expect(getCustomerActions(READY_STATE.customers[0])).toEqual([
      { channel: 'sms', label: 'Unsubscribe SMS' },
      { channel: 'email', label: 'Unsubscribe email' },
    ])
    expect(getCustomerActions(READY_STATE.customers[1])).toEqual([])
    expect(getCustomerActions(READY_STATE.customers[2])).toEqual([
      { channel: 'email', label: 'Unsubscribe email' },
    ])
  })

  it('only offers email outreach actions for customers who can still receive email', () => {
    expect(getCustomerOutreachActions(READY_STATE.customers[0])).toEqual([
      { kind: 'email', label: 'Email customer' },
    ])
    expect(getCustomerOutreachActions(READY_STATE.customers[1])).toEqual([])
    expect(getCustomerOutreachActions(READY_STATE.customers[2])).toEqual([
      { kind: 'email', label: 'Email customer' },
    ])
  })

  it('flags customers who need a fresh opt-in helper', () => {
    expect(needsFreshOptIn(READY_STATE.customers[0])).toBe(false)
    expect(needsFreshOptIn(READY_STATE.customers[1])).toBe(true)
    expect(getCustomerRecoveryActions(READY_STATE.customers[1])).toEqual([
      { kind: 'open_signup', label: 'Open signup form' },
      { kind: 'copy_signup', label: 'Copy signup link' },
    ])
  })

  it('derives clear per-channel statuses and timeline entries', () => {
    expect(getCustomerChannelStatuses(READY_STATE.customers[0])).toEqual({
      sms: 'SMS opted in',
      email: 'Reachable',
    })
    expect(getCustomerChannelStatuses(READY_STATE.customers[1])).toEqual({
      sms: 'Opted out',
      email: 'No consent',
    })
    expect(getCustomerChannelStatuses(READY_STATE.customers[2])).toEqual({
      sms: 'No consent',
      email: 'Reachable',
    })

    expect(getCustomerTimeline(READY_STATE.customers[1])).toEqual([
      'Consent captured 2026-05-04',
      'STOP received 2026-05-05',
    ])
  })

  it('derives export-ready visible contacts by channel', () => {
    expect(getVisibleContactValues(READY_STATE.customers, 'sms')).toEqual([
      '+15555550101',
    ])
    expect(getVisibleContactValues(READY_STATE.customers, 'email')).toEqual([
      'jamie@example.com',
      'taylor@example.com',
    ])
  })

  it('flags likely duplicate audience rows by shared phone or email', () => {
    expect(
      getCustomerDuplicateSummary(DUPLICATE_CUSTOMERS[0], DUPLICATE_CUSTOMERS),
    ).toBe('Possible duplicate: shares phone or email with 1 other record.')

    const html = renderToStaticMarkup(
      createElement(CustomerRosterCard, {
        state: {
          ...READY_STATE,
          customers: DUPLICATE_CUSTOMERS,
        },
        activeFilter: 'all',
        onFilterChange: () => {},
        searchQuery: '',
        sortOrder: 'newest',
      }),
    )

    expect(html).toContain('Possible duplicate')
    expect(html).toContain('shares phone or email with 1 other record')
  })

  it('renders a wallet summary card with balance, recharge status, and recent transactions', () => {
    const html = renderToStaticMarkup(
      createElement(WalletSummaryCard, {
        state: WALLET_READY_STATE,
        statusMessage: null,
        autoRechargeDraft: getAutoRechargeDraft(WALLET_READY_STATE.summary),
      }),
    )

    expect(html).toContain('Current balance')
    expect(html).toContain('SMS Wallet')
    expect(html).toContain('Monitor text balance, reloads, and auto-recharge')
    expect(html).toContain('$24.99')
    expect(html).toContain('Texts left')
    expect(html).toContain('2776')
    expect(html).toContain('Tracked texts this month')
    expect(html).toContain('7')
    expect(html).toContain('SMS spend')
    expect(html).toContain('$0.06')
    expect(html).toContain('Auto-recharge on')
    expect(html).toContain('Threshold $5.00')
    expect(html).toContain('Reload $25.00')
    expect(html).toContain('Load $25')
    expect(html).toContain('Load $50')
    expect(html).toContain('Load $100')
    expect(html).toContain('Wallet load')
    expect(html).toContain('Auto-recharge settings')
    expect(html).toContain('Enable auto-recharge')
    expect(html).toContain('Threshold trigger')
    expect(html).toContain('Reload amount')
    expect(html).toContain('Save settings')
    expect(html).toContain('Billing reference')
    expect(html).toContain('Approved SMS sends cost $0.009')
    expect(html).toContain('Minimum wallet load is $25.00')
    expect(html).toContain('Reload history')
  })

  it('maps recipe drafts to line-based save payloads for Nic-Nac recipe editing', () => {
    const draft = getRecipeDraft(RECIPES_READY_STATE.recipes[0])

    expect(draft.ingredientsText).toBe('Chicken\nCream cheese\nRanch')
    expect(draft.stepsText).toBe('Mix everything\nBake until bubbly')
    expect(getRecipeDraftSavePayload({
      ...draft,
      servings: '8',
      ingredientsText: 'Chicken\n\n Cream cheese ',
      stepsText: 'Mix\n Bake ',
    })).toMatchObject({
      id: 'recipe-1',
      title: 'Bling Kitchen Chicken Dip',
      slug: 'bling-kitchen-chicken-dip',
      servings: 8,
      ingredients: ['Chicken', 'Cream cheese'],
      steps: ['Mix', 'Bake'],
      isVisible: true,
    })
    expect(
      getRecipeSaveStatusText({
        pendingKey: 'save',
        error: null,
        helperMessage: null,
      }),
    ).toBe('Saving recipe changes...')
  })

  it('renders the Recipes manager with presentation and multi-photo recipe sources', () => {
    const html = renderToStaticMarkup(
      createElement(RecipesCard, {
        state: RECIPES_READY_STATE,
        draft: {
          ...getRecipeDraft(RECIPES_READY_STATE.recipes[0]),
          recipeCardImageUrls: ['https://cdn.example.com/chicken-card.jpg'],
        },
        actionState: {
          pendingKey: null,
          error: null,
          helperMessage: 'Recipe saved.',
        },
        statusMessage: 'Recipe saved.',
        initialTab: 'upload',
      }),
    )

    expect(html).toContain('Recipes')
    expect(html).toContain('Current recipes')
    expect(html).toContain('Upload new recipe')
    expect(html).not.toContain('Edit current recipes')
    expect(html).not.toContain('Pantry order')
    expect(html).not.toContain('Add recipe')
    expect(html).toContain('Bling Kitchen Chicken Dip')
    expect(html).toContain('Recipe editor')
    expect(html).toContain('Category')
    expect(html).toContain('Choose a category')
    expect(html).toContain('Drinks &amp; Extras')
    expect(html).toContain('Prep time')
    expect(html).toContain('Servings')
    expect(html).toContain('Outside food photo for Pantry card')
    expect(html).toContain('Inside food photo for recipe view')
    expect(html).toContain('Uploaded to Sparkle storage')
    expect(html).toContain('Recipe-source photos')
    expect(html).toContain('Upload recipe source')
    expect(html).toContain('Read and format recipe')
    expect(html).toContain('Recipe Preview')
    expect(html).not.toContain('Advanced edit')
    expect(html).toContain('Visible in Pantry')
    expect(html).toContain('Chicken')
    expect(html).toContain('Bake until bubbly')
    expect(html).toContain('https://cdn.example.com/chicken-card.jpg')
    expect(html).toContain('Replace photo')
    expect(html).toContain('Remove photo')
    expect(html).not.toContain('Upload image')
    expect(html).not.toContain('Choose a recipe to edit')
    expect(html).not.toContain('TikTok URL')
    expect(html).toContain('Save to live site')
    expect(html.match(/Save to live site/g)).toHaveLength(1)
    expect(html.indexOf('recipes-read-and-format-button')).toBeLessThan(
      html.indexOf('recipes-save-live-button'),
    )
    expect(html).not.toContain('Remove recipe')
    expect(html).toContain('data-testid="recipes-save-status"')
  })

  it('renders the existing-recipe editor with its current photos and narrative fields', () => {
    const html = renderToStaticMarkup(
      createElement(RecipesCard, {
        state: RECIPES_READY_STATE,
        draft: getRecipeDraft(RECIPES_READY_STATE.recipes[0]),
        initialEditorMode: 'manual',
        actionState: {
          pendingKey: null,
          error: null,
          helperMessage: null,
        },
      }),
    )

    expect(html).toContain('Recipe editor')
    expect(html).toContain('Current recipes')
    expect(html).toContain('Upload new recipe')
    expect(html).not.toContain('Edit current recipes')
    expect(html).toContain('Back to current recipes')
    expect(html).toContain('Editing Bling Kitchen Chicken Dip')
    expect(html).not.toContain('Hidden Draft Dessert')
    expect(html).toContain('Title')
    expect(html).toContain('Category')
    expect(html).toContain('Prep time')
    expect(html).toContain('Servings')
    expect(html).toContain('Slug')
    expect(html).toContain('Visible in Pantry')
    expect(html).toContain('Description')
    expect(html).toContain('Ingredients')
    expect(html).toContain('Steps')
    expect(html).toContain('Note')
    expect(html).toContain('Image alt text')
    expect(html).toContain('Card crop position')
    expect(html).toContain('Modal crop position')
    expect(html).toContain('TikTok URL')
    expect(html).toContain('Outside food photo for Pantry card')
    expect(html).toContain('Inside food photo for recipe view')
    expect(html).toContain('Recipe-source photos')
    expect(html).toContain('https://cdn.example.com/chicken-card.jpg')
    expect(html).toContain('Read source photos and replace details')
    expect(html).toContain('rebuild this draft before you save it to the Pantry')
    expect(html).toContain('Save to live site')
    expect(html.match(/Save to live site/g)).toHaveLength(1)
    expect(html.indexOf('recipes-read-and-format-button')).toBeLessThan(
      html.indexOf('recipes-save-live-button'),
    )
    expect(html).toContain('Remove recipe')
    expect(html).not.toContain('Yes, remove recipe')
    expect(html).not.toContain('Advanced edit')
    expect(html).not.toContain('New manual recipe')
    expect(html).not.toContain('Recipe Preview')
    expect(html).not.toContain('Build recipe with Nic-Nac')
  })

  it('lets the workspace return an open recipe editor to current recipes', () => {
    const html = renderToStaticMarkup(
      createElement(RecipesCard, {
        state: RECIPES_READY_STATE,
        draft: getRecipeDraft(RECIPES_READY_STATE.recipes[0]),
        initialEditorMode: 'manual',
        activeTab: 'current',
      }),
    )

    expect(html).toContain('Recipes on your site')
    expect(html).toContain('Edit this recipe')
    expect(html).not.toContain('Editing Bling Kitchen Chicken Dip')
  })

  it('renders a current-recipes view that opens each recipe for editing', () => {
    const html = renderToStaticMarkup(
      createElement(RecipesCard, {
        state: RECIPES_READY_STATE,
        draft: getRecipeDraft(),
        initialTab: 'current',
      }),
    )

    expect(html).toContain('Recipes on your site')
    expect(html).toContain('Choose a recipe to review its current photo and story')
    expect(html).toContain('Bling Kitchen Chicken Dip')
    expect(html).toContain('Hidden Draft Dessert')
    expect(html).toContain('Edit this recipe')
    expect(html.match(/Edit this recipe/g)).toHaveLength(2)
    expect(html).toContain('Audited')
    expect(html.match(/type="checkbox"/g)).toHaveLength(2)
    expect(html).not.toContain('Edit current recipes')
  })

  it('renders the site settings card with profile, copy, and social controls', () => {
    const html = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: SITE_SETTINGS_READY_STATE,
        draft: SITE_SETTINGS_READY_STATE.settings,
        hasUnsavedChanges: false,
        statusMessage: 'No unsaved changes.',
      }),
    )
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    expect(html).toContain('Top bar')
    expect(html).toContain('Your first name')
    expect(html).toContain('Business name')
    expect(html).toContain('Bomb Party rep store link')
    expect(html).toContain('This powers the Shop buttons across your customer-facing site.')
    expect(html).not.toContain('Phone</span>')
    expect(html).toContain('Pages on your site')
    expect(html).toContain('Live pages show on your website. Hidden pages stay in your workspace until you turn them back on.')
    expect(html).not.toContain('Show on your website')
    expect(html).not.toContain('Banner and ticker')
    expect(html).not.toContain('Banner text')
    expect(html).not.toContain('Banner visible')
    expect(html).toContain('Announcement ticker messages')
    expect(html).not.toContain('Hero image URL')
    expect(html).not.toContain('Hero motion')
    expect(html).toContain('Big headline')
    expect(html).toContain('Line under the headline')
    expect(html).toContain('Footer tagline')
    expect(html).not.toContain('Hero title')
    expect(html).not.toContain('Hero subtitle')
    expect(html).not.toContain('Site tagline')
    expect(html).not.toContain('Sparkle rise')
    expect(html).not.toContain('Soft glow')
    expect(html).toContain('Choose your theme')
    expect(html).not.toContain('Customer Site Looks')
    expect(html).not.toContain('Morganite is locked in for every Sparkle Suite workspace and Amethyst customer site.')
    expect(html).not.toContain('Reference polished customer-site looks')
    expect(html).not.toContain('Recommended first picks')
    expect(html).not.toContain('Full skin gallery')
    expect(html).not.toContain('Site template')
    expect(html).toContain('Loading your available themes…')
    expect(html).not.toContain('Editorial')
    expect(html).not.toContain('Soft Glam')
    expect(html).not.toContain('Sparkle Party')
    expect(html).not.toContain('Maximum')
    expect(html).toContain(
      'Applies only to your public customer-facing site.',
    )
    expect(html).toContain('Available to selected early-access team leaders.')
    expect(html).not.toContain('Show the “Join My Team” recruiting page on your public site')
    expect(html).toContain('Announcement ticker messages')
    expect(html).toContain('Use one announcement per line. Add emojis, then highlight only the words you want to link.')
    expect(html).toContain('Add an emoji')
    expect(html).toContain('Link selected words')
    expect(html).toContain('Highlight the exact words in your announcement first.')
    expect(html).toContain('Paste the destination link')
    expect(source).toContain('linkSelectedTickerWords')
    expect(source).toContain('First highlight the exact words you want customers to click.')
    expect(source).toContain('makeTickerLinksPlainText')
    expect(readFileSync(resolve(process.cwd(), 'app/nic-nac/components/SiteSettingsBody.tsx'), 'utf8')).toContain(
      'Make existing links plain text',
    )
    expect(html).toContain('Your photo')
    expect(html).toContain('Your story')
    expect(html).toContain('Title')
    expect(html).toContain('Paste the story you want customers to read.')
    expect(html).toContain('0 / 1200 characters')
    expect(html).toContain('maxLength="70"')
    expect(html).toContain('maxLength="1200"')
    expect(html).toContain('siteSettingsTextarea')
    expect(html).not.toContain('Write with Nic-Nac')
    expect(html).toContain('Marquee video')
    expect(html).toContain('More to watch')
    expect(html).toContain('Add a video')
    expect(html.match(/Video link or embed/g)).toHaveLength(4)
    expect(html.match(/Video caption \(optional\)/g)).toHaveLength(4)
    expect(html).toContain('maxLength="180"')
    expect(html.match(/Upload photo/g)).toHaveLength(1)
    expect(html).toContain('Watch a Live Reveal sits above About. On a phone her story comes before the photo. Short videos follow.')
    expect(html).toContain('About you')
    expect(html).toContain('Customers see this as the Watch a Live Reveal card, above the About section.')
    expect(html).toContain('Instagram')
    expect(html).toContain('Facebook')
    expect(html).toContain('VIP group or page')
    expect(html).toContain('On site')
    expect(html).toContain('In hero')
    expect(html).toContain('aria-label="Show Facebook on site"')
    expect(html).toContain('aria-label="Show Facebook in hero"')
    expect(html).toContain('Not added yet')
    expect(html).toContain('Customer preview')
    expect(html).not.toContain('Show Facebook VIP button in the landing hero')
    expect(html).toContain('Tap a part of your site to change it')
    expect(html).not.toContain('Preview saved site')
    expect(html).not.toContain('View my site')
    expect(html).not.toContain('Save site settings')
    expect(html).not.toContain('data-testid="site-save-bar"')
    expect(html).not.toContain('Brittany custom media')
  })

  it('renders the About magazine cover from the saved photo, caption, or tagline', () => {
    const photo = 'https://cdn.example.com/sasha-portrait.jpg'
    const withPhoto = getSiteSettingsDraft({
      ...SITE_SETTINGS_READY_STATE.settings,
      displayName: 'Sasha Sample',
      tagline: 'Live jewelry, real sparkle.',
      homepageMediaSlots: [
        { key: 'about_1', caption: 'Come sparkle with me.', imageUrl: photo, videoUrl: '' },
      ],
    })
    const photoHtml = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: { ...SITE_SETTINGS_READY_STATE.settings, ...withPhoto } },
        draft: withPhoto,
      }),
    )
    expect(photoHtml).toContain('data-about-cover="photo"')
    expect(photoHtml).toContain('Meet your host')
    expect(photoHtml).toContain('>Sasha<')
    expect(photoHtml).toContain('Come sparkle with me.')
    expect(photoHtml).toContain(`src="${photo}"`)
    expect(photoHtml).not.toContain('Add your photo')

    const nextPhoto = 'https://cdn.example.com/sasha-new.jpg'
    const nextHtml = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: SITE_SETTINGS_READY_STATE.settings },
        draft: {
          ...withPhoto,
          homepageMediaSlots: withPhoto.homepageMediaSlots?.map((slot) =>
            slot.key === 'about_1' ? { ...slot, imageUrl: nextPhoto, caption: 'New caption' } : slot,
          ),
        },
      }),
    )
    expect(nextHtml).toContain(`src="${nextPhoto}"`)
    expect(nextHtml).toContain('New caption')
    expect(nextHtml).not.toContain(photo)

    const fallback = getSiteSettingsDraft({
      ...SITE_SETTINGS_READY_STATE.settings,
      displayName: 'Sasha Sample',
      tagline: 'Live jewelry, real sparkle.',
      homepageMediaSlots: [{ key: 'about_1', caption: '', imageUrl: '', videoUrl: '' }],
    })
    const fallbackHtml = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: SITE_SETTINGS_READY_STATE.settings },
        draft: fallback,
      }),
    )
    expect(fallbackHtml).toContain('data-about-cover="fallback"')
    expect(fallbackHtml).toContain('>Sasha<')
    expect(fallbackHtml).toContain('Live jewelry, real sparkle.')
    expect(fallbackHtml).toContain('Add your photo')
    expect(fallbackHtml).not.toContain(photo)

    for (const stock of [
      '/dev/sample-portrait.svg',
      'https://sparkle-suite-smoke.vercel.app/amethyst/skins/pie-please/sample-portrait.webp',
    ]) {
      const stockDraft = getSiteSettingsDraft({
        ...SITE_SETTINGS_READY_STATE.settings,
        displayName: 'Sasha Sample',
        tagline: 'Live jewelry, real sparkle.',
        homepageMediaSlots: [
          { key: 'about_1', caption: 'Sasha before a Friday show', imageUrl: stock, videoUrl: '' },
        ],
      })
      const stockHtml = renderToStaticMarkup(
        createElement(SiteSettingsCard, {
          state: { status: 'ready', settings: SITE_SETTINGS_READY_STATE.settings },
          draft: stockDraft,
        }),
      )
      const aboutArt = stockHtml.slice(
        stockHtml.indexOf('data-tile-art="about"'),
        stockHtml.indexOf('data-tile-art="signup"'),
      )
      expect(aboutArt).toContain('data-about-cover="fallback"')
      expect(aboutArt).toContain('Add your photo')
      expect(aboutArt).not.toContain('sample-portrait')
      expect(aboutArt).not.toContain('<img')
    }
  })

  it('renders Brittany custom media controls without removing standard theme controls', () => {
    const settings = {
      ...SITE_SETTINGS_READY_STATE.settings,
      appearancePreset: 'black_diamond' as const,
      homepageMediaSlots: [
        {
          key: 'showcase' as const,
          caption: '',
          imageUrl: '',
          videoUrl: 'https://www.tiktok.com/@brittwithbling/photo/7680907837425388814',
        },
        { key: 'about_1' as const, caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_2' as const, caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_3' as const, caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_4' as const, caption: '', imageUrl: '', videoUrl: '' },
      ],
    }
    const draft = getSiteSettingsDraft(settings, { isBrittWithBling: true })
    expect(
      draft.homepageMediaSlots?.find((slot) => slot.key === 'about_1')
        ?.sectionVisible,
    ).toBe(true)
    const html = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: { status: 'ready', settings },
        draft,
        isBrittWithBling: true,
      }),
    )

    expect(html).toContain('Brittany custom media')
    expect(html).toContain('What is a Bomb Party? showcase video')
    expect(html).toContain('About Brittany portrait')
    expect(html).toContain('Sparkle moment 1')
    expect(html).toContain('Sparkle moment 3')
    expect(html).toContain('Show the About Brittany and Sparkle Moments section')
    expect(html).toContain('Hero and “The Rise of Her” stay managed for this custom site.')
    expect(html).toContain('Choose your theme')
    expect(html).toContain('Loading your available themes…')
    expect(html).toContain('Remove video')
    expect(html).toContain('7602795836380073229')
    expect(html).toContain('https://www.yoursparklesuite.com/britt-with-bling/hero.jpeg')
    expect(html).not.toContain('7680907837425388814')
  })

  it('keeps TikTok share links in the settings draft instead of blocking them before save', () => {
    const shortLink = 'https://www.tiktok.com/t/ZPLAqbfCY/'
    const settings = {
      ...SITE_SETTINGS_READY_STATE.settings,
      homepageMediaSlots: [
        { key: 'showcase' as const, caption: '', imageUrl: '', videoUrl: shortLink },
        { key: 'about_1' as const, caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_2' as const, caption: '', imageUrl: '', videoUrl: '' },
        {
          key: 'about_3' as const,
          caption: '',
          imageUrl: '',
          videoUrl: 'https://vm.tiktok.com/ZPLAqv7hL/',
        },
        { key: 'about_4' as const, caption: '', imageUrl: '', videoUrl: '' },
      ],
    }
    const draft = getSiteSettingsDraft(settings, { isBrittWithBling: true })

    expect(draft.homepageMediaSlots?.find((slot) => slot.key === 'showcase')?.videoUrl).toBe(
      shortLink,
    )
    expect(draft.homepageMediaSlots?.find((slot) => slot.key === 'about_3')?.videoUrl).toBe(
      'https://vm.tiktok.com/ZPLAqv7hL/',
    )

    const html = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: { status: 'ready', settings },
        draft,
        isBrittWithBling: true,
      }),
    )

    expect(html).toContain(shortLink)
    expect(html).toContain('https://vm.tiktok.com/ZPLAqv7hL/')
    expect(html).not.toContain('This link is not a playable public video. Replace it before saving.')
  })

  it('links only the selected ticker words and can recover old whole-message links', () => {
    const tickerText = '✨ I am live now — shop tonight!'
    const selectionStart = tickerText.indexOf('shop tonight')
    const selectionEnd = selectionStart + 'shop tonight'.length

    expect(
      createTickerLinkFromSelection({
        tickerText,
        selectionStart,
        selectionEnd,
        destination: 'https://shop.example.com/drop',
      }),
    ).toBe('✨ I am live now — [shop tonight](https://shop.example.com/drop)!')
    expect(
      createTickerLinkFromSelection({
        tickerText,
        selectionStart,
        selectionEnd,
        destination: 'javascript:alert(1)',
      }),
    ).toBeNull()
    expect(
      makeTickerLinksPlainText(
        '[Shop the live drop](https://shop.example.com/drop)\n✨ New reveals tonight',
      ),
    ).toBe('Shop the live drop\n✨ New reveals tonight')
  })

  it('keeps the portrait beside one desktop stack containing all four video controls', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/SiteSettingsBody.tsx'),
      'utf8',
    ) + readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/HomepageMediaSlot.tsx'),
      'utf8',
    )
    const css = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.module.css'),
      'utf8',
    )

    expect(source).toContain('styles.homepagePortraitMediaCard')
    expect(source).toContain('styles.homepageVideoMediaCard')
    expect(source).toMatch(/<div className=\{styles\.homepageMediaGrid\}>\s*\{!draft\.allSourcesEnabled && <aside className=\{styles\.homepageMediaHelp\}/)
    expect(source).not.toContain('<details className={styles.homepageMediaHelp}>')
    expect(css).toContain('grid-template-rows: repeat(5, auto)')
    expect(css).toMatch(/\.homepagePortraitMediaCard\s*\{[\s\S]*?grid-row:\s*1\s*\/\s*span 5;/)
    expect(css).toMatch(/\.homepageVideoMediaCard\s*\{[\s\S]*?grid-column:\s*2;/)
    expect(css).toMatch(/\.homepageMediaHelp\s*\{[\s\S]*?grid-column:\s*2;/)
  })

  it('shows the Site Settings header save action without auto-save copy', () => {
    const html = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: SITE_SETTINGS_READY_STATE,
        draft: {
          ...SITE_SETTINGS_READY_STATE.settings,
          tagline: 'Fresh draft tagline',
        },
        actionState: { pending: false, error: null, helperMessage: null },
        hasUnsavedChanges: true,
        changes: ['Footer tagline'],
        publicSiteUrl: 'https://www.example.com',
        onSave: () => undefined,
      }),
    )

    expect(html).toContain('Everything saves on its own as you go.')
    expect(html).toContain('All changes saved')
    expect(html).toContain('Footer tagline')
    expect(html).not.toContain('Preview saved site')
    expect(html).not.toContain('Save &amp; publish')
    expect(html).not.toContain('Save site settings')
  })

  it('derives manual site settings save status text', () => {
    expect(
      getSiteSettingsManualSaveStatusText({
        settings: SITE_SETTINGS_READY_STATE.settings,
        draft: SITE_SETTINGS_READY_STATE.settings,
        actionState: { pending: false, error: null, helperMessage: null },
      }),
    ).toBe('No unsaved changes.')
    expect(
      hasSiteSettingsUnsavedChanges({
        settings: SITE_SETTINGS_READY_STATE.settings,
        draft: {
          ...SITE_SETTINGS_READY_STATE.settings,
          tagline: 'Fresh draft tagline',
        },
      }),
    ).toBe(true)
    expect(
      getSiteSettingsManualSaveStatusText({
        settings: SITE_SETTINGS_READY_STATE.settings,
        draft: {
          ...SITE_SETTINGS_READY_STATE.settings,
          tagline: 'Fresh draft tagline',
        },
        actionState: { pending: false, error: null, helperMessage: null },
      }),
    ).toBe('Unsaved changes.')
    expect(
      getSiteSettingsManualSaveStatusText({
        settings: SITE_SETTINGS_READY_STATE.settings,
        draft: SITE_SETTINGS_READY_STATE.settings,
        actionState: { pending: true, error: null, helperMessage: null },
      }),
    ).toBe('Saving changes...')
    expect(
      getSiteSettingsManualSaveStatusText({
        settings: SITE_SETTINGS_READY_STATE.settings,
        draft: SITE_SETTINGS_READY_STATE.settings,
        actionState: {
          pending: false,
          error: 'Unable to save settings.',
          helperMessage: null,
        },
      }),
    ).toBe('Changes need attention.')
  })

  it('renders the manual Site Settings save action only on the Site Settings screen', () => {
    const previousWindow = globalThis.window
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { search: '?section=site-settings' } },
    })

    try {
      const html = renderToStaticMarkup(
        createElement(DashboardPlaceholder, {
          reviewWorkspaceMode: true,
          initialSiteSettings: SITE_SETTINGS_READY_STATE.settings,
          repIdOverride: 'rep-1',
          publicSiteSlugOverride: 'sparkle-test',
          liveQueueSyncCodeOverride: 'LCH-5032',
        }),
      )

      expect(html).toContain('Tap a part of your site to change it')
      expect(html).not.toContain('Preview saved site')
      expect(html).not.toContain('View my site ↗')
      expect(html).toContain('yoursparklesuite.com/sparkle-test')
      expect(html).not.toContain('Save site settings')
      expect(html).not.toContain('data-testid="site-save-bar"')
      expect(html).toContain('All changes saved')
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: previousWindow,
      })
    }
  })

  it('keeps the manual save action inside Site Settings and strips out auto-save wiring', () => {
    const styles = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.module.css',
      ),
      'utf8',
    )
    const source = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.tsx',
      ),
      'utf8',
    )

    expect(styles).not.toContain('.workspaceSaveDock')
    expect(styles).toContain('.siteSavePill')
    expect(styles).not.toContain('.siteSettingsSaveBar')
    expect(source).toContain('autosaveTimerRef')
    expect(source).toContain('function runSiteAutosave()')
    expect(source).toContain('function undoLastSiteChange()')
    expect(source).not.toContain('<SiteSaveBar')
    expect(source).not.toContain('Save site settings')
  })

  it('routes active account billing to Stripe without duplicating billing details', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: ACCOUNT_BILLING_READY_STATE,
        statusMessage: 'Opened Stripe billing portal.',
      }),
    )

    expect(html).toContain('Billing, payment methods, invoices, and cancellations are managed in Stripe.')
    expect(html).toContain('Account')
    expect(html).toContain('Active')
    expect(html).toContain('Stripe Billing and Payments')
    expect(html).not.toContain('Scheduled to end')
    expect(html).not.toContain('visa ending in 4242')
    expect(html).not.toContain('Expires 12/2028')
    expect(html).not.toContain('Billing history')
    expect(html).not.toContain('$99.00')
    expect(html).not.toContain('Manage billing and cancel')
    expect(html).toContain('Opened Stripe billing portal.')
  })

  it('renders the referral program card with code, link, and status counts', () => {
    const html = renderToStaticMarkup(
      createElement(ReferralProgramCard, {
        referral: ACCOUNT_BILLING_READY_STATE.summary.referral,
      }),
    )

    expect(html).toContain('Referral program')
    expect(html).toContain('SS-K7M4Q9')
    expect(html).toContain('https://sparkle-suite.example/start?ref=SS-K7M4Q9')
    expect(html).toContain('2 pending')
    expect(html).toContain('1 earned')
    expect(html).toContain('3 credited')
    expect(html).toContain('Copy code')
    expect(html).toContain('Copy link')
  })

  it('renders terms acceptance before subscription checkout can start', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            paymentMethod: null,
            invoices: [],
            canStartSubscription: true,
            canManageBilling: true,
          },
        },
        agreementAccepted: false,
      }),
    )

    expect(html).toContain('$49.99 monthly plan - no setup fee. Cancel anytime.')
    expect(html).toContain('Before checkout')
    expect(html).toContain('Review your Sparkle Suite plan')
    expect(html).toContain('First month: $49.99 before taxes or Stripe-calculated extras.')
    expect(html).toContain('This payment is the first month. The monthly plan starts when it goes through.')
    expect(html).toContain('$49.99/month after the first checkout until cancelled.')
    expect(html).toContain('Cancel anytime from billing.')
    expect(html).toContain('After checkout unlocks')
    expect(html).toContain('Customer-facing site')
    expect(html).toContain('Dance Floor / dance floor')
    expect(html).toContain('Checkout alone does not send customer texts')
    expect(html).toContain(
      'Review the Sparkle Suite Terms and Conditions (optional).',
    )
    expect(html).toContain('Read Terms and Conditions')
    expect(html).toContain(
      'I understand the charge at checkout, the monthly renewal, and the cancel policy',
    )
    expect(html).toContain('I accept the Sparkle Suite Terms and Conditions.')
    expect(html).toContain('_termsLink_')
    expect(html).toContain(
      'href="/terms-and-conditions?returnTo=%2Fnic-nac%3Fsection%3Daccount"',
    )
    expect(html).not.toContain('target="_blank"')
    expect(html).toContain('Stripe Billing and Payments')
    expect(html).not.toContain('Manage billing and cancel')
    expect(html).toContain('disabled=""')
  })

  it('shows real account billing status while disabling payment mutations in support mode', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            canStartSubscription: true,
            canManageBilling: true,
          },
        },
        agreementAccepted: true,
        mutationsDisabled: true,
      }),
    )

    expect(html).toContain('Review your Sparkle Suite plan')
    expect(html).toContain('Stripe Billing and Payments')
    expect(html.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('shows the same permanent price for a founding rep', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            canStartSubscription: true,
            canManageBilling: true,
            pricing: {
              tier: 'founder',
              founderSequence: 1,
              setupFeeCents: 0,
              monthlyAmountCents: 4999,
              founderRateMonths: null,
              standardMonthlyAmountCents: 4999,
            },
          },
        },
      }),
    )

    expect(html).not.toContain('Founding rep #1')
    expect(html).toContain('First month: $49.99 before taxes or Stripe-calculated extras.')
    expect(html).toContain('$49.99/month after the first checkout until cancelled.')
    expect(html).not.toMatch(/Month 13|\$74\.99|\$99\.98/)
    expect(html).toContain('At checkout')
    expect(html).not.toContain('Due today')
  })

  it('shows monthly checkout for an unlocked internal no-Stripe entitlement', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: {
              status: 'active',
              planType: 'monthly',
              currentPeriodEnd: '2026-09-21T23:00:00.000Z',
              cancelAtPeriodEnd: false,
              cancelledAt: null,
              livemode: false,
            },
            paymentMethod: null,
            invoices: [],
            canStartSubscription: true,
            canManageBilling: false,
            pricing: {
              tier: 'founder',
              founderSequence: 2,
              setupFeeCents: 0,
              monthlyAmountCents: 4999,
              founderRateMonths: null,
              standardMonthlyAmountCents: 4999,
            },
          },
        },
        agreementAccepted: true,
      }),
    )

    expect(html).toContain('Billing not started')
    expect(html).toContain('Start Stripe checkout to pay your first month.')
    expect(html).toContain('First month: $49.99 before taxes or Stripe-calculated extras.')
    expect(html).toContain('Your workspace is already unlocked.')
    expect(html).toContain('You do not need a Stripe merchant login.')
    expect(html).toContain('Stripe Billing and Payments')
    expect(html).not.toContain('$39/month grandfathered plan')
  })

  it('renders Brianna\'s grandfathered Stripe link without the standard build-fee checkout', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            grandfatheredCheckout: {
              href: 'https://buy.stripe.com/eVq00l4TT7Xu0nX7sod7q02?client_reference_id=2b5a27c5-9c05-4014-8d0b-754e19815bf6',
              monthlyAmountCents: 3900,
              buildFeeCents: 0,
            },
          },
        },
      }),
    )

    expect(html).toContain('$39/month grandfathered plan - no setup fee')
    expect(html).toContain('Grandfathered Sparkle Suite membership')
    expect(html).toContain('$39.00 per month with no setup fee')
    expect(html).toContain('eVq00l4TT7Xu0nX7sod7q02')
    expect(html).not.toContain('Setup fee + monthly plan')
    expect(html).not.toContain('Payment method')
    expect(html).not.toContain('Billing history')
    expect(html).not.toContain('No card on file yet.')
    expect(html).not.toContain('Renews through')
  })

  it('shows captions only for the About portrait photo', () => {
    const html = renderToStaticMarkup(
      createElement(SiteSettingsCard, {
        state: SITE_SETTINGS_READY_STATE,
        draft: {
          ...SITE_SETTINGS_READY_STATE.settings,
          homepageMediaSlots: [
            { key: 'showcase', caption: '', imageUrl: '', videoUrl: '' },
            {
              key: 'about_1',
              caption: '',
              imageUrl: '',
              videoUrl: '',
            },
            {
              key: 'about_2',
              caption: '',
              imageUrl: '',
              videoUrl: 'https://www.tiktok.com/@sparkle/video/7412345678901234567',
            },
          ],
        },
        actionState: { pending: false, error: null, helperMessage: null },
        hasUnsavedChanges: true,
        statusMessage: 'Unsaved changes.',
      }),
    )

    expect(html).toContain('Photo caption')
    expect(html.match(/Photo caption<\/span>/g)).toHaveLength(1)
  })

  it('shows that the workspace opens after the first payment goes through', () => {
    const activeHtml = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            paymentMethod: null,
            invoices: [],
            workspaceAccess: {
              hasFullAccess: true,
              source: 'trial',
              status: 'trial_active',
              subscriptionStatus: null,
              trialStartsAt: '2026-08-02T14:00:00.000Z',
              trialEndsAt: '2026-08-07T14:00:00.000Z',
            },
            canStartSubscription: true,
            canManageBilling: false,
          },
        },
      }),
    )
    const expiredHtml = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            workspaceAccess: {
              hasFullAccess: false,
              source: 'none',
              status: 'trial_expired',
              subscriptionStatus: null,
              trialStartsAt: '2026-08-02T14:00:00.000Z',
              trialEndsAt: '2026-08-07T14:00:00.000Z',
            },
            canStartSubscription: true,
            canManageBilling: false,
          },
        },
      }),
    )

    expect(activeHtml).toContain('Not active yet')
    expect(activeHtml).toContain('The workspace opens after the first payment goes through.')
    expect(activeHtml).not.toMatch(/5-day|five-day|trial/i)
    expect(expiredHtml).toContain('Not active yet')
    expect(expiredHtml).toContain('The workspace opens after the first payment goes through.')
    expect(expiredHtml).not.toMatch(/5-day|five-day|trial/i)
  })

  it('hides empty billing admin states during unpaid checkout review', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            subscription: null,
            paymentMethod: null,
            invoices: [],
            canStartSubscription: true,
            canManageBilling: true,
          },
        },
        agreementAccepted: false,
      }),
    )

    expect(html).toContain('Review your Sparkle Suite plan')
    expect(html).not.toContain('Subscription</span>')
    expect(html).not.toContain('Payment method')
    expect(html).not.toContain('Billing history')
    expect(html).not.toContain('No card on file yet.')
    expect(html).not.toContain('Billing history will appear after your first Stripe invoice.')
  })

  it('does not render first-run checklist rows from the unlocked dashboard', () => {
    const html = renderToStaticMarkup(createElement(DashboardPlaceholder))

    expect(html).not.toContain('Locked until checkout')
    expect(html).not.toContain('Ready after checkout')
    expect(html).not.toContain('Continue in Site Settings')
    expect(html).not.toContain('After checkout')
    expect(html).toContain('Hi there, how can I help you today?')
  })

  it('keeps customer site looks in Site Settings instead of Help & Resources', () => {
    const html = renderToStaticMarkup(
      createElement(DashboardPlaceholder, { initialSectionOverride: 'help-resources' }),
    )

    expect(html).toContain('Help &amp; Resources')
    expect(html).not.toContain('Choose your look')
    expect(html).not.toContain('Customer Site Looks')
    expect(html).not.toContain('Full skin gallery')
    expect(html).not.toContain('Classic Sparkle')
    expect(html).not.toContain('Guided first-start')
    expect(html).not.toContain('after checkout')
    expect(html).not.toContain('Ready after checkout')
  })

  it('renders local test buyer checkout pricing when the billing summary is in test mode', () => {
    const html = renderToStaticMarkup(
      createElement(AccountBillingCard, {
        state: {
          status: 'ready',
          summary: {
            ...ACCOUNT_BILLING_READY_STATE.summary,
            checkoutMode: 'test_buyer',
            subscription: null,
            paymentMethod: null,
            invoices: [],
            canStartSubscription: true,
            canManageBilling: false,
          },
        },
        agreementAccepted: false,
      }),
    )

    expect(html).toContain('50 cents in Stripe test mode. No real money moves.')
    expect(html).toContain(
      'Use this local-only path to feel the buyer flow before real checkout is turned on.',
    )
    expect(html).toContain(
      '50 cents per month in Stripe test mode until cancelled.',
    )
  })

  it('syncs Stripe billing when returning from subscription checkout', () => {
    const source = readFileSync(
      resolve(
        process.cwd(),
        'app/nic-nac/components/DashboardPlaceholder.tsx',
      ),
      'utf8',
    )

    expect(source).toContain("params.get('billing') !== 'subscription-success'")
    expect(source).toContain("params.get('session_id')?.trim()")
    expect(source).toContain("fetch('/api/stripe/sync'")
    expect(source).toContain('body: JSON.stringify({ sessionId })')
    expect(source).toContain('await loadAccountBilling()')
  })

  it('keeps customer-facing skin selection separate from workspace skin state', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/DashboardPlaceholder.tsx'),
      'utf8',
    )

    const studio = readFileSync(
      resolve(process.cwd(), 'app/nic-nac/components/ThemeStudio.tsx'),
      'utf8',
    )
    expect(studio).toContain('Choose your theme')
    expect(studio).toContain('type="radio"')
    expect(studio).toContain('SitePreviewFrame')
    expect(source).toContain('<ThemeStudio')
    expect(source).toContain('WORKSPACE_APPEARANCE_PRESET')
    expect(source).toContain('useAvailableAmethystSkinCards')
    expect(source).not.toContain('Full skin gallery')
    expect(source).not.toContain('getAmethystSkinDropdownLabel')
    expect(source).toContain('normalizeAmethystAppearancePreset')
  })

  it('calculates show and monthly take-home estimates from manual inputs', () => {
    const result = calculateBusinessCalculator({
      averageShowSales: 1200,
      commissionRate: 25,
      showsPerMonth: 8,
      perShowExpenses: 30,
      monthlyExpenses: 150,
      monthlyProfitGoal: 2500,
    })

    expect(result.grossSalesPerMonth).toBe(9600)
    expect(result.takeHomePerShowBeforeMonthlyExpenses).toBe(270)
    expect(result.estimatedMonthlyTakeHome).toBe(2010)
    expect(result.salesNeededPerMonthForGoal).toBe(11560)
    expect(result.salesNeededPerShowForGoal).toBe(1445)
    expect(result.estimatedMarginPercent).toBe(20.94)
  })

  it('calculates a single show take-home estimate', () => {
    const result = calculateSingleShowCalculator({
      showSales: 1600,
      commissionRate: 25,
      showExpenses: 45,
    })

    expect(result.grossCommission).toBe(400)
    expect(result.estimatedShowTakeHome).toBe(355)
    expect(result.expenseImpactPercent).toBe(11.25)
    expect(result.estimatedMarginPercent).toBe(22.19)
  })

  it('renders the business calculator with inputs and strategic outputs', () => {
    const html = renderToStaticMarkup(createElement(BusinessCalculatorCard))

    expect(html).toContain('Business Calculator')
    expect(html).toContain('Monthly Planner')
    expect(html).toContain('Single Show')
    expect(html).toContain('Average show sales')
    expect(html).toContain('Shows per month')
    expect(html).toContain('Estimated monthly take-home')
    expect(html).toContain('Sales needed per show')
  })

  it('keeps Wispr Flow as its own tool and shows Coming Soon in the tools pane', () => {
    const labels = getWorkspaceToolSections({
      includeRecipes: true,
      includeCardQr: true,
    }).map((section) => section.label)
    expect(labels).toEqual([
      'My Website',
      'Account',
      'Business Calculator',
      'Customer List',
      'Jewelry Library',
      'Live Lineup',
      'Message Center',
      'QR codes, QR flyers, business cards',
      'Recipes',
      'Resources & Help',
      'Team Management',
      'Wispr Flow',
    ])
    expect(labels).not.toContain('Business Tools')
    expect(labels).not.toContain('Business Cards')

    const wispr = renderToStaticMarkup(createElement(WisprFlowCard))
    expect(wispr).toContain('Wispr Flow')
    expect(wispr).toContain('https://wisprflow.ai/r?LOUIS20696')
    expect(wispr).toContain('Talk to Nic-Nac without typing during a live show')
    expect(wispr).toContain('Open Louis&#x27;s Wispr Flow invite')
    expect(wispr).not.toContain('Business Tools')
    expect(wispr).not.toContain('Business Cards')
    expect(wispr).not.toContain('Monthly Planner')
    expect(wispr).not.toContain('Average show sales')

    const soon = renderToStaticMarkup(
      createElement(ToolsComingSoonPanel, { title: 'Business Calculator' }),
    )
    expect(soon).toContain('Coming Soon')
    expect(soon).toContain('Business Calculator')
    expect(soon).not.toContain('Average show sales')

    const hub = renderToStaticMarkup(
      createElement(
        ToolsHub,
        {
          tools: getWorkspaceToolSections({
            includeRecipes: false,
            includeCardQr: false,
          }),
          activeKey: 'wispr-flow',
          onSelect: () => undefined,
        },
        createElement('div', null, 'Wispr body'),
      ),
    )
    expect(hub).toContain('aria-current="page"')
    expect(hub).toContain('Wispr body')
    expect(hub).toContain('>Tools<')
    expect(hub).not.toContain('Business Tools')
    expect(hub).not.toContain('>Recipes<')
    expect(hub.indexOf('>Dashboard<')).toBeGreaterThan(-1)
    expect(hub.indexOf('>Dashboard<')).toBeLessThan(hub.indexOf('>My Website<'))
    expect(hub.indexOf('>My Website<')).toBeLessThan(hub.indexOf('>Account<'))
    expect(toolsHubButtonMarkup(hub, 'Dashboard')).not.toContain('aria-current="page"')
    expect(toolsHubButtonMarkup(hub, 'Wispr Flow')).toContain('aria-current="page"')
  })

  it('selects Dashboard as the first tools-list item only while the dashboard is showing', () => {
    const tools = getWorkspaceToolSections({
      includeRecipes: true,
      includeCardQr: true,
    })
    expect(tools.map((section) => section.label)).not.toContain('Dashboard')

    const dashboard = renderToStaticMarkup(
      createElement(ToolsHub, {
        tools,
        activeKey: 'more',
        onSelect: () => undefined,
        reviewMode: true,
      }),
    )
    expect(dashboard.indexOf('>Dashboard<')).toBeLessThan(dashboard.indexOf('>My Website<'))
    expect(dashboard.indexOf('>My Website<')).toBeLessThan(dashboard.indexOf('>Account<'))
    expect(toolsHubButtonMarkup(dashboard, 'Dashboard')).toContain('aria-current="page"')
    expect(toolsHubButtonMarkup(dashboard, 'Dashboard')).not.toContain('Coming Soon')
    expect(toolsHubButtonMarkup(dashboard, 'Account')).not.toContain('aria-current="page"')
    expect(dashboard).toContain('Shows')

    const account = renderToStaticMarkup(
      createElement(
        ToolsHub,
        {
          tools,
          activeKey: 'account',
          onSelect: () => undefined,
        },
        createElement('div', null, 'Account body'),
      ),
    )
    expect(account.indexOf('>Dashboard<')).toBeLessThan(account.indexOf('>Account<'))
    expect(toolsHubButtonMarkup(account, 'Dashboard')).not.toContain('aria-current="page"')
    expect(toolsHubButtonMarkup(account, 'Account')).toContain('aria-current="page"')
    expect(account).toContain('Account body')
    expect(account).not.toContain('>Shows<')
  })

  it('renders a plain-English Live Lineup 2.0 setup and verification guide', () => {
    const html = renderToStaticMarkup(
      createElement(LiveQueueTool, {
        liveQueueSyncCode: 'MHF-9446',
        customerSiteHref:
          '/amethyst/Homepage.html?c=ac3e643a-6ccf-4400-8230-662f63a07f3e',
        onOpenHelp: () => {},
      }),
    )

    expect(html).toContain('Live Lineup')
    expect(html).toContain('Install the Chrome extension')
    expect(html).toContain(
      'https://chromewebstore.google.com/detail/sparkle-suite-live-queue/kmodgfffflplfdlkkhadgimmobplhoih',
    )
    expect(html).toContain('https://myoffice.bombparty.com/live-party-orders')
    expect(html).toContain('MacBook')
    expect(html).toContain('Windows laptop')
    expect(html).toContain('Enter your Live Lineup code')
    expect(html).toContain('MHF-9446')
    expect(html).not.toContain('Create private connection key')
    expect(html).toContain('Copy code')
    expect(html).toContain('Confirm the green Connected + Updating light')
    expect(html).toContain('finds your parties automatically')
    expect(html).not.toContain('Review / select source')
    expect(html).not.toContain('Save code')
    expect(html).not.toContain('party IDs are selected')
    expect(html).toContain('Set it up step by step')
    expect(html).toContain('Make sure everything is working')
    expect(html).toContain('How Live Lineup works')
    expect(html).toContain('oldest unrevealed customer first')
    expect(html).toContain('Open customer site')
    expect(html).toContain('Open Help &amp; Resources')
    expect(html).not.toContain('Recover from a private archive')
    expect(html).not.toContain('Legacy installed extension reference')
    expect(html).not.toContain('Show controls manage deliberate new shows')
  })

  it('keeps connection mutation controls out of read-only support mode', () => {
    const html = renderToStaticMarkup(
      createElement(LiveQueueTool, {
        liveLineupReadOnly: true,
        customerSiteHref: null,
        onOpenHelp: () => {},
      }),
    )

    expect(html).toContain('Set it up step by step')
    expect(html).not.toContain('Create private connection key')
    expect(html).toContain('Saved connection recovery')
    expect(html).toContain('Refresh connections')
    expect(html).toContain('Keep using your assigned Live Lineup code')
  })

  it('formats wallet amounts and estimated texts for display', () => {
    expect(formatWalletAmount(25000)).toBe('$25.00')
    expect(formatWalletAmount(9)).toBe('$0.009')
    expect(getEstimatedTextsRemaining(24991)).toBe(2776)
  })

  it('derives wallet load options and banner messages from wallet state', () => {
    expect(getWalletLoadOptions(WALLET_READY_STATE.summary)).toEqual([
      { amountCents: 2500, label: 'Load $25' },
      { amountCents: 5000, label: 'Load $50' },
      { amountCents: 10000, label: 'Load $100' },
    ])
    expect(getWalletBannerMessage('wallet=success')).toBe(
      'Wallet load completed. Your balance will refresh in a moment.',
    )
    expect(getWalletBannerMessage('wallet=cancelled')).toBe(
      'Wallet load was cancelled.',
    )
    expect(getWalletBannerMessage('foo=bar')).toBe(null)
  })

  it('derives auto-recharge form defaults and safe option lists from wallet state', () => {
    expect(getAutoRechargeDraft(WALLET_READY_STATE.summary)).toEqual({
      enabled: true,
      thresholdCents: 500,
      amountCents: 2500,
    })

    expect(getAutoRechargeThresholdOptions(WALLET_READY_STATE.summary)).toEqual([
      { amountCents: 500, label: 'Recharge below $5' },
      { amountCents: 1000, label: 'Recharge below $10' },
      { amountCents: 1500, label: 'Recharge below $15' },
      { amountCents: 2000, label: 'Recharge below $20' },
    ])

    expect(getAutoRechargeAmountOptions(WALLET_READY_STATE.summary, 500)).toEqual([
      { amountCents: 2500, label: 'Reload $25' },
      { amountCents: 5000, label: 'Reload $50' },
      { amountCents: 10000, label: 'Reload $100' },
    ])
  })

  it('renders the show calendar card with a month grid and event summaries', () => {
    const html = renderToStaticMarkup(
      createElement(ShowCalendarCard, {
        state: CALENDAR_READY_STATE,
        readOnly: true,
        referenceDate: new Date('2026-05-10T12:00:00.000Z'),
      }),
    )

    expect(html).toContain('Upcoming')
    expect(html).toContain('May 2026')
    expect(html).toContain('You can view shows in this read-only session.')
    expect(html).toContain('Thursday reveal')
    expect(html).toContain('Sunday party')
    expect(html).toContain('aria-label="Previous month"')
    expect(html).toContain('aria-label="Current month"')
    expect(html).toContain('aria-label="Next month"')
    expect(html).toContain('<dt>Cancelled</dt><dd>0</dd>')
    expect(html).toContain('<dt>Completed</dt><dd>1</dd>')
    expect(html).toContain('<dt>Completed all-time</dt><dd>1</dd>')
    expect(html).toContain('Launch party')
    expect(html).toContain('Recurring')
    expect(html).toContain('aria-label="Thursday reveal, Scheduled,')
    expect(html).toContain('aria-label="Sunday party, Scheduled,')
  })

  it('builds complete show detail rows for the calendar event dialog', () => {
    const details = getCalendarEventDetailGroups({
      id: 'show-july-4',
      repId: 'rep-1',
      platform: 'TikTok',
      eventTime: '2026-07-05T00:00:00.000Z',
      timeZone: 'America/New_York',
      durationMinutes: 180,
      title: 'Fireworks Fizzing',
      description: null,
      discountCodes: [
        { code: 'fire15', description: '15% off entire cart' },
        { code: 'sparkle3', description: 'free shipping on 3 items' },
      ],
      featuredCollections: ['July Bday', 'Summer Stack'],
      isRecurring: false,
      recurrenceGroupId: null,
      recurrenceRule: null,
      status: 'scheduled' as const,
      createdAt: '2026-07-03T10:00:00.000Z',
      updatedAt: '2026-07-03T10:00:00.000Z',
    })

    expect(details).toContainEqual({ label: 'Title', value: 'Fireworks Fizzing' })
    expect(details).toContainEqual({ label: 'Platform', value: 'TikTok' })
    expect(details).toContainEqual({
      label: 'Date and time',
      value: 'Jul 4 at 8:00 PM EDT',
    })
    expect(details).toContainEqual({ label: 'End time', value: '11:00 PM EDT' })
    expect(details).toContainEqual({ label: 'Duration', value: '3 hours' })
    expect(details).toContainEqual({ label: 'Recurrence', value: 'One-time show' })
    expect(details).toContainEqual({
      label: 'Discount codes',
      items: ['fire15: 15% off entire cart', 'sparkle3: free shipping on 3 items'],
    })
    expect(details).toContainEqual({
      label: 'Featured collections',
      items: ['July Bday', 'Summer Stack'],
    })
    expect(details).toContainEqual({ label: 'Description', value: 'No description' })
  })

  it('renders rep calendar event times in the event timezone instead of UTC', () => {
    const html = renderToStaticMarkup(
      createElement(ShowCalendarCard, {
        state: {
          status: 'ready',
          summary: {
            upcomingEvents: [
              {
                id: 'show-eastern',
                repId: 'rep-1',
                platform: 'TikTok Live',
                eventTime: '2026-06-07T00:00:00.000Z',
                timeZone: 'America/New_York',
                durationMinutes: 60,
                title: 'Eastern smoke show',
                description: null,
                discountCodes: [],
                featuredCollections: null,
                isRecurring: false,
                recurrenceGroupId: null,
                recurrenceRule: null,
                status: 'scheduled' as const,
                createdAt: '2026-06-01T10:00:00.000Z',
                updatedAt: '2026-06-01T10:00:00.000Z',
              },
            ],
            recentEvents: [],
          },
        },
        referenceDate: new Date('2026-06-10T12:00:00.000Z'),
      }),
    )

    expect(html).toContain('Eastern smoke show')
    expect(html).toContain('8:00 PM')
    expect(html).toMatch(/EDT|Eastern/)
  })

  it('renders past-grace shows muted and labeled Past before and after completion', () => {
    const show = CALENDAR_READY_STATE.summary.upcomingEvents[0]
    const recentShow = CALENDAR_READY_STATE.summary.recentEvents[0]
    const html = renderToStaticMarkup(
      createElement(ShowCalendarCard, {
        state: {
          status: 'ready',
          summary: {
            upcomingEvents: [
              {
                ...show,
                id: 'show-live',
                title: 'Live tray sale',
                status: 'live' as const,
              },
              {
                ...show,
                id: 'show-scheduled',
                title: 'Scheduled sparkle drop',
                status: 'scheduled' as const,
                isRecurring: false,
              },
            ],
            recentEvents: [
              {
                ...recentShow,
                id: 'show-completed',
                title: 'Past completed show',
                status: 'completed' as const,
              },
              {
                ...recentShow,
                id: 'show-cancelled',
                title: 'Cancelled tray sale',
                status: 'cancelled' as const,
              },
              { ...recentShow, id: 'show-past', title: 'Past scheduled show', status: 'scheduled' as const },
              {
                ...recentShow,
                id: 'show-grace',
                title: 'Just ended show',
                eventTime: '2026-05-10T10:55:00.000Z',
                status: 'scheduled' as const,
              },
            ],
          },
        },
        referenceDate: new Date('2026-05-10T12:00:00.000Z'),
      }),
    )

    expect(html).toContain('Live now')
    expect(html).toContain('Scheduled')
    expect(html).toContain('Completed')
    expect(html).toContain('Cancelled')
    expect(html).toMatch(/data-tone="past" aria-label="Past scheduled show, Past,[^>]*>.*?<small>Past<\/small>/)
    expect(html).toMatch(/data-tone="past" aria-label="Past completed show, Past,[^>]*>.*?<small>Past<\/small>/)
    expect(html).toContain('data-tone="scheduled" aria-label="Just ended show, Scheduled,')
  })

  it('builds a six-row calendar grid anchored to the reference month', () => {
    const cells = buildShowCalendarCells(
      CALENDAR_READY_STATE.summary.upcomingEvents,
      new Date('2026-05-10T12:00:00.000Z'),
    )

    expect(cells).toHaveLength(42)
    expect(cells[0].isoDate).toBe('2026-04-26')
    expect(cells[35].isoDate).toBe('2026-05-31')
    expect(cells[41].isoDate).toBe('2026-06-06')
    expect(cells.find((cell) => cell.isoDate === '2026-05-15')?.events).toHaveLength(1)
  })

  it.each(['2027-01', '2027-05'])('shows all days in the six-row month %s', (month) => {
    const cells = buildShowCalendarCells([], new Date(`${month}-15T12:00:00Z`))
    expect(cells).toHaveLength(42)
    expect(cells.filter((cell) => cell.isCurrentMonth)).toHaveLength(31)
    expect(cells.findIndex((cell) => cell.isoDate === `${month}-31`)).toBeGreaterThanOrEqual(35)
  })

  it('can render recently wrapped shows on the visible month grid', () => {
    const cells = buildShowCalendarCells(
      CALENDAR_READY_STATE.summary.recentEvents,
      new Date('2026-05-10T12:00:00.000Z'),
    )

    expect(cells.find((cell) => cell.isoDate === '2026-05-05')?.events).toHaveLength(1)
  })

  it('splits completed and cancelled within the month and excludes scheduled shows past grace from both', () => {
    expect(
      getShowCalendarMetrics(
        [
          ...CALENDAR_READY_STATE.summary.upcomingEvents,
          ...CALENDAR_READY_STATE.summary.recentEvents,
          { ...CALENDAR_READY_STATE.summary.recentEvents[0], status: 'cancelled' },
          { ...CALENDAR_READY_STATE.summary.recentEvents[0], status: 'scheduled' },
          { ...CALENDAR_READY_STATE.summary.recentEvents[0], eventTime: '2026-05-01T02:00:00Z' },
          { ...CALENDAR_READY_STATE.summary.upcomingEvents[0], eventTime: '2026-06-01T19:00:00Z' },
        ],
        '2026-05',
        'America/New_York',
      ),
    ).toEqual({
      thisMonthCount: 5,
      recurringCount: 1,
      completedCount: 1,
      cancelledCount: 1,
    })
  })
})
