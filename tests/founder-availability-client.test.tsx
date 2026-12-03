import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('keeps the public pricing surfaces independent of founder availability', () => {
  for (const path of [
    'app/page.tsx',
    'app/learn/page.tsx',
    'app/prelaunch/page.tsx',
    'app/_components/landing-experience.tsx',
    'app/_components/landing-interactions.tsx',
  ]) {
    expect(readFileSync(path, 'utf8'), path).not.toMatch(/founder-availability|readLandingFounderAvailability|FounderAvailabilityProvider/)
  }
})
