import { useId, useLayoutEffect, useRef } from 'react'
import { frontMessageText } from '@/lib/workspace/card-qr/front-message'
import { cardQrShipAddressSummary, type CardQrShipAddress } from '@/lib/workspace/card-qr/ship-address'
import type { PrintCartItem } from '@/lib/workspace/card-qr/print-cart-types'
import styles from './CardQrTool.module.css'

const money = (cents: number) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
}).format(cents / 100)

export function CardQrOrderBar({ items, address, busy, error, onEdit, onRemove, onAddress, onCheckout }: {
  items: PrintCartItem[]
  address: CardQrShipAddress | null
  busy: boolean
  error: string | null
  onEdit: (item: PrintCartItem) => void
  onRemove: (id: string) => void
  onAddress: () => void
  onCheckout: () => void
}) {
  const orderBar = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const outside = useRef(false)
  const title = useId()
  const total = money(items.reduce((sum, item) => sum + item.amountCents, 0))
  const count = items.length + (items.length === 1 ? ' item' : ' items')

  useLayoutEffect(() => {
    const bar = orderBar.current
    const tabs = document.querySelector('[data-workspace-tab-bar]')
    if (!bar || !tabs || typeof ResizeObserver === 'undefined') return

    const root = document.documentElement
    const measure = () => {
      root.style.setProperty('--workspace-tab-bar-height', `${tabs.getBoundingClientRect().height}px`)
      root.style.setProperty('--card-qr-order-bar-height', `${bar.getBoundingClientRect().height}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(tabs, { box: 'border-box' })
    observer.observe(bar, { box: 'border-box' })
    return () => {
      observer.disconnect()
      root.style.removeProperty('--workspace-tab-bar-height')
      root.style.removeProperty('--card-qr-order-bar-height')
    }
  }, [])

  function dismissThen(action: () => void) {
    dialog.current?.close()
    action()
  }
  function isOutside(event: React.PointerEvent<HTMLDialogElement>) {
    if (event.currentTarget !== event.target) return false
    const rect = event.currentTarget.getBoundingClientRect()
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
  }
  return (
    <>
      <div ref={orderBar} className={styles.orderBar} data-card-qr-order-bar="" aria-label="Your order">
        <div aria-live="polite"><strong>Your order · {count}</strong><span>{total} all-in</span></div>
        <button type="button" className={styles.button + ' ' + styles.buttonPrimary} aria-haspopup="dialog"
          onClick={() => { dialog.current?.showModal(); closeButton.current?.focus() }}>Review order</button>
      </div>
      <dialog ref={dialog} className={styles.orderDrawer} aria-labelledby={title} closedby="any"
        onPointerDown={event => { outside.current = !('closedBy' in event.currentTarget) && isOutside(event) }}
        onPointerCancel={() => { outside.current = false }}
        onPointerUp={event => {
          if (outside.current && isOutside(event)) event.currentTarget.close()
          outside.current = false
        }}>
        <header className={styles.orderDrawerHeader}>
          <h1 id={title}>Your order <span>{items.length}</span></h1>
          <button ref={closeButton} type="button" className={styles.button} aria-label="Close order"
            onClick={() => dialog.current?.close()}>×</button>
        </header>
        <div className={styles.orderDrawerBody}>
          {items.length ? (
            <ul className={styles.orderList}>
              {items.map(item => {
                const fields = item.design.fields
                const options = [
                  fields.name && 'name', fields.email && 'email', fields.website && 'website',
                  fields.textLink && 'text line', fields.discount && 'discount code line',
                  item.postcardOptions?.showProfilePhoto && 'photo',
                  item.socials.length ? item.socials.length + (item.socials.length === 1 ? ' social account' : ' social accounts') : '',
                ].filter(Boolean)
                return (
                  <li key={item.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.thumbnail} alt="" loading="lazy" width={88} height={58} />
                    <div>
                      <strong>{item.product === 'postcards' ? 'Postcards' : 'Business cards'} · {item.quantity.toLocaleString('en-US')}</strong>
                      <p>{item.themeLabel} · {frontMessageText(item.postcardOptions ?? item.design) || 'No front message'}</p>
                      {options.length ? <p>Back · {options.join(', ')}</p> : null}
                      <p>Proof saved {new Date(item.approvedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                      <div className={styles.orderLineActions}>
                        <button type="button" disabled={busy} onClick={() => dismissThen(() => onEdit(item))}>Edit</button>
                        <button type="button" disabled={busy} onClick={() => onRemove(item.id)}>Remove</button>
                      </div>
                    </div>
                    <strong>{money(item.amountCents)}</strong>
                  </li>
                )
              })}
            </ul>
          ) : <p>Add a print pack to start your order.</p>}
          <div className={styles.orderShipTo}>
            <span>{address ? 'Ship everything to ' + cardQrShipAddressSummary(address) : 'Add a shipping address before checkout.'}</span>
            <button type="button" disabled={busy} onClick={() => dismissThen(onAddress)}>{address ? 'Edit' : 'Add address'}</button>
          </div>
        </div>
        <footer className={styles.orderDrawerFooter}>
          <div><strong>Total</strong><strong>{total}</strong></div>
          <p>All-in print, tax and UPS Ground. One Stripe payment.</p>
          {error ? <p role="alert" className={styles.error}>{error}</p> : null}
          <button type="button" className={styles.button + ' ' + styles.buttonPrimary}
            disabled={!items.length || !address || busy} onClick={onCheckout}>
            {busy ? 'Working…' : 'Checkout ' + total}
          </button>
          <p>After payment you get an order number by email. Prints ship in about 14 business days.</p>
          <button type="button" className={styles.button} onClick={() => dialog.current?.close()}>Keep building</button>
        </footer>
      </dialog>
    </>
  )
}
