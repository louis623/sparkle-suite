import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SparkleSuitePricingCard } from '@/app/_components/landing-interactions'

describe('Sparkle Suite pricing card', () => {
  it.each([false, true])('renders one monthly plan (compact=%s)', (compact) => {
    const html = renderToStaticMarkup(<SparkleSuitePricingCard compact={compact} />)
    const copy = html.replace(/<[^>]*>/g, '')
    expect(html.match(/aria-label="Sparkle Suite pricing"/g)).toHaveLength(1)
    expect(copy).toContain('$49.99/mo')
    expect(copy).toContain('monthly subscription')
    expect(copy).toContain('First month: $49.99')
    expect(copy).toContain('Paid after our call.')
    expect(copy).toContain('No setup fee. Your price stays $49.99 a month.')
    expect(copy).toContain('Applicable tax is additional.')
    expect(copy.replace('No setup fee.', '')).not.toMatch(/setup fee|\$74\.99|\$99\.98|\$124\.98|month 13|founder pricing|spots left/i)
    expect(html).not.toMatch(/checkout\.stripe|buy\.stripe|create-checkout/)
    if (compact) {
      expect(html).not.toContain('href="/prelaunch#waitlist"')
    } else {
      expect(html).toContain('href="/prelaunch#waitlist"')
      expect(copy).toContain('No payment when you join the queue.')
      expect(copy).toContain('Your build starts once your first month is paid.')
    }
  })
})
