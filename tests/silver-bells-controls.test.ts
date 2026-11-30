import { expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import runtimeSources from '@/lib/amethyst/generated/page-runtimes.json'

class Element extends EventTarget {
  children: Element[] = []
  parent: Element | null = null
  className = ''
  textContent = ''
  attrs = new Map<string, string>()
  dataset: Record<string, string> = {}
  paused = true
  muted = false
  defaultMuted = false
  loop = false
  playsInline = false
  preload = ''
  volume = 1
  disabled = false
  constructor(readonly tagName: string) { super() }
  matches(selector: string) { return selector.split(',').some(part => this.className.split(' ').includes(part.trim().replace(/^\./, ''))) }
  setAttribute(key: string, value: string) { this.attrs.set(key, value) }
  getAttribute(key: string) { return this.attrs.get(key) ?? null }
  hasAttribute(key: string) { return this.attrs.has(key) }
  removeAttribute(key: string) { this.attrs.delete(key) }
  set src(value: string) { this.setAttribute('src', value) }
  set poster(value: string) { this.setAttribute('poster', value) }
  append(...nodes: Element[]) { for (const node of nodes) { node.parent = this; this.children.push(node) } }
  prepend(node: Element) { node.parent = this; this.children.unshift(node) }
  after(node: Element) { if (!this.parent) return; node.parent = this.parent; this.parent.children.splice(this.parent.children.indexOf(this) + 1, 0, node) }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this) }
  set innerHTML(html: string) {
    this.children = []
    const prefix = html.includes('cjw-') ? 'cjw' : 'sb'
    const actions = new Element('div')
    actions.className = `${prefix}-actions`
    for (const match of html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/g)) {
      const button = new Element('button')
      button.textContent = match[2]
      button.className = match[1].match(/class="([^"]*)"/)?.[1] ?? ''
      if (match[1].includes('data-hero-motion-toggle')) button.setAttribute('data-hero-motion-toggle', '')
      actions.append(button)
    }
    if (actions.children.length) this.append(actions)
    if (html.includes(`${prefix}-credit`)) { const credit = new Element('small'); credit.className = `${prefix}-credit`; this.append(credit) }
    if (html.includes(`${prefix}-status`)) { const status = new Element('span'); status.className = `${prefix}-status`; this.append(status) }
    if (html.includes('<video')) { const video = new Element('video'); video.className = `${prefix}-video`; this.append(video) }
  }
  querySelector(selector: string): Element | null {
    for (const child of this.children) {
      if (matches(child, selector)) return child
      const nested = child.querySelector(selector)
      if (nested) return nested
    }
    return null
  }
  play = vi.fn((): Promise<void> => { this.paused = false; return Promise.resolve() })
  pause = vi.fn(() => { this.paused = true })
}

function matches(element: Element, selector: string) {
  return selector.split(',').some(part => {
    const token = part.trim()
    if (token.startsWith('.')) return element.className.split(' ').includes(token.slice(1).split(':not(')[0])
    if (token.startsWith('[')) return element.hasAttribute(token.slice(1, -1).split('=')[0])
    return element.tagName === token
  })
}

function descendants(element: Element): Element[] {
  return element.children.flatMap(child => [child, ...descendants(child)])
}

