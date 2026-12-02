export const TEAM_PHOTO_FRAME_TOKEN_PREFIX = 'ss-frame:'
export const TEAM_PHOTO_PANEL_ASPECT_RATIO = 8 / 7

export interface TeamPhotoFraming {
  /** Horizontal focal point, 0–100. 50 is centered. */
  focusX: number
  /**
   * Vertical object-position, 0–100. Team portraits default slightly above center
   * so a typical head-and-shoulders photo keeps hair in frame and shows
   * more of the person than a tight face stamp.
   */
  focusY: number
  /**
   * Scale relative to cover. Values below 1 show the whole source within
   * the panel, and values above 1 crop in around the focal point.
   */
  zoom: number
  /** Clockwise degrees. Used to straighten a tilted selfie, not as decoration. */
  rotation: number
  /** Compatibility with saved whole-photo framing. */
  readonly fit?: 'cover' | 'contain'
}

export const DEFAULT_TEAM_PHOTO_FRAMING: TeamPhotoFraming = {
  focusX: 50,
  focusY: 38,
  zoom: 1,
  rotation: 0,
}

const FOCUS_MIN = 0
const FOCUS_MAX = 100
export const TEAM_ZOOM_MIN = 0.4
export const TEAM_ZOOM_MAX = 2
const WHOLE_PHOTO_FALLBACK_ZOOM = 0.7
const ROTATION_MIN = -20
const ROTATION_MAX = 20

export function clampTeamPhotoFocus(value: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback
  return Math.min(FOCUS_MAX, Math.max(FOCUS_MIN, Math.round(value)))
}

export function clampTeamPhotoZoom(value: number, fallback = DEFAULT_TEAM_PHOTO_FRAMING.zoom) {
  if (!Number.isFinite(value)) return fallback
  return Math.round(Math.min(TEAM_ZOOM_MAX, Math.max(TEAM_ZOOM_MIN, value)) * 100) / 100
}

export interface TeamPhotoSize {
  width: number
  height: number
}

export function fitWholeTeamPhotoZoom(
  width: number,
  height: number,
  panelAspectRatio = TEAM_PHOTO_PANEL_ASPECT_RATIO,
) {
  const ratio = width / height / panelAspectRatio
  if (!Number.isFinite(ratio) || ratio <= 0 || width <= 0 || height <= 0) {
    return WHOLE_PHOTO_FALLBACK_ZOOM
  }
  const fitZoom = Math.min(ratio, 1 / ratio)
  // Keep a nearly matching source in the whole-photo renderer after rounding.
  return fitZoom < 1 ? Math.min(0.99, clampTeamPhotoZoom(fitZoom)) : 1
}

export function wholeTeamPhotoFraming(size?: TeamPhotoSize): TeamPhotoFraming {
  return {
    focusX: 50,
    focusY: 50,
    zoom: size ? fitWholeTeamPhotoZoom(size.width, size.height) : WHOLE_PHOTO_FALLBACK_ZOOM,
    rotation: 0,
  }
}

export function clampTeamPhotoRotation(
  value: number,
  fallback = DEFAULT_TEAM_PHOTO_FRAMING.rotation,
) {
  if (!Number.isFinite(value)) return fallback
  return Math.round(Math.min(ROTATION_MAX, Math.max(ROTATION_MIN, value)))
}

export function normalizeTeamPhotoFraming(
  value?: Partial<TeamPhotoFraming> | null,
): TeamPhotoFraming {
  return {
    focusX: clampTeamPhotoFocus(
      value?.focusX ?? DEFAULT_TEAM_PHOTO_FRAMING.focusX,
      DEFAULT_TEAM_PHOTO_FRAMING.focusX,
    ),
    focusY: clampTeamPhotoFocus(
      value?.focusY ?? DEFAULT_TEAM_PHOTO_FRAMING.focusY,
      DEFAULT_TEAM_PHOTO_FRAMING.focusY,
    ),
    zoom: clampTeamPhotoZoom(value?.zoom ?? DEFAULT_TEAM_PHOTO_FRAMING.zoom),
    rotation: clampTeamPhotoRotation(
      value?.rotation ?? DEFAULT_TEAM_PHOTO_FRAMING.rotation,
    ),
    ...(value?.fit === 'contain' ? { fit: 'contain' as const } : {}),
  }
}

