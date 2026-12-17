import { afterEach, assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import * as panel from './panel'
import type { AmcLoadResult, AmcReview } from './protocol'

let view: TestPanel | undefined
afterEach(async () => {
  if (view) {
    await view.unmount()
    view = undefined
  }
})

function makeResult(reviews: AmcReview[], baseUrl = 'http://127.0.0.1:18879'): AmcLoadResult {
  return {
    ok: true,
    baseUrl,
    checkedAt: 1_735_000_000_000,
    state: {
      studio: 'Solo AI Studio',
      demo: true,
      hub: 'Artifact Hub',
      support: ['Scheduler', 'Local Storage'],
      core: [{ name: 'Chief of Staff', role: '统筹调度', status: 'Simulated' }],
      lanes: [
        {
          name: 'Video Factory',
          steps: [{ name: 'Script', role: '', status: 'Simulated' }]
        }
      ],
      reviews,
      images: ['Orbit', 'Wave']
    },
    summary: {
      studio: 'Solo AI Studio',
      demo: true,
      core_count: 1,
      lane_count: 1,
      pending_reviews: reviews.length,
      review_titles: reviews.map((r) => r.title),
      image_count: 2
    }
  }
}

test('renders reviews, approves one item, switches tabs, and opens external dashboard on press', async () => {
  let reviews: AmcReview[] = [
    { id: 'r1', title: '把一周工作压缩成一张图', body: 'VIDEO / 01\n摘要内容一' },
    { id: 'r2', title: '一个人的设计系统', body: 'DESIGN / 02\n摘要内容二' }
  ]
  const host = mockHost({
    results: {
      'shell.openExternal': { opened: true }
    },
    requests: {
      'amc.load': () => makeResult(reviews),
      'amc.decide': ({ id }: { action: 'accept' | 'archive'; id: string }) => {
        reviews = reviews.filter((r) => r.id !== id)
        return makeResult(reviews)
      },
      'amc.setUrl': ({ baseUrl }: { baseUrl: string }) => makeResult(reviews, baseUrl)
    }
  })

  view = await mount(panel, { host })
  assert.ok(view.find({ text: 'Solo AI Studio' }))
  assert.ok(view.find({ text: '2 待审' }))

  await view.press({ role: 'button', text: 'Accept' })
  assert.ok(view.find({ text: '1 待审' }))

  await view.select({ label: 'Mission Control 视图' }, 'probes')
  assert.ok(view.find({ type: 'KeyValue', label: '核心节点' }))

  await view.select({ label: 'Mission Control 视图' }, 'gallery')
  assert.ok(view.find({ type: 'List', label: '作品画廊' }))

  await view.press({ role: 'button', text: '完整大屏' })
  assert.equal(host.callsOf('shell.openExternal').length, 1)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  assert.deepEqual(view.refusals, [])
})

test('shows friendly offline guidance when backend is unreachable', async () => {
  const host = mockHost({
    requests: {
      'amc.load': () => ({
        ok: false,
        baseUrl: 'http://127.0.0.1:18879',
        checkedAt: 1_735_000_000_000,
        error: 'connect ECONNREFUSED'
      })
    }
  })

  view = await mount(panel, { host })
  assert.ok(view.summary().some((line) => line.includes('Mission Control 未连接')))
  assert.ok(view.find({ text: /python3 server\.py --demo --port 18879/ }))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  assert.deepEqual(view.refusals, [])
})
