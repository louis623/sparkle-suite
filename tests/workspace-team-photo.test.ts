// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { getJoinTeamRosterDraft, PublicTeamRosterPanel } from '@/app/nic-nac/components/DashboardPlaceholder'
import { getTeamPhotoPanelColor } from '@/lib/amethyst/team-photo-panel'

it('renders the saved roster frame from a complete image without a load event', async () => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
  const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(400)
  const height = vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(500)
  const host = document.createElement('div')
  const root = createRoot(host)
  const member = {
    id: 'member', repId: 'rep', displayName: 'Alex', businessName: 'Alex Sparkles',
    state: '', city: '', initials: 'A', photoUrl: '/alex.jpg', photoAlt: 'Alex',
    imageClassName: 'ss-frame:50,35,0.80,0', bio: '', links: {},
    sortOrder: 0, isVisible: true, createdAt: '', updatedAt: '',
  }

  try {
    await React.act(async () => {
      root.render(React.createElement(PublicTeamRosterPanel, {
        members: [member], participants: [], draft: getJoinTeamRosterDraft(member),
        joinTeamPreviewHref: '/amethyst/Join.html', isLoading: false,
      }))
    })
    const avatar = host.querySelector<HTMLImageElement>('[class*="teamRosterAvatar"] img')
    expect(avatar).not.toBeNull()
    expect(avatar?.style.getPropertyValue('--jp-team-photo-zoom')).toBe('0.8')
    const [x, y] = (avatar?.style.getPropertyValue('--jp-team-photo-translate') ?? '').split(' ').map(parseFloat)
    expect(x).toBe(0)
    expect(y).toBeCloseTo(-3)
  } finally {
    await React.act(async () => root.unmount())
    complete.mockRestore()
    width.mockRestore()
    height.mockRestore()
    vi.unstubAllGlobals()
  }
})

it('uses a solid customer theme color for Workspace photo letterboxing', () => {
  const css = readFileSync('app/nic-nac/components/DashboardPlaceholder.module.css', 'utf8')
  expect(css).toMatch(/:is\(\.teamPhotoPreview, \.teamRosterAvatar\):has\(> \.teamPhotoImage\)\s*\{\s*background-color: var\(--team-photo-panel, #f6ede8\);/)
  expect(css).toMatch(/\.teamPhotoPreview\s*\{[^}]*aspect-ratio: 4 \/ 5;/)
  expect(css).toMatch(/\.teamRosterAvatar\s*\{[^}]*aspect-ratio: 4 \/ 5;/)
  expect(getTeamPhotoPanelColor(undefined, undefined)).toBe('#f6ede8')
  expect(getTeamPhotoPanelColor('amethyst', null)).toBe('#f2ebfa')
  expect(getTeamPhotoPanelColor('alpine_opal', 'milehighfizz')).toBe('#eef3ff')
  expect(getTeamPhotoPanelColor('black_diamond', 'brittwithbling')).toBe('#0a0a0a')
  expect(getTeamPhotoPanelColor('gilded_autumn', 'brittwithbling')).toBe('#f0dfc5')
  expect(getTeamPhotoPanelColor('gilded_autumn', 'milehighfizz')).toBe('#91451d')
})
