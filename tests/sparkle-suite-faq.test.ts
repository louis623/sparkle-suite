import { createElement } from 'react'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { metadata } from '@/app/faq/page'
import { FaqExperience } from '@/app/_components/faq-experience'
import { buildSparkleSuiteFaqJsonLd, sparkleSuiteFaqPlainText, sparkleSuiteFaqQuestions } from '@/lib/sparkle-suite/faq-page-content'

const renderFaq = () => renderToStaticMarkup(createElement(FaqExperience))

describe('Sparkle Suite marketing FAQ', () => {
  it('offers readable native answers, topic anchors, and current conversion paths', () => {
    const html = renderFaq()
    expect(html.match(/<details /g)).toHaveLength(sparkleSuiteFaqQuestions().length)
    expect(html.match(/ open=""/g)).toHaveLength(2)
    expect(html).toContain('aria-label="FAQ topics"')
    for (const href of ['/prelaunch#waitlist', '/portfolio', '/#watch', '#pricing', '#getting-started', '#your-site', '#show-tools']) {
      expect(html).toContain(`href="${href}"`)
    }
    expect(html).not.toContain('href="/demo"')
    expect(html).not.toContain('Ask Nic-Nac')
    expect(html).not.toContain('<form')
    expect(html).toContain('No payment when you join the queue.')
  })

  it('publishes FAQPage structured answers matching the visible copy', () => {
    const html = renderFaq()
    const markup = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? ''
    const parsed = JSON.parse(markup)
    expect(parsed).toEqual(buildSparkleSuiteFaqJsonLd())
    parsed.mainEntity.forEach((entity: { name: string; acceptedAnswer: { text: string } }, index: number) => {
      const question = sparkleSuiteFaqQuestions()[index]
      expect(entity.name).toBe(question.question)
      expect(entity.acceptedAnswer.text).toBe(sparkleSuiteFaqPlainText(question))
      expect(html).toContain(question.question)
    })
  })

  it('states the approved price and call sequence without a queue reservation or promised launch date', () => {
    const plain = sparkleSuiteFaqQuestions().map(sparkleSuiteFaqPlainText).join('\n')
    expect(sparkleSuiteFaqQuestions().find((item) => item.id === 'cost')?.question).toBe('How much does Sparkle Suite cost?')
    expect(plain).toContain('Sparkle Suite is $49.99 a month. There is no setup fee, and the price does not go up later. Your first month is $49.99 and is paid before your build begins. Tax is not included.')
    expect(plain.replace('There is no setup fee,', '')).not.toMatch(/setup fee|\$74\.99|\$99\.98|\$124\.98|month 13|founder pricing/i)
    expect(plain).toContain('quick 30-minute call')
    expect(plain).toContain('Your build starts once your first month is paid.')
    expect(plain).toContain('Email and SMS updates are coming soon.')
    expect(plain).not.toMatch(/eligibility is confirmed at checkout|spots remaining|Bomb Party|Live queue|Ask Nic-Nac/i)
    expect(plain).not.toMatch(/\bfirst 20\b|\blimited to 20\b|\b20 reps\b|spots left/i)
  })

  it('keeps canonical metadata and the customer FAQ compatibility route', () => {
    expect(metadata.alternates?.canonical).toBe('/faq')
    expect(metadata.description).not.toContain('Bomb Party')
    expect(existsSync(join(process.cwd(), 'app/faq/route.ts'))).toBe(false)
    const page = readFileSync(join(process.cwd(), 'app/faq/page.tsx'), 'utf8')
    expect(page).toContain('/internal/customer-faq-preview?c=')
    expect(page).toContain('encodeURIComponent(target)')
  })
})
