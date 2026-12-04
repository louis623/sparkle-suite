import manifest from './postcard-theme-fit-manifest.json'

export const POSTCARD_WIDTH = 1875
export const POSTCARD_HEIGHT = 1275
export const POSTCARD_DPI = 300
export const POSTCARD_BLEED = 37.5
export const [SAFE_LEFT, SAFE_TOP, SAFE_RIGHT, SAFE_BOTTOM] = manifest.safe_box_px
export const [TRIM_LEFT, , TRIM_RIGHT] = [38, 38, 1837, 1237]

export type PostcardTheme = (typeof manifest.themes)[number]
const themes = new Map<string, PostcardTheme>(manifest.themes.map(theme => [theme.id, theme]))
export const getPostcardTheme = (id: string) => themes.get(id)
export const POSTCARD_COMMUNITY_THEMES = manifest.themes
  .filter(theme => theme.visibility === 'community')
  .map(({ id, label, text_colors }) => ({ id, label, dots: [text_colors.back, text_colors.script, text_colors.title] }))

// Additional recipes from the v5 reference for fields the manifest does not record:
// the directional art wash, back ink and palette glows.
type Rgb = readonly [number, number, number]
type Style = {
  wash?: readonly [color: Rgb, strength: number, extent: number]
  accent: string
  ink: string
  muted: string
  rule: string
  glow?: [string, string]
}
export const postcardStyles: Record<string, Style> = {
  amethyst: { wash: [[20, 6, 60], 200, .50], accent: '#ff8fd0', ink: '#ffffff', muted: '#cdb8ff', rule: '#4f3398' },
  macies_christmas_globe: { wash: [[16, 32, 26], 185, .44], accent: '#fff6e8', ink: '#fff6e8', muted: '#e9cad2', rule: '#c5a06a' },
  midnight_rose: { wash: [[24, 8, 12], 160, .46], accent: '#efb5a3', ink: '#fff1ea', muted: '#e7c2b6', rule: '#5a303b' },
  gilded_autumn: { wash: [[30, 16, 6], 90, .40], accent: '#f2b766', ink: '#fff6ea', muted: '#e8cfa8', rule: '#6a4826' },
  gobble_and_fizz: { wash: [[24, 8, 12], 175, .42], accent: '#efb66b', ink: '#fff2df', muted: '#e5cbbb', rule: '#795439' },
  pie_please: { wash: [[40, 20, 12], 90, .38], accent: '#f3c296', ink: '#fffaf2', muted: '#efdaca', rule: '#a77962' },
  halloween_pumpkin_cat: { wash: [[8, 4, 2], 160, .36], accent: '#ffa04d', ink: '#fff4e8', muted: '#f0c9a0', rule: '#5e3218' },
  halloween_pumpkin_witch: { wash: [[8, 4, 2], 140, .30], accent: '#ff8a3d', ink: '#fff4e8', muted: '#f0c9a0', rule: '#5e3218' },
  fall_owl_harvest_moon: { wash: [[16, 8, 16], 170, .40], accent: '#efba73', ink: '#fff3e4', muted: '#ddc8b8', rule: '#70513e' },
  silver_bells: { accent: '#102443', ink: '#102443', muted: '#365478', rule: '#96bce8' },
  christmas_jewelry_workshop: { wash: [[28, 16, 10], 200, .36], accent: '#382518', ink: '#382518', muted: '#674738', rule: '#aa8153' },
  starlight_christmas_hollow: { wash: [[8, 16, 32], 120, .38], accent: '#f2c77b', ink: '#fff7e9', muted: '#c5d5e5', rule: '#50617a' },
  pearl_rose: { wash: [[30, 16, 24], 80, .40], accent: '#f3b9c4', ink: '#fff8f6', muted: '#ecd3d9', rule: '#654552' },
  sunset_beach: { wash: [[80, 30, 40], 110, .40], accent: '#572333', ink: '#572333', muted: '#572333', rule: '#b85f68' },
  rose_champagne: { wash: [[36, 16, 20], 80, .40], accent: '#f6c1b0', ink: '#fff7f4', muted: '#efd4cc', rule: '#6e4450' },
  sparkle_suite_morganite: { accent: '#ffb8dc', ink: '#ffffff', muted: '#f3cfe2', rule: '#74385e' },
  moonstone: { accent: '#c4b0ff', ink: '#f4f0ff', muted: '#c9bddf', rule: '#3d3460' },
  emerald_garden: { accent: '#86e3bb', ink: '#f3fbf6', muted: '#bfe3d2', rule: '#2b5f4e' },
  rose_gold: { accent: '#f7a8bb', ink: '#fff5f6', muted: '#f0cfd7', rule: '#74404f' },
  garnet: { accent: '#ff9e9e', ink: '#fff5f5', muted: '#f2cccc', rule: '#73303a' },
  amber: { accent: '#ffb46b', ink: '#fff8f1', muted: '#f2d8b8', rule: '#734a26' },
  velvet: { accent: '#d3a6ff', ink: '#f7efff', muted: '#d2c0ea', rule: '#3e2a55' },
  rose_quartz: { accent: '#ffb0ff', ink: '#fafafa', muted: '#f3c4f8', rule: '#e879f9' },
  gnome_garden: { wash: [[12, 24, 16], 170, .40], accent: '#f4c45e', ink: '#fff3d6', muted: '#e6dcc0', rule: '#3b5a48' },
  neon_butterfly: { wash: [[40, 8, 40], 80, .55], accent: '#ff7ad9', ink: '#ffe6f7', muted: '#e7b6d4', rule: '#5a2560' },
  alpine_opal: { accent: '#f9a8d4', ink: '#f0f9ff', muted: '#c7d2fe', rule: '#3b3878', glow: ['#38bdf8', '#ec4899'] },
  black_diamond: { accent: '#d4af37', ink: '#f8f1dc', muted: '#d9cba8', rule: '#3a3220', glow: ['#d4af37', '#00d9ff'] },
}
