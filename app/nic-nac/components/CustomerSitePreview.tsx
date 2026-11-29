import { Eye } from 'lucide-react'
import styles from './CustomerSitePreview.module.css'

export const SITE_ADDRESS_NOT_SET = 'Site address not set'

export function CustomerSitePreview({
  href,
  page = 'your homepage',
  describedBy,
}: {
  href?: string | null
  page?: 'your homepage' | 'Dance Floor' | 'Join Team'
  describedBy?: string
}) {
  const label = `Preview ${page}, saved site, opens in a new tab`
  const content = <><Eye size={16} aria-hidden="true" /> Preview</>

  return href ? (
    <a className={styles.control} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
      {content}
    </a>
  ) : (
    <button className={styles.control} type="button" disabled aria-label={label} aria-describedby={describedBy}>
      {content}
    </button>
  )
}
