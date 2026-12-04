import type { SupabaseClient } from '@supabase/supabase-js'
import { ServiceError } from '@/lib/services/errors'
import { normalizeTeamPhotoFraming, type TeamPhotoFraming } from '@/lib/amethyst/team-photo-framing'
import { cleanPrintText, FRONT_MESSAGE_LIMIT, parseFrontMessage } from './front-message'
import type { PostcardOptions, PostcardProfile, PostcardOptionsSnapshot } from './postcard-options'

const invalidOptions = () => new ServiceError({
  code: 'POSTCARD_OPTIONS_INVALID',
  message: 'Expected two boolean postcard options.',
  userMessage: 'Choose the postcard options again and retry.',
  statusCode: 400,
})

export function readPostcardOptions(value: unknown): PostcardOptions {
  if (!value || typeof value !== 'object') throw invalidOptions()
  const options = value as Partial<PostcardOptions>
  if (typeof options.thankYouFront !== 'boolean' || typeof options.showProfilePhoto !== 'boolean') throw invalidOptions()
  const frontMessage = parseFrontMessage(options.frontMessage)
  return {
    thankYouFront: frontMessage ? frontMessage === 'thank_you' : options.thankYouFront,
    showProfilePhoto: options.showProfilePhoto,
    ...(frontMessage ? { frontMessage, frontMessageCustom: cleanPrintText(options.frontMessageCustom, FRONT_MESSAGE_LIMIT) } : {}),
  }
}

export async function loadPostcardProfile(db: SupabaseClient, repId: string, hasProfilePhoto: boolean): Promise<PostcardProfile> {
  const { data, error } = await db.from('rep_postcard_profiles')
    .select('thank_you_front, show_profile_photo, front_message, front_message_custom').eq('rep_id', repId).maybeSingle()
  if (error) throw new ServiceError({
    code: 'POSTCARD_PROFILE_READ_FAILED',
    message: 'Could not load postcard profile.',
    userMessage: 'Could not load your postcard choices. Try again in a moment.',
    statusCode: 503,
    cause: error,
  })
  return {
    thankYouFront: data?.thank_you_front ?? false,
    showProfilePhoto: hasProfilePhoto && (data?.show_profile_photo ?? true),
    hasProfilePhoto,
    ...(data?.front_message ? {
      frontMessage: parseFrontMessage(data.front_message),
      frontMessageCustom: data.front_message_custom ?? '',
    } : {}),
  }
}

export async function savePostcardProfile(db: SupabaseClient, repId: string, options: PostcardOptions, hasProfilePhoto: boolean) {
  const row = {
    rep_id: repId,
    thank_you_front: options.thankYouFront,
    front_message: options.frontMessage ?? (options.thankYouFront ? 'thank_you' : null),
    front_message_custom: options.frontMessageCustom || null,
    show_profile_photo: options.showProfilePhoto,
    updated_at: new Date().toISOString(),
  }
  // With no site portrait, leave the photo preference alone so a later portrait is on by default.
  const update = { ...row, show_profile_photo: hasProfilePhoto ? row.show_profile_photo : undefined }
  const { error } = await db.from('rep_postcard_profiles').upsert([update], { defaultToNull: false })
  if (error) throw new ServiceError({
    code: 'POSTCARD_PROFILE_SAVE_FAILED',
    message: 'Could not save postcard profile.',
    userMessage: 'Could not save your postcard choices. Try again in a moment.',
    statusCode: 503,
    cause: error,
  })
}

export function snapshotPostcardOptions(options: PostcardOptions, settings: {
  profilePhotoUrl?: string | null
  profilePhotoFraming?: Partial<TeamPhotoFraming> | null
}): PostcardOptionsSnapshot {
  const url = options.showProfilePhoto ? settings.profilePhotoUrl?.trim() || null : null
  return {
    thankYouFront: options.thankYouFront,
    ...(options.frontMessage ? { frontMessage: options.frontMessage, frontMessageCustom: options.frontMessageCustom } : {}),
    showProfilePhoto: Boolean(url),
    profilePhotoUrl: url,
    profilePhotoFraming: url ? normalizeTeamPhotoFraming(settings.profilePhotoFraming) : null,
  }
}
