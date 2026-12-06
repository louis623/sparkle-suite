'use client'

import { Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, type FormEvent, useEffect, useState } from 'react'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import {
  getNewPasswordValidationError,
  getPasswordMinLength,
  getPasswordRequirements,
} from '@/lib/auth/password-policy'
import { createClient } from '@/lib/supabase/client'
import styles from './DashboardPlaceholder.module.css'

type PasswordFieldName = 'currentPassword' | 'newPassword' | 'newPasswordConfirm'

function PasswordField({
  name,
  label,
  visible,
  onToggle,
  ...inputProps
}: Pick<ComponentProps<'input'>, 'autoComplete' | 'minLength' | 'disabled' | 'aria-describedby'> & {
  name: PasswordFieldName
  label: string
  visible: boolean
  onToggle: () => void
}) {
  const id = `account-${name}`
  const Icon = visible ? EyeOff : Eye

  return (
    <div className={styles.sortFieldWide}>
      <label className={styles.searchLabel} htmlFor={id}>{label}</label>
      <div className={styles.accountPasswordInput}>
        <input
          {...inputProps}
          id={id}
          className={styles.searchInput}
          name={name}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <button
          type="button"
          className={styles.accountPasswordToggle}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-controls={id}
          onClick={onToggle}
          disabled={inputProps.disabled}
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function AccountSecurityCard({
  mutationsDisabled = false,
}: {
  mutationsDisabled?: boolean
} = {}) {
  const [hasPassword, setHasPassword] = useState<boolean | null>(null)
  const [visible, setVisible] = useState<Partial<Record<PasswordFieldName, boolean>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (mutationsDisabled) return

    let ignore = false
    async function loadPasswordStatus() {
      try {
        const { data, error } = await createClient().rpc('account_has_password')
        if (error || typeof data !== 'boolean') throw new Error()
        if (!ignore) setHasPassword(data)
      } catch {
        if (!ignore) setError('Unable to check your password status. Reload the page to try again.')
      }
    }
    void loadPasswordStatus()

    return () => { ignore = true }
  }, [mutationsDisabled])

  const disabled = busy || mutationsDisabled || hasPassword === null
  const action = hasPassword ? 'Change password' : 'Set a password'

  function togglePassword(name: PasswordFieldName) {
    setVisible((previous) => ({ ...previous, [name]: !previous[name] }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    const form = event.currentTarget
    const data = new FormData(form)
    const newPassword = String(data.get('newPassword') ?? '')
    const newPasswordConfirm = String(data.get('newPasswordConfirm') ?? '')
    const currentPassword = hasPassword ? String(data.get('currentPassword') ?? '') : null

    setBusy(true)
    setError(null)
    setMessage(null)

    try {
      const validationError = getNewPasswordValidationError(newPassword, newPasswordConfirm)
      if (validationError) throw new Error(validationError)

      const supabase = createClient()
      if (currentPassword !== null) {
        if (!currentPassword) throw new Error('Enter your current password.')
        const { data: { user }, error } = await supabase.auth.getUser()
        if (error || !user?.email) throw new Error('Unable to verify your current password.')

        // Verify in memory because Auth can be configured to ignore current_password.
        const verifier = createSupabaseClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
        )
        const result = await verifier.auth.signInWithPassword({ email: user.email, password: currentPassword })
        if (result.data.session) await verifier.auth.signOut({ scope: 'local' })
        if (result.error || result.data.user?.id !== user.id) {
          throw new Error('Your current password could not be verified.')
        }
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
        ...(currentPassword !== null ? { current_password: currentPassword } : {}),
      })
      if (updateError) throw updateError

      form.reset()
      setVisible({})
      setHasPassword(true)
      setMessage('Your password has been updated.')
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Unable to update your password.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className={styles.accountBillingCard} aria-labelledby="account-security-title">
        <div className={styles.workspaceSectionHeader}>
          <div>
            <h2 className={`${styles.cardTitle} ${styles.accountPasswordTitle}`} id="account-security-title">
              {hasPassword === null ? 'Password & security' : action}
            </h2>
            <div className={styles.accountMuted}>
              {hasPassword === false
                ? 'Set the password you use to sign in to Sparkle Suite.'
                : 'Change the password you use to sign in to Sparkle Suite.'}
            </div>
          </div>
        </div>

        <form className={styles.siteSettingsSection} onSubmit={handleSubmit}>
          {hasPassword ? (
            <PasswordField
              name="currentPassword"
              label="Current password"
              autoComplete="current-password"
              disabled={disabled}
              visible={Boolean(visible.currentPassword)}
              onToggle={() => togglePassword('currentPassword')}
            />
          ) : null}
          <PasswordField
            name="newPassword"
            label="New password"
            autoComplete="new-password"
            minLength={getPasswordMinLength()}
            aria-describedby="account-password-requirements"
            disabled={disabled}
            visible={Boolean(visible.newPassword)}
            onToggle={() => togglePassword('newPassword')}
          />
          <PasswordField
            name="newPasswordConfirm"
            label="Confirm new password"
            autoComplete="new-password"
            minLength={getPasswordMinLength()}
            aria-describedby="account-password-requirements"
            disabled={disabled}
            visible={Boolean(visible.newPasswordConfirm)}
            onToggle={() => togglePassword('newPasswordConfirm')}
          />
          <p id="account-password-requirements" className={styles.accountMuted}>
            {getPasswordRequirements()}
          </p>

          {error ? (
            <div className={styles.actionError} role="alert">
              {error}
            </div>
          ) : null}
          {message ? (
            <div className={styles.helperMessage} role="status">
              {message}
            </div>
          ) : null}

          <div className={styles.actionRow}>
            <button
              type="submit"
              className={styles.actionButton}
              disabled={disabled}
            >
              {busy ? 'Updating password...' : hasPassword === null ? 'Update password' : action}
            </button>
          </div>
        </form>
      </section>
      <p className={`${styles.accountMuted} ${styles.accountPasswordFinderNote}`}>
        {"This is also your Sparkle Finder password. Use it with the 'Sparkle Suite rep?' button on yoursparklefinder.com."}
      </p>
    </>
  )
}

export default AccountSecurityCard
