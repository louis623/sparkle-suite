import { describe, expect, it } from 'vitest'

import {
  DEFAULT_TEAM_PHOTO_FRAMING,
  clampTeamPhotoZoom,
  fitWholeTeamPhotoZoom,
  frameTeamPhotoFace,
  parseTeamPhotoFraming,
  serializeTeamPhotoFraming,
  suggestTeamPhotoFramingFromFace,
  teamPhotoFramingStyle,
  teamPhotoHasBackdrop,
} from '@/lib/amethyst/team-photo-framing'

describe('Join Team portrait framing', () => {
  it('defaults to a generous centered head-and-shoulders frame', () => {
    expect(parseTeamPhotoFraming('')).toEqual(DEFAULT_TEAM_PHOTO_FRAMING)
    expect(DEFAULT_TEAM_PHOTO_FRAMING).toEqual({
      focusX: 50,
      focusY: 38,
      zoom: 1,
      rotation: 0,
    })
  })

  it('round-trips the stored Smart Frame token', () => {
    const token = serializeTeamPhotoFraming({
      focusX: 36,
      focusY: 42,
      zoom: 1.08,
      rotation: -6,
    })

    expect(token).toBe('ss-frame:36,42,1.08,-6')
    expect(parseTeamPhotoFraming(token)).toEqual({
      focusX: 36,
      focusY: 42,
      zoom: 1.08,
      rotation: -6,
    })
  })

  it.each([[0.4, 0.4], [2, 2], [0.3, 0.4], [2.5, 2]])(
    'clamps the zoom %s to %s',
    (zoom, expected) => {
      expect(clampTeamPhotoZoom(zoom)).toBe(expected)
      expect(parseTeamPhotoFraming(`ss-frame:50,50,${zoom},0`).zoom).toBe(expected)
    },
  )

  it('round-trips a numeric zoom below fill', () => {
    const framing = { focusX: 50, focusY: 50, zoom: 0.6, rotation: 5 }
    const token = serializeTeamPhotoFraming(framing)
    expect(token).toBe('ss-frame:50,50,0.60,5')
    expect(parseTeamPhotoFraming(token)).toEqual(framing)
  })

  it.each([[393, 488, 0.7], [1600, 900, 0.64], [900, 2400, 0.4], [801, 700, 0.99], [800, 700, 1]])(
    'finds the whole-photo zoom for %s×%s',
    (width, height, expected) => {
      expect(fitWholeTeamPhotoZoom(width, height)).toBe(expected)
    },
  )

  it('maps leftover left/top crop classes without applying the old tilt hack', () => {
    expect(parseTeamPhotoFraming('object-left')).toMatchObject({
      focusX: 28,
      focusY: 38,
      rotation: 0,
    })
    expect(parseTeamPhotoFraming('object-top')).toMatchObject({
      focusX: 50,
      focusY: 18,
      rotation: 0,
    })
    expect(parseTeamPhotoFraming('object-left rotate-left')).toMatchObject({
      focusX: 28,
      rotation: 0,
    })
  })

  it('suggests a face-centered frame that stays short of a face stamp', () => {
    const dara = suggestTeamPhotoFramingFromFace({
      faceCenterX: 36,
      faceCenterY: 44,
      faceWidthRatio: 0.42,
    })
    const kelly = suggestTeamPhotoFramingFromFace({
      faceCenterX: 50,
      faceCenterY: 32,
      faceWidthRatio: 0.28,
    })

    expect(dara.focusX).toBe(36)
    expect(dara.focusY).toBe(38)
    expect(dara.zoom).toBeGreaterThanOrEqual(1)
    expect(dara.zoom).toBeLessThanOrEqual(1.22)
    expect(kelly.zoom).toBe(1.22)
    expect(kelly.focusY).toBe(26)
  })

  it('emits the same framing variables for the public card and workspace preview', () => {
    expect(teamPhotoFramingStyle({ focusX: 36, focusY: 42, zoom: 1.1, rotation: 8 })).toEqual({
      '--jp-team-photo-focus-x': '36%',
      '--jp-team-photo-focus-y': '42%',
      '--jp-team-photo-zoom': '1.1',
      '--jp-team-photo-rotation': '8deg',
      '--jp-team-photo-fit': 'cover',
    })
  })

  it('renders a saved legacy contain token with the whole source and a backdrop', () => {
    const framing = parseTeamPhotoFraming('ss-frame:50,38,1.00,0 ss-fit:contain')
    expect(framing).toMatchObject({ fit: 'contain', zoom: 1, rotation: 0 })
    expect(teamPhotoHasBackdrop(framing)).toBe(true)
    expect(teamPhotoFramingStyle(framing)).toMatchObject({
      '--jp-team-photo-fit': 'contain',
      '--jp-team-photo-zoom': '1',
      '--jp-team-photo-rotation': '0deg',
    })
  })

  it('serializes only the numeric framing even with a legacy fit marker', () => {
    const token = serializeTeamPhotoFraming({ focusX: 50, focusY: 38, zoom: 0.6, rotation: 8, fit: 'contain' })
    expect(token).toBe('ss-frame:50,38,0.60,8')
    expect(parseTeamPhotoFraming(token)).toEqual({ focusX: 50, focusY: 38, zoom: 0.6, rotation: 8 })
  })

  it('keeps a tall, rotated photo inside the panel at the limits of focus', () => {
    const size = { width: 900, height: 2400 }
    const style = teamPhotoFramingStyle({ zoom: 0.4, rotation: 20, focusX: 100, focusY: 0 }, size)
    const panelAspect = 8 / 7
    const height = Number(style['--jp-team-photo-zoom']) * 100
    const width = height * size.width / size.height
    const angle = 20 * Math.PI / 180
    const halfWidth = (width * Math.cos(angle) + height * Math.sin(angle)) / 2
    const halfHeight = (height * Math.cos(angle) + width * Math.sin(angle)) / 2
    const [x, y] = style['--jp-team-photo-translate'].split(' ').map(parseFloat)
    const left = (50 + x) * panelAspect
    const top = 50 + y
    expect(left + halfWidth).toBeCloseTo(100 * panelAspect)
    expect(top - halfHeight).toBeCloseTo(0)
    expect(top + halfHeight).toBeCloseTo(100)
    expect(style['--jp-team-photo-rotation']).toBe('20deg')
  })

  it('converts a portrait face location to cover positioning, rather than using its source percentage', () => {
    const frame = frameTeamPhotoFace({ imageWidth: 800, imageHeight: 1200, face: { x: 0.35, y: 0.32, width: 0.3, height: 0.24 } })
    // Cover makes this source 12/7 panel-heights. Positioning must put the
    // source face center (44%) at approximately 43% of the visible panel.
    const visibleCenter = 0.44 * (12 / 7) + (1 - 12 / 7) * frame.focusY / 100
    expect(visibleCenter).toBeCloseTo(0.43, 2)
    expect(frame.fit).not.toBe('contain')
    expect(frame.zoom).toBe(1)
  })

  it('preserves the full photo when a safe face crop cannot be determined', () => {
    const whole = { focusX: 50, focusY: 50, zoom: 0.58, rotation: 0 }
    expect(frameTeamPhotoFace({ imageWidth: 800, imageHeight: 1200 })).toEqual(whole)
    expect(frameTeamPhotoFace({ imageWidth: 800, imageHeight: 1200, face: { x: 0.1, y: 0.01, width: 0.8, height: 0.85 } })).toEqual(whole)
    expect(frameTeamPhotoFace({ imageWidth: 0, imageHeight: 1200 })).toEqual({ ...whole, zoom: 0.7 })
  })
})
