import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SparkleSuitePricingCard } from '@/app/_components/landing-interactions'

describe('Sparkle Suite pricing card', () => {
  it.each([false, true])('renders one monthly plan (compact=%s)', (compact) => {
    const html = renderToStaticMarkup(<SparkleSuitePricingCard compact={compact} />)
    const copy = html.replace(/<[^>]*>/g, '')
    expect(html.match(/aria-label="Sparkle Suite pricing"/g)).toHaveLength(1)
    expect(copy.match(/\$49\.99/g)).toHaveLength(1)
    expect(copy).toContain('per month. Monthly subscription, no setup fee.')
    expect(copy).toContain('Applicable tax is additional.')
    expect(copy.replace('no setup fee.', '')).not.toMatch(/setup fee|\$74\.99|\$99\.98|\$124\.98|month 13|founder pricing|spots left/i)
    expect(copy).not.toMatch(/first month|paid after our call|30-minute call/i)
    expect(html).not.toMatch(/checkout\.stripe|buy\.stripe|create-checkout/)
    if (compact) {
      expect(html).not.toContain('href="/prelaunch#waitlist"')
      expect(html).not.toContain('What you get')
    } else {
      expect(html).toContain('href="/prelaunch#waitlist"')
      expect(copy).toContain('No payment to join the queue. Applicable tax is additional.')
      expect(html).toContain('aria-label="Included in Sparkle Suite"')
      expect(html.match(/<li>/g)).toHaveLength(7)
      for (const description of [
        'A branded, mobile-friendly site where customers find your shows.',
        'Customers browse your dancers and send swap requests. You make the final call.',
        'Shoppers follow the order of your live show.',
        'Your upcoming lives, in the right time zone.',
        'Team photos, show names and social links in one place.',
        'A private link for each new team member, with progress tracking.',
        'An assistant that adds and updates your shows and Dance Floor listings.',
      ]) {
        expect(copy).toContain(description)
      }
    }
  })
})
