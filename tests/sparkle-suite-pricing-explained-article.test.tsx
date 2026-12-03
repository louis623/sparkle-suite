import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { publishedArticles } from '@/lib/sparkle-suite/articles'
import { howToGetYourOwnBombPartyRepWebsiteArticle } from '@/lib/sparkle-suite/article-content/how-to-get-your-own-bomb-party-rep-website'
import { sparkleSuitePricingExplainedArticle as article } from '@/lib/sparkle-suite/article-content/sparkle-suite-pricing-explained'
import { whatIsSparkleSuiteArticle } from '@/lib/sparkle-suite/article-content/what-is-sparkle-suite'

const approvedBody = "## How much does Sparkle Suite cost?\n\nSparkle Suite is $49.99 a month. There is no setup fee, and your price stays $49.99. Your first checkout is $49.99 before tax.\n\nJoining the build queue is free. You pay for your first month after our call.\n\n## What's included in every plan?\n\n- Your own rep website, built to work on phones, with your choice of look\n- Keep your own domain\n- Live Lineup\n- Live Show Calendar\n- Dance Floor for swap requests\n- Team Management, including a public Join Team page and private onboarding links\n- Message Center\n- Nic-Nac, the assistant in your workspace\n- Help & Resources library of videos and blogs\n\nFor a closer look at each tool, see [what is Sparkle Suite?](https://www.yoursparklesuite.com/faq/articles/what-is-sparkle-suite)\n\n## What's coming soon?\n\nEmail and text updates to your customers are coming soon. When they launch, they’ll be included in your plan.\n\n## What happens after I join the queue?\n\n1. **Join the build queue.** It's free.\n2. **Hop on a 30-minute call with me.** We talk through your business, your look and your domain.\n3. **I’ll email you a payment link.** Your account is created after your payment goes through. Your build starts once your first month is paid.\n\nHow long the build takes depends on the queue, so I won't promise a date I can't keep. More on the build in [how to get your own Bomb Party rep website](https://www.yoursparklesuite.com/faq/articles/how-to-get-your-own-bomb-party-rep-website).\n\n## Can I keep my domain?\n\nYes. If you already own one, you keep it, and we plan the connection together. Joining the queue doesn't move your existing site or email.\n\n## Quick answers\n\n**When is the account created?**\nAfter your payment goes through. I’ll email you a payment link after our call.\n\n**Is there a setup fee?**\nNo.\n\n**Will the price go up?**\nNo. It stays $49.99 a month.\n\n**When do I pay?**\nYour first month is paid after our call, before your build begins.\n\n**Will email and text cost extra?**\nNo. Your plan includes email and text when they launch.\n\n## What's next?\n\nSee what your plan includes in the [pricing section](https://www.yoursparklesuite.com/#pricing), read the [FAQ](https://www.yoursparklesuite.com/faq), and join the build queue when you're ready.\n\nSparkle Suite is an independent tool for Reps and Collectors. We are not affiliated with, endorsed by, sponsored by, or officially connected to Bomb Party."

function visibleCopy(blocks: typeof article.body) {
  return blocks.map((block) => block.type === 'heading' ? `## ${block.text}` :
    block.type === 'list' ? block.items.map((item) => `- ${item}`).join('\n') : block.text).join('\n\n')
    .replace(/(?<=\.)\n\n(?=\d+\. )/g, '\n')
}

const href = 'https://www.yoursparklesuite.com/faq/articles/sparkle-suite-pricing-explained'

describe('Sparkle Suite pricing explained article', () => {
  it('publishes the approved title, description, date, and verbatim body', () => {
    expect(article.slug).toBe('sparkle-suite-pricing-explained')
    expect(article.status).toBe('published')
    expect(article.title).toBe('Sparkle Suite Pricing')
    expect(article.description).toBe('Sparkle Suite is $49.99 a month, with no setup fee and no later price increase. The first month is paid before build work begins. See what is included.')
    expect(article.publishedAt).toBe('2026-10-16T23:59:45Z')
    expect(visibleCopy(article.body)).toBe(approvedBody)
    expect(visibleCopy(article.body)).not.toMatch(/\bfirst 20\b|\b20 reps\b|\b20 founding\b|founder spots remaining|spots left/i)
    expect(visibleCopy(whatIsSparkleSuiteArticle.body)).toContain('Sparkle Suite is $49.99 a month, with no setup fee.')
    expect(visibleCopy(whatIsSparkleSuiteArticle.body)).not.toMatch(/\bfirst 20\b|\b20 founding\b|founder spots remaining|spots left/i)
    expect(visibleCopy(article.body).replace('There is no setup fee,', '').replace('**Is there a setup fee?**\nNo.', ''))
      .not.toMatch(/setup fee|\$74\.99|\$99\.98|\$124\.98|month 13|founder pricing/i)
    expect(publishedArticles()[0]).toBe(article)
    expect(readFileSync('lib/sparkle-suite/article-content/sparkle-suite-pricing-explained.ts', 'utf8')).not.toMatch(/Suggested meta/)
  })

  it('links the existing plain-text pricing mentions without changing their words', () => {
    const linked = `[Sparkle Suite pricing explained](${href})`
    for (const source of [whatIsSparkleSuiteArticle, howToGetYourOwnBombPartyRepWebsiteArticle]) {
      const copy = visibleCopy(source.body)
      expect(copy).toContain(linked)
      expect(copy.replaceAll(linked, '')).not.toContain('Sparkle Suite pricing explained')
    }
  })
})
