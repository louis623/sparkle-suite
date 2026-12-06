// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountSecurityCard } from '@/app/nic-nac/components/AccountSecurityCard'

const { rpc, updateUser, getUser, signInWithPassword, signOut } = vi.hoisted(() => ({
  rpc: vi.fn(),
  updateUser: vi.fn(),
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ rpc, auth: { updateUser, getUser } }),
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { signInWithPassword, signOut } }),
}))

describe('Workspace account password card', () => {
  let root: Root
  let host: HTMLDivElement

  beforeEach(() => {
    vi.stubGlobal('React', React)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
    vi.resetAllMocks()
  })

  async function renderCard(hasPassword: boolean) {
    rpc.mockResolvedValue({ data: hasPassword, error: null })
    await act(() => root.render(<AccountSecurityCard />))
  }

  function field(name: string) {
    return host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  }

  it('sets a first password without a current password and switches to Change password after success', async () => {
    await renderCard(false)
    expect(rpc).toHaveBeenCalledWith('account_has_password')
    expect(host.querySelector('h2')?.textContent).toBe('Set a password')
    expect(host.querySelector('[type="submit"]')?.textContent).toBe('Set a password')
    expect(field('currentPassword')).toBeNull()
    expect(host.querySelector('section + p')?.textContent).toBe(
      'This is also your Sparkle Finder password. Sign in on yoursparklefinder.com with the same email and password.',
    )

    updateUser.mockResolvedValue({ error: null })
    field('newPassword').value = field('newPasswordConfirm').value = 'FixtureStrong!Password123'
    await act(() => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(getUser).not.toHaveBeenCalled()
    expect(updateUser).toHaveBeenCalledWith({ password: 'FixtureStrong!Password123' })
    expect(host.querySelector('h2')?.textContent).toBe('Change password')
    expect(field('currentPassword')).not.toBeNull()
    expect(field('newPassword').value).toBe('')
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Password set')
  })

  it('labels the existing-password form Change password and verifies the current password before saving', async () => {
    await renderCard(true)
    expect(host.querySelector('h2')?.textContent).toBe('Change password')
    expect(host.querySelector('[type="submit"]')?.textContent).toBe('Change password')
    expect(field('currentPassword')?.autocomplete).toBe('current-password')
    expect(field('newPassword').autocomplete).toBe('new-password')

    getUser.mockResolvedValue({ data: { user: { id: 'user-1', email: 'fixture@example.test' } } })
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: new Error('invalid') })
    field('currentPassword').value = 'IncorrectFixturePassword'
    field('newPassword').value = field('newPasswordConfirm').value = 'FixtureStrong!Password123'
    await act(() => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'fixture@example.test',
      password: 'IncorrectFixturePassword',
    })
    expect(updateUser).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be verified')

    signInWithPassword.mockResolvedValue({ data: { user: { id: 'user-1' }, session: {} }, error: null })
    updateUser.mockResolvedValue({ error: null })
    field('currentPassword').value = 'CorrectFixturePassword'
    await act(() => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(updateUser).toHaveBeenCalledWith({
      password: 'FixtureStrong!Password123',
      current_password: 'CorrectFixturePassword',
    })
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Your password has been updated.')
  })

  it('updates each eye button label and only exposes the field it controls', async () => {
    await renderCard(true)
    const names = ['currentPassword', 'newPassword', 'newPasswordConfirm']
    const submit = vi.fn()
    host.querySelector('form')!.addEventListener('submit', submit)
    for (const name of names) {
      const input = field(name)
      const button = host.querySelector<HTMLButtonElement>(`button[aria-controls="${input.id}"]`)!
      input.value = 'typed fixture'
      expect(input.type).toBe('password')
      expect(button.getAttribute('aria-label')).toBe('Show password')
      await act(() => button.click())
      expect(input.type).toBe('text')
      expect(input.value).toBe('typed fixture')
      expect(button.getAttribute('aria-label')).toBe('Hide password')
      for (const other of names.filter((other) => other !== name)) {
        expect(field(other).type).toBe('password')
      }
      await act(() => button.click())
      expect(input.type).toBe('password')
      expect(button.getAttribute('aria-label')).toBe('Show password')
    }
    expect(submit).not.toHaveBeenCalled()
  })
})
