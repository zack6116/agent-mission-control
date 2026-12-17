import http from 'node:http'
import type { AmcState, AmcSummary } from './protocol'

export const DEFAULT_BASE_URL = 'http://127.0.0.1:18879'
export const LOCAL_DEFAULT_URL = 'http://127.0.0.1:8790'

export function normalizeBaseUrl(raw?: string): string {
  const input = (raw ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, '')
  if (!input) {
    throw new Error('Server URL cannot be empty.')
  }
  let parsed: URL
  try {
    parsed = new URL(input)
  } catch {
    throw new Error('Invalid URL. Expected http://127.0.0.1:<port> or http://localhost:<port>.')
  }
  if (parsed.protocol !== 'http:') {
    throw new Error('Only http:// loopback URLs are allowed.')
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL are not allowed.')
  }
  const host = parsed.hostname.toLowerCase()
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error('Only loopback hosts (127.0.0.1 or localhost) are allowed.')
  }
  if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
    throw new Error('Server URL must not include a path, query, or hash.')
  }
  const port = parsed.port ? Number(parsed.port) : 80
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid port number.')
  }
  return `http://127.0.0.1:${port}`
}

interface HttpResponse {
  status: number
  body: string
}

function requestLoopback(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  body?: string,
  timeoutMs = 3000
): Promise<HttpResponse> {
  const normalized = normalizeBaseUrl(baseUrl)
  const parsed = new URL(normalized)
  const port = Number(parsed.port || 80)
  const payload = body !== undefined ? Buffer.from(body, 'utf8') : undefined

  const headers: Record<string, string | number> = {
    Host: `127.0.0.1:${port}`,
    Origin: normalized
  }
  if (payload !== undefined) {
    headers['Content-Type'] = 'text/plain; charset=utf-8'
    headers['Content-Length'] = payload.byteLength
  }

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers,
        timeout: timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8')
          })
        })
      }
    )

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`))
    })
    req.on('error', (err) => {
      reject(err)
    })

    if (payload !== undefined) {
      req.write(payload)
    }
    req.end()
  })
}

export function summaryFromState(state: AmcState): AmcSummary {
  return {
    studio: state.studio,
    demo: state.demo,
    core_count: state.core.length,
    lane_count: state.lanes.length,
    pending_reviews: state.reviews.length,
    review_titles: state.reviews.map((r) => r.title),
    image_count: state.images.length
  }
}

export async function fetchState(baseUrl: string, timeoutMs = 3000): Promise<AmcState> {
  const res = await requestLoopback(baseUrl, 'GET', '/state', undefined, timeoutMs)
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status} loading /state`)
  }
  return JSON.parse(res.body) as AmcState
}

export async function fetchSummary(baseUrl: string, timeoutMs = 3000): Promise<AmcSummary> {
  const res = await requestLoopback(baseUrl, 'GET', '/api/summary', undefined, timeoutMs)
  if (res.status === 404) {
    const state = await fetchState(baseUrl, timeoutMs)
    return summaryFromState(state)
  }
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status} loading /api/summary`)
  }
  return JSON.parse(res.body) as AmcSummary
}

export async function decideReview(
  baseUrl: string,
  action: 'accept' | 'archive',
  id: string,
  timeoutMs = 3000
): Promise<void> {
  if (action !== 'accept' && action !== 'archive') {
    throw new Error(`Unsupported review action: ${action}`)
  }
  const res = await requestLoopback(baseUrl, 'POST', `/${action}`, id, timeoutMs)
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status} on /${action}`)
  }
}
