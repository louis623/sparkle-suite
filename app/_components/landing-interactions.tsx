import { ArrowRight, Check } from 'lucide-react'
import { QueueLink } from './queue-link'
import styles from './landing-experience.module.css'

export function SparkleSuitePricingCard({ compact = false }: { compact?: boolean }) {
  return (
    <article className={`${styles.offer} ${compact ? styles.compactOffer : ''}`} aria-label="Sparkle Suite pricing">
      <div className={styles.priceCell}>
        <p className={styles.price}><strong>$49.99</strong>/mo</p>
        <p>monthly subscription</p>
      </div>
      <div className={styles.offerSummary}>
        <div><h3>First month: <strong>$49.99</strong></h3><p>Paid after our call.</p></div>
        <p>No setup fee. Your price stays $49.99 a month.</p>
      </div>
      {!compact ? (
        <div className={styles.offerAction}>
          <QueueLink className={styles.primaryButton}>Join the build queue <ArrowRight size={18} aria-hidden="true" /></QueueLink>
          <div><strong>No payment when you join the queue.</strong><p>Join the build queue and I’ll email you to book a quick 30-minute call. Your build starts once your first month is paid.</p></div>
        </div>
      ) : null}
      <p className={styles.finePrint}>Applicable tax is additional.</p>
    </article>
  )
}

export function IncludedFeatures() {
  return <ul className={styles.included} aria-label="Included in Sparkle Suite">{['Your website and themes','Dance Floor','Live Lineup','Live Show Calendar','Team Management','New Rep Onboarding','Nic-Nac rep assistant'].map(item=><li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
}