function harness({
  controller = 'silver-bells',
  directory = 'public/amethyst',
  heroMotion = 'on',
  savedMotion,
  reduced = false,
  saveData = false,
  deferPlayback = false,
  serverRendered = false,
  phone = false,
  effectiveType = '4g',
  downlink = 10,
}: {
  controller?: string
  directory?: string
  heroMotion?: string
  savedMotion?: string
  reduced?: boolean
  saveData?: boolean
  deferPlayback?: boolean
  serverRendered?: boolean
  phone?: boolean
  effectiveType?: string
  downlink?: number
} = {}) {
  const prefix = controller === 'silver-bells' ? 'sb' : 'cjw'
  let startPlayback = () => {}
  const documentElement = new Element('html')
  const body = new Element('body')
  const hero = new Element('section')
  hero.className = 'hp-hero'
  hero.dataset.appearancePreset = controller.replaceAll('-', '_')
  hero.dataset.heroMotion = heroMotion
  documentElement.append(body)
  body.append(hero)
  if (serverRendered) {
    const media = new Element('div')
    media.className = `${prefix}-media`
    const video = new Element('video')
    video.dataset.heroVideoSrc = `/amethyst/skins/${controller}/hero-loop.mp4`
    media.append(video)
    const controls = new Element('div')
    controls.className = `${prefix}-controls`
    controls.innerHTML = `<button class="${prefix}-toggle" data-hero-motion-toggle>Play animation</button><button class="${prefix}-music-toggle"></button><span class="${prefix}-status"></span>`
    hero.append(media, controls)
  }
  const document = Object.assign(new EventTarget(), {
    body, documentElement, hidden: false, readyState: serverRendered ? 'interactive' : 'complete',
    createElement: (tag: string) => new Element(tag),
    querySelector: (selector: string) => documentElement.querySelector(selector),
  })
  const listeners = new EventTarget()
  const sandbox = {
    document, navigator: { connection: { saveData, effectiveType, downlink } }, Promise,
    SPARKLE_FIRST_PAINT: serverRendered ? { serverClock: true } : null,
    HOMEPAGE_TWEAK_DEFAULTS: { heroMotion: savedMotion },
    matchMedia: (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? reduced : phone,
      addEventListener() {},
    }),
    IntersectionObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} },
    requestIdleCallback: (callback: () => void) => {
      if (deferPlayback) startPlayback = callback
      else callback()
      return 1
    },
    cancelIdleCallback() {},
    addEventListener: listeners.addEventListener.bind(listeners),
    removeEventListener: listeners.removeEventListener.bind(listeners),
    dispatchEvent: listeners.dispatchEvent.bind(listeners),
  }
  Object.assign(sandbox, { window: sandbox })
  runInNewContext(readFileSync(`${directory}/${controller}.js`, 'utf8'), sandbox)
  const controls = descendants(hero).find(element => element.className === `${prefix}-controls`)!
  const buttons = descendants(controls).filter(element => element.tagName === 'button')
  const audio = descendants(body).find(element => element.tagName === 'audio')!
  const video = descendants(hero).find(element => element.tagName === 'video')!
  return {
    controls, buttons, audio, document, video,
    hydrate: () => {
      sandbox.SPARKLE_FIRST_PAINT = null
      listeners.dispatchEvent(new Event('sparkle:page-hydrated'))
    },
    load: () => {
      document.readyState = 'complete'
      listeners.dispatchEvent(new Event('load'))
    },
    startPlayback: () => startPlayback(),
  }
}

const settle = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() }

for (const controller of ['silver-bells', 'christmas-jewelry-workshop']) {
  it(`${controller} starts muted SSR playback on load on desktop and phone`, async () => {
    for (const connection of [
      { phone: false, effectiveType: '4g', downlink: 10 },
      { phone: false, effectiveType: '4g', downlink: 1.5 },
      { phone: true, effectiveType: '3g', downlink: 1.5 },
    ]) {
      const page = harness({
        controller, directory: 'public/amethyst/ssr-motion', serverRendered: true,
        deferPlayback: true, ...connection,
      })
      const { video, buttons } = page
      const src = `/amethyst/skins/${controller}/hero-loop${connection.phone ? '-phone' : ''}.mp4`
      video.play.mockImplementationOnce(() => {
        expect(video.getAttribute('src')).toBe(src)
        expect(video.muted).toBe(true)
        expect(video.defaultMuted).toBe(true)
        expect(video.playsInline).toBe(true)
        video.paused = false
        return Promise.resolve()
      })
      page.hydrate()
      expect(video.getAttribute('src')).toBeNull()
      expect(video.play).not.toHaveBeenCalled()
      page.load()
      page.startPlayback()
      await settle()
      expect(video.play).toHaveBeenCalledOnce()
      expect(buttons[0].textContent).toBe('Pause animation')
    }
  })

  it(`${controller} offers manual Play when SSR autoplay is rejected`, async () => {
    const page = harness({ controller, directory: 'public/amethyst/ssr-motion', serverRendered: true })
    const { video, controls, buttons } = page
    const status = descendants(controls).find(element => element.tagName === 'span')!
    video.play.mockRejectedValueOnce(Object.assign(new Error('Gesture required'), { name: 'NotAllowedError' }))
    page.hydrate()
    page.load()
    await settle()
    expect(video.play).toHaveBeenCalledOnce()
    expect(video.paused).toBe(true)
    expect(buttons[0].textContent).toBe('Play animation')
    expect(status.textContent).toContain('Select Play animation to try again')
    buttons[0].dispatchEvent(new Event('click'))
    await settle()
    expect(video.play).toHaveBeenCalledTimes(2)
    expect(buttons[0].textContent).toBe('Pause animation')
    expect(status.textContent).toBe('')
  })

  for (const directory of ['public/amethyst', 'public/amethyst/ssr-motion']) {
    it(`${directory}/${controller} autoplays past stale still/none values and labels the paused start`, async () => {
      for (const savedMotion of ['still', 'none']) {
        const { audio, video, buttons, startPlayback } = harness({
          controller, directory, savedMotion, deferPlayback: true,
        })
        const animation = buttons.find(button => button.hasAttribute('data-hero-motion-toggle'))!
        expect(animation.textContent).toBe('Play animation')
        expect(video.getAttribute('src')).toBeNull()
        startPlayback()
        await settle()
        expect(video.play).toHaveBeenCalledOnce()
        expect(video.getAttribute('src')).toBe(`/amethyst/skins/${controller}/hero-loop.mp4`)
        expect(animation.textContent).toBe('Pause animation')
        expect(animation.hasAttribute('aria-pressed')).toBe(false)
        expect(audio.play).not.toHaveBeenCalled()
      }
    })

    it(`${directory}/${controller} starts paused for explicit off, reduced motion and Save-Data`, () => {
      for (const settings of [{ heroMotion: 'off' }, { reduced: true }, { saveData: true }]) {
        const { buttons, video } = harness({ controller, directory, ...settings })
        expect(buttons[0].textContent).toBe('Play animation')
        expect(video.play).not.toHaveBeenCalled()
        expect(video.getAttribute('src')).toBeNull()
      }
    })
  }
}

