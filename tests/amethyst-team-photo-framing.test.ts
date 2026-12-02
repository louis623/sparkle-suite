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
  TEAM_PHOTO_PANEL_ASPECT_RATIO,
  wholeTeamPhotoFraming,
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

  it('uses a 4:5 team photo panel', () => {
    expect(TEAM_PHOTO_PANEL_ASPECT_RATIO).toBe(4 / 5)
  })

  it.each([[393, 488, 0.99], [1600, 900, 0.45], [750, 2500, 0.4], [400, 500, 1]])(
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

  it('keeps fill when face coordinates are available without image dimensions', () => {
    expect(suggestTeamPhotoFramingFromFace({
      faceCenterX: 36, faceCenterY: 44, faceWidthRatio: 0.28,
    })).toEqual({ focusX: 36, focusY: 44, zoom: 1, rotation: 0 })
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

  it('renders a saved legacy contain token with the whole source', () => {
    const framing = parseTeamPhotoFraming('ss-frame:28,27,1.00,0 ss-fit:contain')
    expect(framing).toEqual({ focusX: 28, focusY: 27, fit: 'contain', zoom: 1, rotation: 0 })
    expect(teamPhotoFramingStyle(framing)).toMatchObject({
      '--jp-team-photo-fit': 'contain',
      '--jp-team-photo-zoom': '1',
      '--jp-team-photo-rotation': '0deg',
    })
  })

  it('preserves the saved zoom, focus, and rotation before dimensions are available', () => {
    const framing = parseTeamPhotoFraming('ss-frame:50,35,0.80,-4')
    expect(teamPhotoFramingStyle(framing)).toEqual({
      '--jp-team-photo-fit': 'cover',
      '--jp-team-photo-zoom': '0.8',
      '--jp-team-photo-focus-x': '50%',
      '--jp-team-photo-focus-y': '35%',
      '--jp-team-photo-rotation': '-4deg',
    })
  })

  it('applies saved zoom and focus to a zoomed-out portrait', () => {
    const framing = parseTeamPhotoFraming('ss-frame:20,50,0.70,0')
    expect(framing).toEqual({ focusX: 20, focusY: 50, zoom: 0.7, rotation: 0 })
    const style = teamPhotoFramingStyle(framing, { width: 400, height: 500 })
    expect(style).toMatchObject({
      '--jp-team-photo-fit': 'contain',
      '--jp-team-photo-zoom': '0.7',
    })
    const [x, y] = style['--jp-team-photo-translate'].split(' ').map(parseFloat)
    expect(x).toBeCloseTo(-9)
    expect(y).toBe(0)
  })

  it('serializes only the numeric framing even with a legacy fit marker', () => {
    const token = serializeTeamPhotoFraming({ focusX: 50, focusY: 38, zoom: 0.6, rotation: 8, fit: 'contain' })
    expect(token).toBe('ss-frame:50,38,0.60,8')
    expect(parseTeamPhotoFraming(token)).toEqual({ focusX: 50, focusY: 38, zoom: 0.6, rotation: 8 })
  })

  it('keeps a tall, rotated photo inside the panel at the limits of focus', () => {
    const size = { width: 900, height: 2400 }
    const style = teamPhotoFramingStyle({ zoom: 0.4, rotation: 20, focusX: 100, focusY: 0 }, size)
    const panelAspect = 4 / 5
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
    expect(top + halfHeight).toBeLessThanOrEqual(100)
    expect(style['--jp-team-photo-rotation']).toBe('20deg')
  })

  it.each([
    { imageWidth: 800, imageHeight: 1200, face: { x: 0.35, y: 0.32, width: 0.3, height: 0.24 } },
    { imageWidth: 1600, imageHeight: 1000, face: { x: 0.49, y: 0.35, width: 0.22, height: 0.3 } },
  ])('fills and centers a normal headshot from $imageWidth×$imageHeight', (input) => {
    const frame = frameTeamPhotoFace(input)
    const { imageWidth, imageHeight, face } = input
    const scale = Math.max(0.8 / imageWidth, 1 / imageHeight)
    const width = imageWidth * scale
    const height = imageHeight * scale
    expect((face.x + face.width / 2) * width + (0.8 - width) * frame.focusX / 100).toBeCloseTo(0.4)
    expect((face.y + face.height / 2) * height + (1 - height) * frame.focusY / 100).toBeCloseTo(0.5)
    expect(frame.zoom).toBe(1)
  })

  it('fills a close-up that fits with room for hair, even when the face sits near a source edge', () => {
    const frame = frameTeamPhotoFace({
      imageWidth: 800, imageHeight: 1200, face: { x: 0.18, y: 0.025, width: 0.64, height: 0.63 },
    })
    expect(frame).toEqual({ focusX: 50, focusY: 0, zoom: 1, rotation: 0 })
  })

  it('preserves the full photo when a safe face crop cannot be determined', () => {
    const size = { width: 800, height: 1200 }
    const whole = wholeTeamPhotoFraming(size)
    expect(whole.zoom).toBe(0.83)
    expect(frameTeamPhotoFace({ imageWidth: size.width, imageHeight: size.height })).toEqual(whole)
    expect(frameTeamPhotoFace({ imageWidth: size.width, imageHeight: size.height, face: { x: 0.1, y: 0.01, width: 0.8, height: 0.85 } })).toEqual(whole)
    expect(frameTeamPhotoFace({ imageWidth: 0, imageHeight: 1200 })).toEqual({ ...whole, zoom: 0.7 })
  })
})
