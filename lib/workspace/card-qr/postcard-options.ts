import type { TeamPhotoFraming } from '@/lib/amethyst/team-photo-framing'

export interface PostcardOptions {
  thankYouFront: boolean
  showProfilePhoto: boolean
}

export interface PostcardProfile extends PostcardOptions {
  hasProfilePhoto: boolean
}

export interface PostcardOptionsSnapshot extends PostcardOptions {
  profilePhotoUrl: string | null
  profilePhotoFraming: TeamPhotoFraming | null
}

export function isPostcardOrderNumber(value: string) {
  return /^SS-POST-[0-9]{6}$/.test(value)
}
