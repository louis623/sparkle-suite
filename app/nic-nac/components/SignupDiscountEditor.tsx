'use client'

import { useId, useRef, useState } from 'react'
import {
  copySignupDiscountCode,
  normalizeSignupDiscountCode,
  normalizeSignupDiscountOffer,
  presentSignupDiscount,
  SIGNUP_DISCOUNT_MESSAGE_MAX,
  SIGNUP_DISCOUNT_OFFER_MAX,
} from '@/lib/public-site/signup-discount'
import type { SiteSettingsDraft } from './DashboardPlaceholder'
import {
  discountCodeFieldError,
  discountMessageFieldError,
  discountOfferFieldError,
  SITE_FIELD_IDS,
} from './site-settings-save'
import styles from './DashboardPlaceholder.module.css'

const PRESET_OFFERS = ['10% off', '15% off', 'Free shipping']

function SignupDiscountCodePreview({ code, label }: { code: string; label: string }) {
  const codeRef = useRef<HTMLElement>(null)
  const [feedback, setFeedback] = useState('')

  async function copy() {
    const outcome = await copySignupDiscountCode(code, codeRef.current)
    setFeedback(outcome === 'clipboard' ? 'Copied!' : outcome === 'selected' ? 'Code selected. Copy it to use it.' : 'Select the code to copy it.')
  }

  return (
    <figure>
      <div className={styles.signupPreviewCard}>
        <strong>{label}</strong>
        <div className={styles.signupPreviewCode}>
          <code ref={codeRef} tabIndex={-1}>{code}</code>
          <button type="button" aria-label={`Copy ${code}`} onClick={() => void copy()}>Copy</button>
        </div>
        <p className={styles.signupCopyFeedback} role="status">{feedback}</p>
      </div>
      <figcaption>2. Right after your customer joins</figcaption>
    </figure>
  )
}