function framingFromLegacyClasses(imageClassName: string): Partial<TeamPhotoFraming> {
  const tokens = imageClassName.split(/\s+/).filter(Boolean)
  const next: Partial<TeamPhotoFraming> = {}

  if (tokens.includes('object-left')) {
    next.focusX = 28
  }
  if (tokens.includes('object-top')) {
    next.focusY = 18
  }
  // `rotate-left` was a -25deg presentation hack that shipped tilted faces.
  // Ignore it so public cards stay upright unless an operator sets rotation.

  return next
}

function parseFrameToken(imageClassName: string): Partial<TeamPhotoFraming> | null {
  const match = imageClassName.match(
    /ss-frame:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  )
  if (!match) return null

  return {
    focusX: Number(match[1]),
    focusY: Number(match[2]),
    zoom: Number(match[3]),
    rotation: Number(match[4]),
  }
}

export function parseTeamPhotoFraming(
  imageClassName?: string | null,
  explicit?: Partial<TeamPhotoFraming> | null,
): TeamPhotoFraming {
  if (explicit && Object.keys(explicit).length > 0) {
    return normalizeTeamPhotoFraming(explicit)
  }

  const raw = imageClassName?.trim() ?? ''
  if (!raw) return { ...DEFAULT_TEAM_PHOTO_FRAMING }

  const fromToken = parseFrameToken(raw)
  const fit = raw.split(/\s+/).includes('ss-fit:contain') ? { fit: 'contain' as const } : {}
  if (fromToken) return normalizeTeamPhotoFraming({ ...fromToken, ...fit })

  return normalizeTeamPhotoFraming({ ...framingFromLegacyClasses(raw), ...fit })
}

export function serializeTeamPhotoFraming(
  value?: Partial<TeamPhotoFraming> | null,
): string {
  const framing = normalizeTeamPhotoFraming(value)
  return `${TEAM_PHOTO_FRAME_TOKEN_PREFIX}${framing.focusX},${framing.focusY},${framing.zoom.toFixed(2)},${framing.rotation}`
}

export function suggestTeamPhotoFramingFromFace(input: {
  faceCenterX: number
  faceCenterY: number
  faceWidthRatio: number
  imageWidth?: number
  imageHeight?: number
}): TeamPhotoFraming {
  const faceWidth = Number.isFinite(input.faceWidthRatio)
    ? Math.min(1, Math.max(0.08, input.faceWidthRatio))
    : 0.35
  // Optional dimensions let a face coordinate become an actual CSS crop
  // position. Percent object-position is not a source-image focal coordinate.
  if (input.imageWidth && input.imageHeight &&
      Number.isFinite(input.imageWidth) && Number.isFinite(input.imageHeight) &&
      input.imageWidth > 0 && input.imageHeight > 0) {
    const frameWidth = TEAM_PHOTO_PANEL_ASPECT_RATIO
    const scale = Math.max(frameWidth / input.imageWidth, 1 / input.imageHeight)
    const width = input.imageWidth * scale
    const height = input.imageHeight * scale
    const position = (source: number, extent: number, frame: number, target: number) =>
      extent - frame > 0.0001 ? ((source / 100 * extent - frame * target) / (extent - frame)) * 100 : 50
    return normalizeTeamPhotoFraming({
      focusX: position(clampTeamPhotoFocus(input.faceCenterX, 50), width, frameWidth, 0.5),
      focusY: position(clampTeamPhotoFocus(input.faceCenterY, 38), height, 1, 0.43),
      zoom: 1,
      rotation: 0,
    })
  }
  // Preserve framing behavior for existing callers without image dimensions.
  const zoom = clampTeamPhotoZoom(Math.min(1.22, Math.max(1, 0.48 / faceWidth)))

  return normalizeTeamPhotoFraming({
    focusX: clampTeamPhotoFocus(input.faceCenterX, DEFAULT_TEAM_PHOTO_FRAMING.focusX),
    focusY: clampTeamPhotoFocus(
      input.faceCenterY - 6,
      DEFAULT_TEAM_PHOTO_FRAMING.focusY,
    ),
    zoom,
    rotation: 0,
  })
}

