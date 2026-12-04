// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { CardQrOrderBar } from '@/app/nic-nac/components/CardQrOrderBar'

const components = 'app/nic-nac/components/'

it('updates the measured bar heights on resize and clears them when the cart leaves', () => {
  const tabs = document.createElement('div')
  tabs.setAttribute('data-workspace-tab-bar', '')
  const host = document.createElement('div')
  document.body.append(tabs, host)
  const reactRoot = createRoot(host)
  const style = document.documentElement.style
  const observe = vi.fn()
  const disconnect = vi.fn()
  let resize = () => {}
  let tabHeight = 58
  let orderHeight = 68
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class {
    constructor(measure: () => void) { resize = measure }
    observe = observe
    disconnect = disconnect
  })
  const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, 360, this === tabs ? tabHeight : orderHeight)
  })

  try {
    act(() => reactRoot.render(
      <CardQrOrderBar items={[]} address={null} busy={false} error={null}
        onEdit={vi.fn()} onRemove={vi.fn()} onAddress={vi.fn()} onCheckout={vi.fn()} />,
    ))
    const orderBar = host.querySelector('[data-card-qr-order-bar]')
    expect(orderBar?.getAttribute('aria-label')).toBe('Your order')
    expect(observe).toHaveBeenCalledWith(tabs, { box: 'border-box' })
    expect(observe).toHaveBeenCalledWith(orderBar, { box: 'border-box' })
    expect(style.getPropertyValue('--workspace-tab-bar-height')).toBe('58px')
    expect(style.getPropertyValue('--card-qr-order-bar-height')).toBe('68px')

    tabHeight = 82
    orderHeight = 74
    resize()
    expect(style.getPropertyValue('--workspace-tab-bar-height')).toBe('82px')
    expect(style.getPropertyValue('--card-qr-order-bar-height')).toBe('74px')
  } finally {
    act(() => reactRoot.unmount())
    tabs.remove()
    host.remove()
    measure.mockRestore()
    vi.unstubAllGlobals()
  }
  expect(disconnect).toHaveBeenCalledOnce()
  expect(style.getPropertyValue('--workspace-tab-bar-height')).toBe('')
  expect(style.getPropertyValue('--card-qr-order-bar-height')).toBe('')
})

it('adds tab clearance and scroll padding at the fixed tab breakpoint while preserving the base offset', () => {
  const css = readFileSync(components + 'CardQrTool.module.css', 'utf8')
  expect(css).toMatch(/^\.orderBar\s*\{[^}]*position:\s*sticky;[^}]*bottom:\s*0;/m)
  expect(css).toMatch(/@media\s*\(max-width: 840px\)\s*\{[^}]*--card-qr-tab-clearance:\s*var\(--workspace-tab-bar-height,[^}]*env\(safe-area-inset-bottom,[^}]*scroll-padding-block-end:\s*calc\(var\(--card-qr-tab-clearance\)\s*\+\s*var\(--card-qr-order-bar-height,[^}]*\}\s*\.orderBar\s*\{\s*bottom:\s*var\(--card-qr-tab-clearance\);/)
})

it('only moves the phone launcher into the tab strip while the order bar is present', () => {
  const css = readFileSync(components + 'NicNacMobileShell.module.css', 'utf8')
  expect(css).toMatch(/@media\s*\(max-width: 879px\)\s*\{[^}]*\.bubble\s*\{\s*bottom:\s*max\(12px, env\(safe-area-inset-bottom\)\);/)
  expect(css).toMatch(/@media\s*\(max-width: 840px\)\s*\{\s*:global\(html:has\(\[data-card-qr-order-bar\]\)\)\s+\.bubble\s*\{\s*bottom:[^}]*var\(--card-qr-tab-clearance\)[^}]*var\(--nic-nac-launcher-size\)/)
})
