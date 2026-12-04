import { getPrelaunchPaymentGatePriceId } from '@/lib/prelaunch/payment-gates'
import { getPrelaunchSignWellConfig } from '@/lib/prelaunch/signwell'

type EnvLike = Record<string, string | undefined>

export type PrelaunchGateReadinessStatus = 'blocked' | 'disabled'

export interface PrelaunchGateReadinessItem {
  key: 'sms_campaign' | 'agreement' | 'start_work_fee' | 'launch_fee'
  label: string
  status: PrelaunchGateReadinessStatus
  displayStatus: string
  detail: string
}

function buildSmsCampaignGate(env: EnvLike): PrelaunchGateReadinessItem {
  const campaignApproved = env.SPARKLE_SMS_CAMPAIGN_APPROVED === 'true'
  const numberAssigned = env.SPARKLE_SMS_NUMBER_ASSIGNED === 'true'
  const handsetSmokePassed = env.SPARKLE_SMS_HANDSET_SMOKE_PASSED === 'true'

  if (!campaignApproved) {
    return {
      key: 'sms_campaign',
      label: 'SMS campaign',
      status: 'blocked',
      displayStatus: 'Pending Telnyx review',
      detail:
        'Live SMS is blocked until campaign approval, number attachment, and real handset smoke succeed.',
    }
  }

  if (!numberAssigned) {
    return {
      key: 'sms_campaign',
      label: 'SMS campaign',
      status: 'blocked',
      displayStatus: 'Number assignment pending',
      detail:
        'Telnyx campaign C7BAANX is active, but no sending number has been assigned and verified yet.',
    }
  }

  if (!handsetSmokePassed) {
    return {
      key: 'sms_campaign',
      label: 'SMS campaign',
      status: 'blocked',
      displayStatus: 'Handset smoke pending',
      detail:
        'Telnyx number assignment is complete; live SMS still waits for a controlled handset smoke test.',
    }
  }

  return {
    key: 'sms_campaign',
    label: 'SMS campaign',
    status: 'disabled',
    displayStatus: 'Provider verified',
    detail:
      'Telnyx campaign, number assignment, and handset smoke are verified; automated sends still require per-feature enablement.',
  }
}

export function getPrelaunchGateReadiness(
  env: EnvLike = process.env,
): PrelaunchGateReadinessItem[] {
  const signWellConfig = getPrelaunchSignWellConfig(env)
  const launchPriceId = getPrelaunchPaymentGatePriceId('launch_fee', env)

  return [
    buildSmsCampaignGate(env),
    signWellConfig
      ? {
          key: 'agreement',
          label: 'Agreement gate',
          status: 'disabled',
          displayStatus: 'Send not enabled',
          detail:
            'Agreement sending is waiting for final legal/template review.',
        }
      : {
          key: 'agreement',
          label: 'Agreement gate',
          status: 'blocked',
          displayStatus: 'SignWell not configured',
          detail:
            'Agreement sending is disabled until SignWell config is complete.',
        },
    {
      key: 'start_work_fee',
      label: 'First month',
      status: 'disabled',
      displayStatus: 'Use a monthly payment link',
      detail: 'Your build starts once your first month is paid.',
    },
    launchPriceId
      ? {
          key: 'launch_fee',
          label: 'Launch fee',
          status: 'disabled',
          displayStatus: 'Checkout not enabled',
          detail: 'Checkout is waiting for final Stripe price review.',
        }
      : {
          key: 'launch_fee',
          label: 'Launch fee',
          status: 'blocked',
          displayStatus: 'Stripe price missing',
          detail:
            'Checkout is disabled until the launch-fee price is configured.',
        },
  ]
}
