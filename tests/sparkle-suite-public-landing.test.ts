import { createElement } from 'react'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { metadata } from '@/app/page'
import nextConfig from '@/next.config'
import { NextRequest } from 'next/server'
import { getRedirectUrl } from 'next/experimental/testing/server'
import { proxy } from '@/proxy'
import { SparkleSuitePublicLanding } from '@/app/_components/sparkle-suite-public-landing'
import { sparkleSuitePublicLandingSafety } from '@/lib/sparkle-suite/public-landing-content'
import { portfolioMotion } from '@/lib/sparkle-suite/portfolio-motion'
import { communityThemeMotion } from '@/lib/sparkle-suite/community-theme-motion'

const renderLanding = () => renderToStaticMarkup(createElement(SparkleSuitePublicLanding))
const publicAssetPath = (src: string) => join(process.cwd(), 'public', ...src.split('/').filter(Boolean))

describe('Sparkle Suite public landing page', () => {
  it('puts product proof, founder, and Watch before pricing and answers', () => {
    const html = renderLanding()
    let previous = -1
    for (const section of ['id="main-content"', 'id="customer-site-proof"', 'id="workspace-proof"', 'id="founder-title"', 'id="watch"', 'id="pricing"', 'id="questions"']) {
      const index = html.indexOf(section)
      expect(index).toBeGreaterThan(previous)
      previous = index
    }
    expect(html).toContain('Your brand.')
    expect(html).toContain('Your show.')
    expect(html).toContain('A setup that <em>shines.</em>')
    expect(html).toContain('href="/prelaunch#waitlist"')
    expect(html).toContain('Join the build queue')
    expect(html).toContain('No payment when you join the queue')
    expect(html).toContain('30-minute call')
    expect(html).toContain('I’ll email you to book a quick 30-minute call. No payment when you join the queue.')
    expect(html).toContain('Email and SMS updates for your customers are coming soon, included on every plan.')
    expect(html).toContain('aria-label="Included in Sparkle Suite"')
    expect(html).toContain('Dance Floor')
    expect(html).toContain('Live Lineup')
    expect(html.match(/<details>/g)).toHaveLength(2)
    expect(html).toContain('Read all FAQs')
  })

  it('renders one permanent monthly plan without scarcity or an old charge', () => {
    const html = renderLanding()
    const pricing = html.match(/<article[^>]*aria-label="Sparkle Suite pricing"[^>]*>[\s\S]*?<\/article>/)?.[0] ?? ''
    expect(html.match(/aria-label="Sparkle Suite pricing"/g)).toHaveLength(1)
    expect(html).toContain('id="pricing" aria-labelledby="pricing-title"')
    expect(pricing).toContain('id="pricing-title">Your site and tools, <em>one price.</em></h2>')
    expect(pricing.match(/\$49\.99/g)).toHaveLength(1)
    expect(pricing).toContain('per month. Monthly subscription, no setup fee.')
    expect(pricing.indexOf('What you get')).toBeGreaterThan(pricing.indexOf('$49.99'))
    expect(html.replace('no setup fee.', '')).not.toMatch(/setup fee|\$74\.99|\$99\.98|\$124\.98|month 13|first 12 paid months|founder spots|spots left/i)
  })

  it('omits first-month payment wording on the named public surfaces', () => {
    for (const source of [
      'app/_components/landing-hero.tsx',
      'app/_components/landing-experience.tsx',
      'app/_components/faq-experience.tsx',
      'app/_components/portfolio-experience.tsx',
      'app/_components/tools-experience.tsx',
      'app/_components/landing-interactions.tsx',
      'app/prelaunch/page.tsx',
      'app/prelaunch/_components/PrelaunchPricing.tsx',
      'lib/prelaunch/content.ts',
      'lib/sparkle-suite/faq-page-content.ts',
      'lib/sparkle-suite/public-landing-content.ts',
      'lib/sparkle-suite/public-nic-nac-knowledge.ts',
      ...['sparkle-suite-pricing-explained', 'what-is-sparkle-suite', 'how-to-get-your-own-bomb-party-rep-website', 'why-serious-bp-rep']
        .map((slug) => `lib/sparkle-suite/article-content/${slug}.ts`),
    ]) {
      const contents = readFileSync(source, 'utf8')
      for (const phrase of [
        'Your build starts once your first month is paid.',
        'Paid after our call.',
        'First month: $49.99',
      ]) {
        expect(contents, source).not.toContain(phrase)
      }
    }
  })

  it('keeps the hero useful without a demo response and defers interactive frames', () => {
    const html = renderLanding()
    const hero = html.slice(html.indexOf('id="main-content"'), html.indexOf('id="customer-site-proof"'))
    expect(hero).toContain('/marketing/demo-poster.webp')
    expect(hero).not.toContain('Rose Gold')
    expect(hero).not.toContain('Bomb Party')
    expect(hero).not.toContain('$49.99')
    expect(hero).toContain('Interactive preview temporarily unavailable.')
    expect(hero).toContain('Join the build queue')
    expect(html).not.toContain('<iframe')
    expect(html).not.toMatch(/<video[^>]+src=/)
    expect(html).not.toContain('<source src=')
  })

  it('uses real-site proof and the approved founder story without personal rep labels', () => {
    const html = renderLanding()
    for (const domain of ['sparklybutterflies.com', 'goforthebling.com', 'milehighfizz.com']) expect(html).toContain(domain)
    const proof = html.slice(html.indexOf('id="customer-site-proof"'), html.indexOf('id="workspace-proof"'))
    expect(proof).toContain(portfolioMotion['mile-high-fizz'].poster)
    expect(proof).toContain(portfolioMotion['go-for-the-bling'].poster)
    expect(proof).toContain(portfolioMotion['sparkly-butterflies'].poster)
    expect(proof).toContain(`height="${portfolioMotion['mile-high-fizz'].height}"`)
    expect(proof).toContain(`height="${portfolioMotion['go-for-the-bling'].height}"`)
    expect(proof).toContain(`height="${portfolioMotion['sparkly-butterflies'].height}"`)
    expect(proof).not.toContain('theblingkitchen.com')
    expect(proof).not.toContain('brisglowtique.com')
    expect(proof).not.toContain('brittwithbling.com')
    expect(html).toContain('href="/portfolio"')
    expect(html).toContain('Louis, founder of Sparkle Suite')
    expect(html).toContain('My sister became a Bomb Party rep and asked me to help with her website.')
    expect(html).toContain('small, veteran-owned business')
    expect(html).not.toMatch(/Lindsey|Brittany|Heather|Kelly|louis@|346954|Chapman/)
    expect(html).not.toContain('aria-roledescription="carousel"')
    for (const src of ['/marketing/louis-headshot.webp']) {
      expect(existsSync(publicAssetPath(src))).toBe(true)
      expect(html).toContain(encodeURIComponent(src))
    }
    expect(html).not.toContain('Try the Live Lineup')
    expect(html).toContain('Explore all tools')
  })

  it('shows the Watch theme as a customer site peek instead of hero art', () => {
    const html = renderLanding()
    const watch = html.slice(html.indexOf('id="watch"'), html.indexOf('id="pricing"'))
    expect(watch).toContain('data-community-theme="halloween_pumpkin_witch"')
    expect(watch).toContain(communityThemeMotion.halloween_pumpkin_witch.poster)
    expect(watch).toContain('A real theme, in motion.')
    expect(watch).not.toContain('hero-desktop.webp')
    expect(watch).not.toContain('hero-plate.mp4')
    expect(watch).not.toContain('<iframe')
    expect(html).not.toContain('<iframe')
  })

  it('sends Watch traffic to the correct channels', () => {
    const html = renderLanding()
    expect(html).not.toContain('Watch the featured TikTok demo')
    expect(html).toContain('href="https://www.tiktok.com/@sparklesuiteandfinder"')
    expect(html).toContain('href="https://www.youtube.com/@SparkleSuite"')
    // tiktok.com/@sparklesuite (no suffix) is an unrelated Mary Kay account.
    expect(html).not.toMatch(/tiktok\.com\/@sparklesuite(?!andfinder)/)
    expect(html).not.toContain('@yoursparklesuite')
    expect(html).not.toContain('href="/demo"')
    expect(html).not.toContain('Play the quick tour')
  })

  it('keeps approved header and footer navigation with affiliation only in the footer', () => {
    const html = renderLanding()
    expect(html).toContain('aria-label="Explore Sparkle Suite"')
    expect(html).toContain('aria-label="Account links"')
    for (const href of ['/portfolio', '/faq', '/privacy-policy', '/terms-and-conditions', 'https://yoursparklefinder.com']) expect(html).toContain(`href="${href}"`)
    expect(html).toContain('/brand/sparkle-suite-logo-transparent.png')
    expect(html).toContain('/brand/sparkle-finder-logo-transparent.png')
    expect(html).toContain('Jacksonville, FL')
    expect(html).toContain(sparkleSuitePublicLandingSafety.disclaimer)
    expect(html.slice(0, html.indexOf('<footer'))).not.toContain(sparkleSuitePublicLandingSafety.disclaimer)
    expect(html).not.toContain('href="#"')
  })

  it('does not mount public Nic-Nac or revive rejected marketing copy', () => {
    const html = renderLanding()
    expect(html).not.toContain('Ask Nic-Nac')
    expect(html).not.toContain('public-nic-nac')
    expect(html).not.toContain('<form')
    for (const phrase of ['Join the waitlist', 'Coming Soon', 'One easier home for your Bomb Party business', 'AI-powered platform', 'backend', 'pipeline']) expect(html).not.toContain(phrase)
    expect(html).toContain('Nic-Nac rep assistant')
  })

  it('redirects retired marketing routes and keeps home available to signed-in reps', async () => {
    const redirects = await nextConfig.redirects?.()
    // /learn and /demo redirect in proxy.ts so rep hosts can return 404 instead.
    expect(redirects?.some((redirect) => redirect.source === '/learn')).toBe(false)
    expect(redirects?.some((redirect) => redirect.source === '/demo')).toBe(false)
    const learn = proxy(
      new NextRequest('https://www.yoursparklesuite.com/learn?ref=nav', {
        headers: { host: 'www.yoursparklesuite.com' },
      }),
    )
    expect(learn.status).toBe(301)
    expect(getRedirectUrl(learn)).toBe('https://www.yoursparklesuite.com/?ref=nav')
    const pageSource = readFileSync(join(process.cwd(), 'app/page.tsx'), 'utf8')
    expect(pageSource).not.toContain('readLandingFounderAvailability')
    expect(pageSource).toContain('readLandingDemo')
    expect(pageSource).not.toContain("redirect('/nic-nac')")
    expect(pageSource).not.toContain('supabase.auth.getUser()')
    expect(metadata.title).toEqual({ absolute: 'Sparkle Suite | Websites and tools for independent Bomb Party reps' })
    expect(metadata.alternates?.canonical).toBe('/')
    expect(JSON.stringify(metadata.openGraph)).not.toMatch(/49\.99|74\.99/)
  })
})
