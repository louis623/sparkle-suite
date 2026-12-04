import type { TeamPhotoFraming } from '@/lib/amethyst/team-photo-framing'

import type { FrontMessageOptions } from './front-message'

export interface PostcardOptions extends FrontMessageOptions {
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
