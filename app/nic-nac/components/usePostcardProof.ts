'use client'

import { useEffect, useMemo, useState } from 'react'

type Side = { url: string; digest: string }
type Proof = { front: Side; back: Side; warnings: string[] }
const ENDPOINT = '/api/workspace/card-qr/postcard'

export async function fetchPostcardFile(
  request: string,
  output: 'front' | 'thank-you' | 'back' | 'pdf',
  options?: { signal: AbortSignal; preview?: boolean },
) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...JSON.parse(request), output, preview: options?.preview === true }),
    signal: options?.signal,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || 'Could not make your postcard.')
  }
  const header = response.headers.get('X-Postcard-Warnings')
  let warnings: string[] = []
  if (header) {
    try {
      const parsed: unknown = JSON.parse(decodeURIComponent(header))
      if (Array.isArray(parsed)) warnings = parsed.filter(line => typeof line === 'string')
    } catch {
      // An unreadable warning header should not block the preview.
    }
  }
  return { blob: await response.blob(), digest: response.headers.get('X-Postcard-Proof'), warnings }
}

export function usePostcardProof(request: string | null, revision: number) {
  const job = useMemo(() => ({ request, revision }), [request, revision])
  const [state, setState] = useState<{ job: typeof job; proof: Proof | null; error: string | null } | null>(null)
  useEffect(() => {
    const { request } = job
    if (!request) return
    const controller = new AbortController()
    const urls: string[] = []
    const timer = window.setTimeout(() => {
      const options = { signal: controller.signal, preview: true }
      void Promise.all([fetchPostcardFile(request, 'front', options), fetchPostcardFile(request, 'back', options)])
        .then(([front, back]) => {
          if (controller.signal.aborted) return
          if (!front.digest || !back.digest) throw new Error('Could not verify your postcard preview.')
          const frontUrl = URL.createObjectURL(front.blob)
          const backUrl = URL.createObjectURL(back.blob)
          urls.push(frontUrl, backUrl)
          setState({
            job,
            proof: {
              front: { url: frontUrl, digest: front.digest },
              back: { url: backUrl, digest: back.digest },
              warnings: back.warnings,
            },
            error: null,
          })
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setState({ job, proof: null, error: error instanceof Error ? error.message : 'Could not make your postcard.' })
          }
        })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [job])

  const current = state?.job === job ? state : null
  return { proof: current?.proof ?? null, error: current?.error ?? null, loading: Boolean(request && !current) }
}