it('keeps reduced-motion SSR heroes on the poster through hydration and load', () => {
  for (const controller of ['silver-bells', 'christmas-jewelry-workshop']) {
    const page = harness({ controller, directory: 'public/amethyst/ssr-motion', serverRendered: true, reduced: true })
    page.hydrate()
    page.load()
    expect(page.video.play).not.toHaveBeenCalled()
    expect(page.video.getAttribute('src')).toBeNull()
    expect(page.buttons[0].textContent).toBe('Play animation')
  }
})

it('ships matching Christmas controllers and SSR hydration hooks', () => {
  for (const controller of ['silver-bells', 'christmas-jewelry-workshop']) {
    expect(readFileSync(`public/amethyst/ssr-motion/${controller}.js`, 'utf8'))
      .toBe(readFileSync(`public/amethyst/${controller}.js`, 'utf8'))
    for (const page of ['homepage', 'join', 'trade'] as const) {
      const name = `compiled/${page}.js` as const
      const runtime = readFileSync(`public/amethyst/${name}`, 'utf8')
      expect(runtimeSources[name]).toBe(runtime)
      expect(runtime).toContain(`sparkle:${controller}-hydrated`)
    }
  }
})

it('Silver Bells controls keep play and pause and omit mute', async () => {
  const { controls, buttons, audio } = harness()
  const animation = buttons.find(button => button.hasAttribute('data-hero-motion-toggle'))!
  const music = buttons.find(button => button.className === 'sb-music-toggle')!
  await settle()
  expect(buttons.map(button => button.textContent)).toEqual(['Pause animation', 'Play music'])
  expect(descendants(controls).some(element => element.className === 'sb-mute-toggle')).toBe(false)
  expect(descendants(controls).some(element => element.className === 'sb-credit')).toBe(true)
  expect(audio.volume).toBe(0.18)
  expect(audio.muted).toBe(false)

  music.dispatchEvent(new Event('click'))
  await settle()
  expect(music.textContent).toBe('Pause music')
  expect(audio.play).toHaveBeenCalledOnce()
  expect(audio.getAttribute('src')).toBe('/amethyst/skins/silver-bells/jingle-bells-calm.mp3')
  expect(audio.paused).toBe(false)

  animation.dispatchEvent(new Event('click'))
  expect(animation.textContent).toBe('Play animation')
  expect(music.textContent).toBe('Pause music')
  expect(audio.paused).toBe(false)

  music.dispatchEvent(new Event('click'))
  expect(music.textContent).toBe('Play music')
  expect(audio.pause).toHaveBeenCalled()
  expect(audio.muted).toBe(false)
})

it('Silver Bells source and compiled output have no mute control', () => {
  const files = [
    'lib/amethyst/v2/hero-motion.jsx',
    'public/amethyst/silver-bells.js',
    'public/amethyst/ssr-motion/silver-bells.js',
    'public/amethyst/compiled/homepage.js',
    'public/amethyst/compiled/trade.js',
    'public/amethyst/compiled/join.js',
    'lib/amethyst/generated/page-runtimes.json',
  ]
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    expect(source, file).not.toContain('sb-mute-toggle')
    expect(source, file).toContain('Play music')
  }
  const controls = readFileSync('lib/amethyst/v2/hero-motion.jsx', 'utf8')
  expect(controls).toContain('Kevin MacLeod')
  expect(controls).toContain('CC BY 4.0')
  expect(readFileSync('public/amethyst/silver-bells.js', 'utf8')).not.toContain('muteButton')
})
