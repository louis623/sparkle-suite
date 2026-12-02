import {
  normalizeAmethystAppearancePreset,
  type AmethystAppearancePresetId,
} from './appearance-presets'
import { isBrittWithBlingPublicSiteSlug } from '@/lib/britt-with-bling/constants'

// Join's elevated surface, or its deeper theme color where the elevated
// surface is near-white (see the photo panel overrides in join.css).
const TEAM_PHOTO_PANEL_COLORS: Record<AmethystAppearancePresetId, string> = {
  amethyst: '#f2ebfa',
  sparkle_suite_morganite: '#f6ede8',
  black_diamond: '#15110f',
  moonstone: '#0d0b13',
  alpine_opal: '#eef3ff',
  emerald_garden: '#dfe9dd',
  gnome_garden: '#fff3d6',
  neon_butterfly: '#261029',
  halloween_pumpkin_witch: '#211914',
  halloween_pumpkin_cat: '#1b1511',
  gilded_autumn: '#f0dfc5',
  rose_gold: '#ffe8ec',
  midnight_rose: '#271920',
  fall_owl_harvest_moon: '#302030',
  macies_christmas_globe: '#17372f',
  silver_bells: '#102443',
  christmas_jewelry_workshop: '#fbf3e8',
  starlight_christmas_hollow: '#132e4b',
  gobble_and_fizz: '#392330',
  pie_please: '#f2dfc9',
  pearl_rose: '#f2e5dc',
  sunset_beach: '#f8e6de',
  rose_champagne: '#f9ede7',
  garnet: '#ffd0c4',
  amber: '#ffe4cf',
  velvet: '#f7c9ff',
  rose_quartz: '#ffd8ff',
}

export function getTeamPhotoPanelColor(
  appearancePreset: string | null | undefined,
  publicSiteSlug: string | null | undefined,
) {
  const preset = normalizeAmethystAppearancePreset(appearancePreset)
  if (preset === 'black_diamond' && isBrittWithBlingPublicSiteSlug(publicSiteSlug)) return '#0a0a0a'
  if (preset === 'gilded_autumn' && publicSiteSlug?.trim().toLowerCase() === 'milehighfizz') return '#91451d'
  return TEAM_PHOTO_PANEL_COLORS[preset]
}