/** Face bounds are source-image fractions (0–1), before any cropping. */
export function frameTeamPhotoFace(input: {
  imageWidth: number
  imageHeight: number
  face?: { x: number; y: number; width: number; height: number } | null
}): TeamPhotoFraming {
  const { face } = input
  if (!face || ![input.imageWidth, input.imageHeight, face.x, face.y, face.width, face.height].every(Number.isFinite) ||
      input.imageWidth <= 0 || input.imageHeight <= 0 || face.width <= 0 || face.height <= 0 ||
      face.x < 0 || face.y < 0 || face.x + face.width > 1 || face.y + face.height > 1) {
    return wholeTeamPhotoFraming({ width: input.imageWidth, height: input.imageHeight })
  }
  const framing = suggestTeamPhotoFramingFromFace({
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    faceCenterX: (face.x + face.width / 2) * 100,
    faceCenterY: (face.y + face.height / 2) * 100,
    faceWidthRatio: face.width,
  })
  const scale = Math.max(TEAM_PHOTO_PANEL_ASPECT_RATIO / input.imageWidth, 1 / input.imageHeight)
  const width = input.imageWidth * scale
  const height = input.imageHeight * scale
  const left = (TEAM_PHOTO_PANEL_ASPECT_RATIO - width) * framing.focusX / 100
  const top = (1 - height) * framing.focusY / 100
  // Include breathing room for hair. If the source cannot cover the card
  // without cutting into that area, preserve the whole source instead.
  if ((face.x - face.width * 0.12) * width + left < 0 ||
      (face.x + face.width * 1.12) * width + left > TEAM_PHOTO_PANEL_ASPECT_RATIO ||
      (face.y - face.height * 0.25) * height + top < 0 ||
      (face.y + face.height * 1.15) * height + top > 1) {
    return wholeTeamPhotoFraming({ width: input.imageWidth, height: input.imageHeight })
  }
  return framing
}

export function teamPhotoHasBackdrop(framing: TeamPhotoFraming) {
  return framing.fit === 'contain' || framing.zoom < 1
}

export function teamPhotoFramingStyle(
  value?: Partial<TeamPhotoFraming> | null,
  size?: TeamPhotoSize | null,
): Record<string, string> {
  const framing = normalizeTeamPhotoFraming(value)
  const contain = teamPhotoHasBackdrop(framing)
  const style = {
    '--jp-team-photo-focus-x': `${framing.focusX}%`,
    '--jp-team-photo-focus-y': `${framing.focusY}%`,
    '--jp-team-photo-zoom': contain ? '1' : String(framing.zoom),
    '--jp-team-photo-rotation': contain ? '0deg' : `${framing.rotation}deg`,
    '--jp-team-photo-fit': contain ? 'contain' : 'cover',
  }
  if (!contain || framing.fit === 'contain') return style

  const centered = { ...style, '--jp-team-photo-focus-x': '50%', '--jp-team-photo-focus-y': '50%' }
  if (!size?.width || !size.height) return centered

  // Measure in panel heights. Limit the rotated image to the panel, then
  // apply focus as a percentage of the space left on each axis.
  const panelWidth = TEAM_PHOTO_PANEL_ASPECT_RATIO
  const aspect = size.width / size.height
  const coverWidth = Math.max(panelWidth, aspect)
  const coverHeight = coverWidth / aspect
  const angle = Math.abs(framing.rotation) * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const boundingWidth = coverWidth * cos + coverHeight * sin
  const boundingHeight = coverWidth * sin + coverHeight * cos
  const containScale = Math.min(panelWidth / coverWidth, 1 / coverHeight)
  const scale = Math.min(framing.zoom, panelWidth / boundingWidth, 1 / boundingHeight)
  const offsetX = (1 - boundingWidth * scale / panelWidth) * (framing.focusX - 50)
  const offsetY = (1 - boundingHeight * scale) * (framing.focusY - 50)

  return {
    ...centered,
    '--jp-team-photo-zoom': String(scale / containScale),
    '--jp-team-photo-rotation': `${framing.rotation}deg`,
    '--jp-team-photo-translate': `${offsetX}% ${offsetY}%`,
  }
}
