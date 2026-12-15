import { createElement } from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { metadata } from '@/app/adventure/page'
import { MarketingHub } from '@/app/_components/marketing-hub'
import { sparkleSuiteMarketingHubContent } from '@/lib/sparkle-suite/marketing-hub-content'
import { sparkleSuitePublicLandingSafety } from '@/lib/sparkle-suite/public-landing-content'
import { buildSparkleSitemap } from '@/lib/seo/sparkle-crawl'

function renderHub() {
  return renderToStaticMarkup(createElement(MarketingHub))
}

describe('Sparkle Suite and Finder adventure hub', () => {
  it('keeps the existing Suite home and adds the hub on /adventure', () => {
    const home = readFileSync(join(process.cwd(), 'app/page.tsx'), 'utf8')
    const adventure = readFileSync(join(process.cwd(), 'app/adventure/page.tsx'), 'utf8')

    expect(home).toContain('<SparkleSuitePublicLanding')
    expect(home).not.toContain('MarketingHub')
    expect(readFileSync(join(process.cwd(), 'lib/sparkle-suite/public-landing-content.ts'), 'utf8')).toContain(
      'Customer email and SMS updates are coming soon.',
    )
    expect(adventure).toContain('<MarketingHub />')
    expect(adventure).not.toContain("redirect('/prelaunch')")
    expect(metadata.alternates?.canonical).toBe('/adventure')
    expect(metadata.title).toEqual({ absolute: 'Sparkle Suite and Sparkle Finder' })
    expect(metadata.description).toContain("You're in the right place for the bling.")
    expect(metadata.description).not.toContain("You're in, you're in the right place for the bling.")
    expect(metadata.description).toContain('Now Pick Your Shine')
    expect(buildSparkleSitemap().map((entry) => entry.url)).toContain(
      'https://www.yoursparklesuite.com/adventure',
    )
  })

  it('uses the locked path copy and sends each product to its own front door', () => {
    const html = renderHub()

    expect(sparkleSuiteMarketingHubContent.support).toBe("You're in the right place for the bling.")
    expect(sparkleSuiteMarketingHubContent.supportLines).toEqual(["You're in the right place", 'for the bling.'])
    expect(sparkleSuiteMarketingHubContent.prompt).toBe('Now Pick Your Shine')
    const readable = html.replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
    const supportAt = readable.indexOf(`<h1 class="`)
    const promptAt = readable.indexOf(sparkleSuiteMarketingHubContent.prompt)
    expect(readable).toContain(">You're in the right place</span>")
    expect(readable).toContain('>for the bling.</span>')
    expect(readable.indexOf(">You're in the right place</span>")).toBeLessThan(readable.indexOf('>for the bling.</span>'))
    expect(readable).not.toContain("You're in, you're in the right place for the bling.")
    const aboveTitle = readable.slice(0, readable.indexOf('id="hub-title"'))
    expect(aboveTitle).toContain('U.S. military veteran-owned and operated.')
    expect(aboveTitle).not.toContain('Sparkle Suite')
    expect(aboveTitle).not.toContain('Sparkle Finder')
    expect(readable).not.toContain('U.S. military veteran-owned company.')
    expect(promptAt).toBeGreaterThan(supportAt)
    expect(readable).not.toContain('Are you here for the bling?')
    expect(readable).not.toContain('Choose your adventure')
    expect(readable.match(/data-path="/g)).toHaveLength(2)
    const suiteCard = readable.slice(readable.indexOf('data-path="suite"'), readable.indexOf('data-path="finder"'))
    const finderCard = readable.slice(readable.indexOf('data-path="finder"'), readable.indexOf('id="quiet-exits"'))
    expect(suiteCard.match(/<h2\b/g)).toHaveLength(1)
    expect(finderCard.match(/<h2\b/g)).toHaveLength(1)
    const suiteBody =
      'Sparkle Suite gives reps a polished customer site, standout live-show tools, and built-in support that helps customers feel the difference.'
    const finderBody = 'Find the pieces you love, and build the collection that you adore.'
    expect(suiteCard.indexOf('Sparkle Suite')).toBeLessThan(suiteCard.indexOf('for the Bomb Party reps'))
    expect(suiteCard.indexOf('for the Bomb Party reps')).toBeLessThan(suiteCard.indexOf(suiteBody))
    expect(suiteCard.indexOf(suiteBody)).toBeLessThan(suiteCard.indexOf('Sparkle Suite is the workspace for Bomb Party reps.'))
    expect(suiteCard.indexOf('Sparkle Suite is the workspace for Bomb Party reps.')).toBeLessThan(
      suiteCard.indexOf('>Learn More</a>'),
    )
    expect(suiteCard.indexOf('>Learn More</a>')).toBeLessThan(suiteCard.indexOf('>Sign In<'))
    expect(suiteCard).toContain(
      'You get a polished customer site, live-show tools for the night itself, and built-in support that helps customers feel the difference.',
    )
    expect(finderCard).not.toContain(suiteBody)
    expect(finderCard.indexOf('Sparkle Finder')).toBeLessThan(finderCard.indexOf('for the Bomb Party collectors'))
    expect(finderCard.indexOf('for the Bomb Party collectors')).toBeLessThan(finderCard.indexOf(finderBody))
    expect(finderCard.indexOf(finderBody)).toBeLessThan(finderCard.indexOf('Sparkle Finder is for Bomb Party collectors.'))
    expect(finderCard.indexOf('Sparkle Finder is for Bomb Party collectors.')).toBeLessThan(
      finderCard.indexOf('Free to join.'),
    )
    expect(finderCard).toContain("It is the shopper's side of the show, close to the pieces that caught your eye.")
    expect(suiteCard).not.toContain(finderBody)
    expect(suiteCard).not.toContain('find & favorite')
    expect(finderCard).not.toContain('for the Bomb Party reps')
    expect(readable.toLowerCase()).not.toContain('selling tonight')
    expect(readable.toLowerCase()).not.toContain('shopping the show')
    expect(html).toContain('href="/"')
    expect(suiteCard).toContain('>Sign In<')
    expect(suiteCard).toContain('>Sign Up<')
    expect(suiteCard).not.toContain('Coming soon.')
    expect(suiteCard).not.toContain('Have an account?')
    expect(suiteCard).toContain('href="/login"')
    expect(suiteCard).toContain('href="/prelaunch#waitlist"')
    const freeAccountLink = 'Create your free account.'
    expect(finderCard).toMatch(/Free to join\.\s*<a\b[^>]*>Create your free account\.<\/a>/)
    expect(finderCard.indexOf(freeAccountLink)).toBeLessThan(finderCard.indexOf('>Learn More</a>'))
    expect(finderCard.indexOf('>Learn More</a>')).toBeLessThan(finderCard.indexOf('>Sign In<'))
    const accountAnchor = finderCard.match(/<a\b[^>]*>Create your free account\.<\/a>/)?.[0]
    expect(accountAnchor).toContain('href="https://yoursparklefinder.com/"')
    expect(accountAnchor).toContain('target="_blank"')
    expect(accountAnchor).toContain('rel="noopener"')
    expect(finderCard).not.toMatch(/coming soon|sneak peek|launching soon|pre-launch|join the waitlist|\bbeta\b/i)
    expect(suiteCard).not.toContain(freeAccountLink)
    expect(finderCard).toContain('>Sign Up<')
    expect(finderCard).not.toContain("Don't have an account?")
    expect(finderCard).toContain('href="https://yoursparklefinder.com/auth/sign-in"')
    expect(finderCard).toContain('href="https://yoursparklefinder.com/auth/sign-up?next=/"')
    expect(readable).not.toContain('Have an account?')
    expect(readable).not.toContain("Don't have an account?")
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="https://yoursparklefinder.com/"')
    expect(html).toContain('href="https://yoursparklefinder.com/auth/sign-in"')
    expect(html).toContain('Open the Sparkle Suite site')
    expect(html).toContain('Open Sparkle Finder')
    const suiteLearnMore = suiteCard.slice(
      suiteCard.lastIndexOf('<a', suiteCard.indexOf('>Learn More</a>')),
      suiteCard.indexOf('>Learn More</a>'),
    )
    const finderLearnMore = finderCard.slice(
      finderCard.lastIndexOf('<a', finderCard.indexOf('>Learn More</a>')),
      finderCard.indexOf('>Learn More</a>'),
    )
    expect(readable).not.toContain('See More')
    expect(readable.match(/>Learn More<\/a>/g)).toHaveLength(2)
    expect(suiteLearnMore).toContain('href="https://www.yoursparklesuite.com/"')
    expect(finderLearnMore).toContain('href="https://yoursparklefinder.com/"')
    const quiet = readable.slice(readable.indexOf('id="quiet-exits"'))
    expect(quiet).not.toContain('Sparkle Suite is the workspace')
    expect(quiet).toContain('href="/prelaunch#waitlist"')
    expect(quiet).toContain('Join the build queue')
    expect(quiet).toContain('No payment to join.')
    expect(quiet).toContain('href="/portfolio"')
    expect(quiet).toContain('href="/#watch"')
    expect(quiet).toContain('href="/faq"')
    expect(html).toContain('href="/prelaunch#waitlist"')
    expect(html).toContain('Join the build queue')
    expect(html).toContain('href="/portfolio"')
    expect(html).toContain('href="/#watch"')
    expect(html).toContain('href="/faq"')
    expect(html).toContain(sparkleSuitePublicLandingSafety.disclaimer)
    expect(html).toContain('href="https://www.youtube.com/@SparkleSuite"')
    expect(html).toContain('href="https://www.tiktok.com/@sparklesuiteandfinder"')
    expect(html).not.toContain('href="/finder')
    expect(sparkleSuiteMarketingHubContent.finder.deepLinks).toEqual([])
  })

  it('stays clear of Neon Rabbit, Amethyst, store badges, and Facebook', () => {
    const html = renderHub()
    const serialized = JSON.stringify(sparkleSuiteMarketingHubContent)

    for (const source of [html, serialized]) {
      expect(source).not.toContain('Neon Rabbit')
      expect(source).not.toContain('Amethyst')
      expect(source).not.toContain('App Store')
      expect(source).not.toContain('Google Play')
      expect(source.toLowerCase()).not.toContain('facebook')
    }
  })

  it('stacks the path cards on small screens and places them side by side on desktop', () => {
    const css = readFileSync(join(process.cwd(), 'app/_components/marketing-hub.module.css'), 'utf8')

    expect(css).toContain('grid-template-columns: 1fr;')
    expect(css).toContain('@media (min-width: 900px)')
    expect(css).toContain('grid-template-columns: 1fr 1fr;')
    expect(css).toContain('@media (min-width: 768px)')
    expect(css).toContain('.authSpacer')
    expect(css).toContain('min-height: 48px;')
    expect(css).toContain('.suite .learnMore')
    expect(css).toContain('.finder .learnMore')
    expect(css).toContain('justify-content: space-between;')
    expect(css).toContain('.finder .accountLink')
    expect(css).toContain('#9a93a3')
    expect(css).toContain('.sneakPeek')
    expect(css).toContain('text-decoration: underline;')
    expect(css).toContain('#140e0b')
    expect(css).toContain('#2a1c14')
    expect(css).toContain('#3d2a1c')
    expect(css).toContain('#4a322644')
    expect(css).not.toContain('#1b1218')
    expect(css).not.toContain('#2a1822')
    expect(css).not.toContain('#3d2432')
    expect(css).toContain('#fcf8f6')
    expect(css).toContain('#fff6fa')
    expect(css).toContain('#402924')
    expect(css).toContain('#ee2c9b')
    expect(css).toContain('#e8dff5')
    expect(css).not.toContain('.wordmark')
    expect(css).toContain('.hero .prompt')
    expect(css).toContain('var(--font-prelaunch-display)')
    expect(css).toContain('var(--font-prelaunch-sans)')
    expect(css).toContain('prefers-reduced-motion: reduce')
  })
})