export function SignupDiscountEditor({
  draft,
  savedMessage,
  codeError,
  messageError,
  onDraftChange,
  onFieldBlur,
}: {
  draft: SiteSettingsDraft
  savedMessage?: string | null
  codeError: string | null
  messageError: string | null
  onDraftChange?: (patch: Partial<SiteSettingsDraft>) => void
  onFieldBlur: (id: string, label: string, message: string | null) => void
}) {
  const id = useId()
  const [editingCustomOffer, setEditingCustomOffer] = useState(false)
  const [noteOpen, setNoteOpen] = useState<boolean | null>(null)
  const showNote = noteOpen ?? Boolean(savedMessage?.trim())
  const enabled = draft.signupDiscountEnabled === true
  const code = draft.signupDiscountCode ?? ''
  const offer = draft.signupDiscountOffer ?? ''
  const message = draft.signupDiscountMessage ?? ''
  const presetOffer = PRESET_OFFERS.find((preset) => preset === offer)
  const customOffer = editingCustomOffer || (offer.trim() !== '' && !presetOffer)
  const offerError = discountOfferFieldError(offer)
  const codeValid = Boolean(normalizeSignupDiscountCode(code))
  const preview = enabled ? presentSignupDiscount(draft) : null
  const previewOffer = (normalizeSignupDiscountOffer(offer) ?? 'thank-you discount').replace(/\.$/, '')
  const offHintId = `${id}-off-hint`
  const codeHintId = `${id}-code-hint`
  const codeErrorId = `${SITE_FIELD_IDS.discountCode}-error`
  const offerErrorId = `${SITE_FIELD_IDS.discountOffer}-error`
  const messageErrorId = `${SITE_FIELD_IDS.discountMessage}-error`

  return (
    <div className={styles.signupEditor}>
      <div className={`${styles.signupPanel} ${styles.signupSwitchRow}`} data-site-field="signup-switch">
        <div>
          <label htmlFor={`${id}-switch`} className={styles.siteDialogSectionTitle}>Give new sign-ups a thank-you code.</label>
          <p id={`${id}-switch-hint`}>Your customer sees it right after joining your list.</p>
        </div>
        <div className={styles.signupSwitchControl}>
          <span aria-hidden="true" className={styles.signupSwitchChip} data-on={enabled}>{enabled ? 'On' : 'Off'}</span>
          <input
            id={`${id}-switch`}
            type="checkbox"
            role="switch"
            className={styles.signupSwitch}
            data-site-control="signup-switch"
            checked={enabled}
            aria-describedby={enabled ? `${id}-switch-hint` : `${id}-switch-hint ${offHintId}`}
            onChange={(event) => onDraftChange?.({ signupDiscountEnabled: event.target.checked })}
            {...{ switch: '' }}
          />
        </div>
      </div>
      <div className={styles.signupContent} data-discount-off={!enabled}>
        <div className={styles.signupPanel}>
          {!enabled ? <p id={offHintId} className={styles.helperNote}>Turn on to use the code, offer, and thank-you note.</p> : null}
          <div className={styles.signupField} data-site-field="discount-code">
            <label htmlFor={SITE_FIELD_IDS.discountCode} className={styles.searchLabel}>Your code</label>
            <div className={styles.signupCodeInput} data-valid={codeValid}>
              <input
                id={SITE_FIELD_IDS.discountCode}
                data-site-control="discount-code"
                value={code}
                maxLength={40}
                placeholder="WELCOME10"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? `${codeHintId} ${codeErrorId}` : codeHintId}
                onBlur={() => onFieldBlur(SITE_FIELD_IDS.discountCode, 'Discount code', discountCodeFieldError(code, enabled))}
                onChange={(event) => onDraftChange?.({ signupDiscountCode: event.target.value })}
              />
              {codeValid ? <span><span aria-hidden="true">✓ </span>Looks good</span> : null}
            </div>
            <p id={codeHintId} className={styles.helperNote}>
              Type it exactly as it&apos;s set up in your Bomb Party store. <strong>Suite shows the code but can&apos;t create it.</strong>
            </p>
            {codeError ? <span id={codeErrorId} className={styles.fieldError} role="status">{codeError}</span> : null}
          </div>
          <fieldset className={styles.signupOffers} data-site-field="discount-offer">
            <legend className={styles.searchLabel}>What it gets your customer</legend>
            <div className={styles.signupOfferChips}>
              {PRESET_OFFERS.map((preset) => (
                <label key={preset}>
                  <input
                    className={styles.visuallyHidden}
                    type="radio"
                    name={`${id}-offer`}
                    checked={!customOffer && presetOffer === preset}
                    onChange={() => {
                      setEditingCustomOffer(false)
                      onDraftChange?.({ signupDiscountOffer: preset })
                    }}
                  />
                  <span>{preset}</span>
                </label>
              ))}
              <label>
                <input
                  className={styles.visuallyHidden}
                  type="radio"
                  name={`${id}-offer`}
                  checked={customOffer}
                  onChange={() => setEditingCustomOffer(true)}
                />
                <span>Something else…</span>
              </label>
            </div>
            {customOffer ? (
              <div className={styles.signupField}>
                <label htmlFor={SITE_FIELD_IDS.discountOffer} className={styles.searchLabel}>Your offer</label>
                <input
                  id={SITE_FIELD_IDS.discountOffer}
                  data-site-control="discount-offer"
                  value={offer}
                  maxLength={SIGNUP_DISCOUNT_OFFER_MAX}
                  aria-invalid={Boolean(offerError)}
                  aria-describedby={offerError ? offerErrorId : undefined}
                  onBlur={() => onFieldBlur(SITE_FIELD_IDS.discountOffer, 'Discount offer', offerError)}
                  onChange={(event) => onDraftChange?.({ signupDiscountOffer: event.target.value })}
                />
                {offerError ? <span id={offerErrorId} className={styles.fieldError} role="status">{offerError}</span> : null}
              </div>
            ) : null}
          </fieldset>
          <details
            className={styles.signupNote}
            open={showNote}
            data-site-field="discount-message"
            onToggle={(event) => {
              const open = event.currentTarget.open
              if (open !== showNote) setNoteOpen(open)
            }}
          >
            <summary>Add your own thank-you note <span>(optional)</span></summary>
            <div className={styles.signupField}>
              <label htmlFor={SITE_FIELD_IDS.discountMessage} className={styles.visuallyHidden}>Thank-you note</label>
              <textarea
                id={SITE_FIELD_IDS.discountMessage}
                data-site-control="discount-message"
                value={message}
                maxLength={SIGNUP_DISCOUNT_MESSAGE_MAX}
                rows={2}
                aria-invalid={Boolean(messageError)}
                aria-describedby={messageError ? messageErrorId : undefined}
                onBlur={() => onFieldBlur(SITE_FIELD_IDS.discountMessage, 'Discount message', discountMessageFieldError(message))}
                onChange={(event) => onDraftChange?.({ signupDiscountMessage: event.target.value })}
              />
              {messageError ? <span id={messageErrorId} className={styles.fieldError} role="status">{messageError}</span> : null}
            </div>
          </details>
        </div>
        <section className={styles.signupPreview} aria-labelledby={`${id}-preview`}>
          <h2 id={`${id}-preview`} className={styles.lookEyebrow}>What your customer sees</h2>
          <div className={styles.signupPreviewGrid} data-has-code={Boolean(preview)}>
            <figure>
              <div className={styles.signupPreviewCard}>
                <p className={styles.lookEyebrow}>Stay in the loop</p>
                <h3 className={styles.siteDialogSectionTitle}>Never miss a show.</h3>
                <p>Help me build shows around what you love. Share a few details and I&apos;ll send you show reminders, new drop alerts and updates, and I&apos;ll never share your info.</p>
                {preview ? <p className={styles.signupPreviewOffer}>Sign up today for a one-time {previewOffer}.</p> : null}
                <span className={styles.signupPreviewJoin}>Join my list</span>
              </div>
              <figcaption>1. On the sign-up card</figcaption>
            </figure>
            {preview ? <SignupDiscountCodePreview key={preview.code} {...preview} /> : null}
          </div>
          {!enabled ? <p className={styles.helperNote}>Customers will see the code once you turn this on.</p> : null}
        </section>
      </div>
    </div>
  )
}
