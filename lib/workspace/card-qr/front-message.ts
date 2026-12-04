export const FRONT_MESSAGES = {
  none: 'None',
  thank_you: 'Thank You',
  merry_christmas: 'Merry Christmas',
  happy_holidays: 'Happy Holidays',
  valentines: "Happy Valentine's Day",
  vip: 'VIP',
  custom: 'Custom',
} as const

export type FrontMessage = keyof typeof FRONT_MESSAGES
export const FRONT_MESSAGE_LIMIT = 18

export interface FrontMessageOptions {
  frontMessage?: FrontMessage
  frontMessageCustom?: string
}

export function parseFrontMessage(value: unknown): FrontMessage | undefined {
  return typeof value === 'string' && Object.hasOwn(FRONT_MESSAGES, value)
    ? value as FrontMessage
    : undefined
}

export function cleanPrintText(value: unknown, limit: number) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, limit)
    : ''
}

export function frontMessageText(options: FrontMessageOptions & { thankYouFront?: boolean }) {
  const message = parseFrontMessage(options.frontMessage) ?? (options.thankYouFront ? 'thank_you' : 'none')
  if (message === 'none') return ''
  return message === 'custom'
    ? cleanPrintText(options.frontMessageCustom, FRONT_MESSAGE_LIMIT)
    : FRONT_MESSAGES[message]
}
