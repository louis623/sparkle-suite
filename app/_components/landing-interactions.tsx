import { ArrowRight, Check } from 'lucide-react'
import { sparkleSuitePublicLandingContent } from '@/lib/sparkle-suite/public-landing-content'
import { QueueLink } from './queue-link'
import styles from './landing-experience.module.css'

const { pricing } = sparkleSuitePublicLandingContent
const featureDescriptions = {
  'Your website and themes': 'A branded, mobile-friendly site where customers find your shows.',
  'Dance Floor': 'Customers browse your dancers and send swap requests. You make the final call.',
  'Live Lineup': 'Shoppers follow the order of your live show.',
  'Live Show Calendar': 'Your upcoming lives, in the right time zone.',
  'Team Management': 'Team photos, show names and social links in one place.',
  'New Rep Onboarding': 'A private link for each new team member, with progress tracking.',
  'Nic-Nac rep assistant': 'An assistant that adds and updates your shows and Dance Floor listings.',
} satisfies Record<typeof pricing.included[number], string>

function PricingAmount() {
  return (
    <p className={styles.price}>
      <strong>{pricing.plan.amount}</strong>
      <span>{pricing.plan.term}</span>
    </p>
  )
}

export function SparkleSuitePricingCard({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <article className={styles.compactOffer} aria-label="Sparkle Suite pricing">
        <PricingAmount />
        <p className={styles.pricingFinePrint}>{pricing.plan.taxNote}</p>
      </article>
    )
  }

  return (
    <article className={styles.offer} aria-label="Sparkle Suite pricing">
      <div className={styles.pricingLead}>
        <p className={styles.pricingEyebrow}>{pricing.eyebrow}</p>
        <h2 className={styles.pricingTitle} id="pricing-title">Your site and tools, <em>one price.</em></h2>
        <PricingAmount />
        <QueueLink href={pricing.primaryCta.href} className={`${styles.primaryButton} ${styles.pricingButton}`}>
          {pricing.primaryCta.label} <ArrowRight size={18} aria-hidden="true" />
        </QueueLink>
        <p className={styles.pricingFinePrint}>{pricing.body}</p>
      </div>
      <div className={styles.pricingFeatures}>
        <h3>What you get</h3>
        <IncludedFeatures withDescriptions />
        <p className={`${styles.pricingFinePrint} ${styles.pricingComingSoon}`}>{pricing.comingSoon}</p>
      </div>
    </article>
  )
}

export function IncludedFeatures({ withDescriptions = false }: { withDescriptions?: boolean } = {}) {
  return (
    <ul className={withDescriptions ? styles.pricingItems : styles.included} role="list" aria-label="Included in Sparkle Suite">
      {pricing.included.map((item) => (
        <li key={item}>
          {withDescriptions ? (
            <>
              <span className={styles.featureCheck}><Check size={12} strokeWidth={3.2} aria-hidden="true" /></span>
              <strong>{item}</strong>
              <p>{featureDescriptions[item]}</p>
            </>
          ) : (
            <><Check size={18} aria-hidden="true" />{item}</>
          )}
        </li>
      ))}
    </ul>
  )
}
