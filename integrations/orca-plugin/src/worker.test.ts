import { spawn, type ChildProcess } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { normalizeBaseUrl } from './client'
import * as main from './worker'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..')
const SERVER_PY = path.join(REPO_ROOT, 'server.py')

async function startTempDemoServer(): Promise<{ url: string; stop: () => Promise<void> }> {
  const proc: ChildProcess = spawn('python3', [SERVER_PY, '--demo', '--port', '0'], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe']
  })

  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      proc.kill('SIGTERM')
      reject(new Error('Timed out waiting for temporary server.py'))
    }, 5000)

    let stderr = ''
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })

    proc.stdout?.on('data', (chunk: Buffer) => {
      const line = chunk.toString('utf8').trim()
      if (line.startsWith('http://127.0.0.1:')) {
        clearTimeout(timer)
        resolve(line.split(/\s+/)[0])
      }
    })

    proc.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`server.py exited early (${code}): ${stderr}`))
    })
  })

  return {
    url,
    stop: async () => {
      if (proc.exitCode === null) {
        proc.kill('SIGTERM')
        await new Promise<void>((resolve) => {
          proc.once('exit', () => resolve())
          setTimeout(() => {
            if (proc.exitCode === null) proc.kill('SIGKILL')
            resolve()
          }, 1500)
        })
      }
    }
  }
}

test('normalizes localhost to 127.0.0.1 and rejects external hosts', () => {
  assert.equal(normalizeBaseUrl('http://localhost:18879/'), 'http://127.0.0.1:18879')
  assert.equal(normalizeBaseUrl('http://127.0.0.1:8790'), 'http://127.0.0.1:8790')
  assert.throws(() => normalizeBaseUrl('https://127.0.0.1:18879'))
  assert.throws(() => normalizeBaseUrl('http://example.com:8790'))
})

test('connects worker end-to-end to real temporary server.py and approves a review', async () => {
  const srv = await startTempDemoServer()
  try {
    const localhostUrl = srv.url.replace('127.0.0.1', 'localhost')
    const host = mockHost({
      settings: {
        baseUrl: localhostUrl,
        pollIntervalSec: 60,
        notifyOnPending: false
      }
    })
    const worker = await mountWorker(main, { host })
    try {
      const initial = await worker.request('amc.load')
      assert.equal(initial.ok, true)
      assert.equal(initial.baseUrl, srv.url)
      assert.equal(initial.state?.reviews.length, 4)

      const firstId = initial.state!.reviews[0].id
      const after = await worker.request('amc.decide', { action: 'accept', id: firstId })
      assert.equal(after.ok, true)
      assert.equal(after.state?.reviews.length, 3)
      assert.equal(after.summary?.pending_reviews, 3)

      const statusCalls = host.callsOf('statusBar.update')
      assert.ok(statusCalls.length >= 1)
      const latest = statusCalls[statusCalls.length - 1] as { text?: string }
      assert.equal(latest.text, 'AMC · 3 待审')

      assert.ok(worker.posts.some((p) => p.event === 'amc.updated'))
      assert.deepEqual(worker.refusals, [])
    } finally {
      await worker.deactivate()
    }
  } finally {
    await srv.stop()
  }
})
