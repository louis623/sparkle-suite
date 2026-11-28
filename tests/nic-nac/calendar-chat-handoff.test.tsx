// @vitest-environment jsdom
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DefaultChatTransport } from 'ai'
import { expect, it, vi } from 'vitest'
import { NicNacChatBody } from '@/app/nic-nac/components/NicNacChatBody'
import { ShowCalendarEditor } from '@/app/nic-nac/components/ShowCalendarEditor'

it.each([false, true])('hands the calendar draft to the composer (phone: %s)', async (phone) => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query.includes('767px'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  const dialogMethods = {
    show: vi.fn(function (this: HTMLDialogElement) { this.open = true }),
    showModal: vi.fn(function (this: HTMLDialogElement) { this.open = true }),
    close: vi.fn(function (this: HTMLDialogElement) { this.open = false }),
  }
  for (const [name, value] of Object.entries(dialogMethods)) {
    Object.defineProperty(HTMLDialogElement.prototype, name, { configurable: true, value })
  }
  const fetch = vi.fn()
  const transport = new DefaultChatTransport({ fetch })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)

  function CalendarAndChat() {
    const [chatOpen, setChatOpen] = useState(!phone)
    const [draftPrompt, setDraftPrompt] = useState<string | null>(null)
    return <>
      <ShowCalendarEditor
        selection={{ day: '2030-01-15' }}
        zone="America/New_York"
        readOnly={false}
        events={[]}
        range={{ from: '2030-01-01', to: '2030-02-01', complete: true }}
        onClose={() => {}}
        onDuplicate={() => {}}
        onChanged={() => {}}
        onAskNicNac={(draft) => { setDraftPrompt(draft); setChatOpen(true) }}
      />
      {chatOpen ? <>
        <NicNacChatBody
          conversationId="test"
          transport={transport}
          initialMessages={[]}
          onChatStateChange={() => {}}
          onRolloverRecommended={async () => false}
          resetSignal="test"
          draftPrompt={draftPrompt}
          onDraftPromptConsumed={() => setDraftPrompt(null)}
        />
        {phone ? <button onClick={() => setChatOpen(false)}>Close chat</button> : null}
      </> : null}
    </>
  }

  async function click(label: string) {
    const button = [...host.querySelectorAll('button')].find((item) => item.textContent === label)
    expect(button).toBeDefined()
    await act(async () => { button!.click() })
  }

  try {
    await act(async () => { root.render(<CalendarAndChat />) })
    expect(phone ? dialogMethods.showModal : dialogMethods.show).toHaveBeenCalledOnce()
    expect(phone ? dialogMethods.show : dialogMethods.showModal).not.toHaveBeenCalled()
    const showName = host.querySelector<HTMLInputElement>('dialog input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(showName, 'Pink Party')
      showName.dispatchEvent(new Event('input', { bubbles: true }))
      host.querySelector<HTMLInputElement>('dialog input[type="checkbox"]')!.click()
    })

    await click('Ask Nic-Nac')
    const composer = host.querySelector('textarea')!
    expect(composer.value).toContain('Show name: Pink Party')
    expect(composer.value).toContain('TikTok')
    expect(composer.value).toContain('2030-01-15 at 7:00 PM')
    expect(document.activeElement).toBe(composer)
    expect(fetch).not.toHaveBeenCalled()

    if (phone) {
      expect(host.querySelector('dialog')).toBeNull()
      await click('Close chat')
      await click('Resume calendar draft')
    }
    expect(host.querySelector('dialog')?.open).toBe(true)
    expect(host.querySelector<HTMLInputElement>('dialog input')?.value).toBe('Pink Party')
    expect(host.querySelector<HTMLInputElement>('dialog input[type="checkbox"]')?.checked).toBe(true)
  } finally {
    await act(async () => { root.unmount() })
    host.remove()
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    for (const name of Object.keys(dialogMethods)) Reflect.deleteProperty(HTMLDialogElement.prototype, name)
    vi.unstubAllGlobals()
  }
})
