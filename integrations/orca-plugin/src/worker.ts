import type { OrcaWorkerApi } from 'orca/worker'
import {
  DEFAULT_BASE_URL,
  LOCAL_DEFAULT_URL,
  decideReview,
  fetchState,
  fetchSummary,
  normalizeBaseUrl,
  summaryFromState
} from './client'
import type { AmcLoadResult, AmcSummary } from './protocol'

const LAST_PENDING_KEY = 'lastPendingReviews'
const STATUS_BAR_ID = 'amc-status'

let pollTimer: ReturnType<typeof setInterval> | null = null
let activeCleanup: (() => void) | null = null

async function resolveBaseUrl(orca: OrcaWorkerApi, override?: string): Promise<string> {
  if (override) {
    return normalizeBaseUrl(override)
  }
  const configured = await orca.settings.get('baseUrl')
  const raw = typeof configured === 'string' && configured.trim() ? configured : DEFAULT_BASE_URL
  return normalizeBaseUrl(raw)
}

async function resolvePollMs(orca: OrcaWorkerApi): Promise<number> {
  const value = await orca.settings.get('pollIntervalSec')
  const sec = typeof value === 'number' && Number.isFinite(value) ? Math.min(300, Math.max(5, Math.round(value))) : 15
  return sec * 1000
}

async function updateStatusBar(
  orca: OrcaWorkerApi,
  summary: AmcSummary | null,
  baseUrl: string,
  error?: string
): Promise<void> {
  if (summary) {
    const count = summary.pending_reviews
    const mode = summary.demo ? 'Demo' : 'Local'
    await orca.host.call('statusBar.update', {
      id: STATUS_BAR_ID,
      text: `AMC · ${count} 待审`,
      tone: count > 0 ? 'accent' : 'success',
      tooltip: `${summary.studio} (${mode}) · ${baseUrl} · ${summary.lane_count} lanes, ${count} pending`
    })
  } else {
    await orca.host.call('statusBar.update', {
      id: STATUS_BAR_ID,
      text: 'AMC · 离线',
      tone: 'warning',
      tooltip: `Agent Mission Control offline (${baseUrl})${error ? `: ${error}` : ''}`
    })
  }
}

async function maybeNotifyNewReviews(orca: OrcaWorkerApi, summary: AmcSummary): Promise<void> {
  const prev = await orca.storage.get(LAST_PENDING_KEY)
  const prevCount = typeof prev === 'number' ? prev : null
  await orca.storage.set(LAST_PENDING_KEY, summary.pending_reviews)
  const enabled = await orca.settings.get('notifyOnPending')
  if (enabled === true && prevCount !== null && summary.pending_reviews > prevCount) {
    const delta = summary.pending_reviews - prevCount
    await orca.host.call('notifications.show', {
      title: 'Agent Mission Control',
      body: `${summary.studio} 新增 ${delta} 篇待审稿件（当前共 ${summary.pending_reviews} 篇）。`
    })
  }
}

async function loadFull(orca: OrcaWorkerApi, overrideUrl?: string): Promise<AmcLoadResult> {
  let baseUrl = DEFAULT_BASE_URL
  try {
    baseUrl = await resolveBaseUrl(orca, overrideUrl)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, baseUrl: overrideUrl ?? DEFAULT_BASE_URL, checkedAt: Date.now(), error: message }
  }

  try {
    const state = await fetchState(baseUrl)
    const summary = summaryFromState(state)
    await updateStatusBar(orca, summary, baseUrl)
    await maybeNotifyNewReviews(orca, summary)
    return { ok: true, baseUrl, checkedAt: Date.now(), state, summary }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await updateStatusBar(orca, null, baseUrl, message)
    return { ok: false, baseUrl, checkedAt: Date.now(), error: message }
  }
}

async function pollSummary(orca: OrcaWorkerApi): Promise<void> {
  let baseUrl = DEFAULT_BASE_URL
  try {
    baseUrl = await resolveBaseUrl(orca)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await updateStatusBar(orca, null, baseUrl, message)
    return
  }

  try {
    const summary = await fetchSummary(baseUrl)
    await updateStatusBar(orca, summary, baseUrl)
    await maybeNotifyNewReviews(orca, summary)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await updateStatusBar(orca, null, baseUrl, message)
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  const clearPoll = () => {
    if (pollTimer !== null) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  const schedulePoll = async () => {
    clearPoll()
    const intervalMs = await resolvePollMs(orca)
    pollTimer = setInterval(() => {
      void pollSummary(orca)
    }, intervalMs)
    if (typeof pollTimer.unref === 'function') {
      pollTimer.unref()
    }
  }

  orca.panels.handle('amc.load', async (input) => {
    return await loadFull(orca, input?.baseUrl)
  })

  orca.panels.handle('amc.decide', async (input) => {
    const baseUrl = await resolveBaseUrl(orca, input.baseUrl)
    await decideReview(baseUrl, input.action, input.id)
    const next = await loadFull(orca, baseUrl)
    orca.panels.post('amc.updated', next)
    return next
  })

  orca.panels.handle('amc.setUrl', async (input) => {
    const normalized = normalizeBaseUrl(input.baseUrl)
    await orca.settings.set('baseUrl', normalized)
    const next = await loadFull(orca, normalized)
    orca.panels.post('amc.updated', next)
    return next
  })

  orca.commands.register('amc.refresh', async () => {
    const next = await loadFull(orca)
    orca.panels.post('amc.updated', next)
    if (next.ok && next.summary) {
      return `${next.summary.studio}: ${next.summary.pending_reviews} pending reviews (${next.baseUrl})`
    }
    return `Mission Control offline at ${next.baseUrl}`
  })

  orca.commands.register('amc.useDemo', async () => {
    await orca.settings.set('baseUrl', DEFAULT_BASE_URL)
    const next = await loadFull(orca, DEFAULT_BASE_URL)
    orca.panels.post('amc.updated', next)
    return `Switched Mission Control URL to ${DEFAULT_BASE_URL}`
  })

  orca.commands.register('amc.useLocal', async () => {
    await orca.settings.set('baseUrl', LOCAL_DEFAULT_URL)
    const next = await loadFull(orca, LOCAL_DEFAULT_URL)
    orca.panels.post('amc.updated', next)
    return `Switched Mission Control URL to ${LOCAL_DEFAULT_URL}`
  })

  const sub = orca.settings.onDidChange((change) => {
    if (change.key === 'pollIntervalSec') {
      void schedulePoll()
    } else if (change.key === 'baseUrl') {
      void loadFull(orca).then((next) => orca.panels.post('amc.updated', next))
    }
  })

  activeCleanup = () => {
    clearPoll()
    sub.dispose()
  }

  void pollSummary(orca)
  void schedulePoll()
}

export function deactivate(): void {
  activeCleanup?.()
  activeCleanup = null
}
