import { defineCheck } from 'orca/testing'
import type { AmcLoadResult } from './protocol'

const ONLINE_PAYLOAD: AmcLoadResult = {
  ok: true,
  baseUrl: 'http://127.0.0.1:18879',
  checkedAt: 1_735_000_000_000,
  state: {
    studio: 'Solo AI Studio',
    demo: true,
    hub: 'Artifact Hub',
    support: ['Scheduler', 'Local Storage', 'Media Library'],
    core: [
      { name: 'Chief of Staff', role: '统筹调度', status: 'Simulated' },
      { name: 'Architect', role: '服务架构', status: 'Simulated' },
      { name: 'Designer', role: '视觉设计', status: 'Simulated' }
    ],
    lanes: [
      {
        name: 'Video Factory',
        steps: [
          { name: 'Script', role: '', status: 'Simulated' },
          { name: 'Motion', role: '', status: 'Simulated' },
          { name: 'Editing', role: '', status: 'Simulated' }
        ]
      },
      {
        name: 'Content Line',
        steps: [
          { name: 'Topics', role: '', status: 'Simulated' },
          { name: 'Writing', role: '', status: 'Simulated' },
          { name: 'Review', role: '', status: 'Simulated' }
        ]
      }
    ],
    reviews: [
      {
        id: '把一周工作压缩成一张图',
        title: '把一周工作压缩成一张图',
        body: 'VIDEO / 01\n从周一的空白画布切入，逐层点亮本周完成的任务。'
      },
      {
        id: '一个人的设计系统',
        title: '一个人的设计系统',
        body: 'DESIGN / 02\n先确定字号与间距，再用三张不同密度的卡片检验视觉层级。'
      }
    ],
    images: ['Orbit', 'Wave', 'Bloom', 'Phase']
  },
  summary: {
    studio: 'Solo AI Studio',
    demo: true,
    core_count: 3,
    lane_count: 2,
    pending_reviews: 2,
    review_titles: ['把一周工作压缩成一张图', '一个人的设计系统'],
    image_count: 4
  }
}

const EMPTY_PAYLOAD: AmcLoadResult = {
  ...ONLINE_PAYLOAD,
  state: {
    ...ONLINE_PAYLOAD.state!,
    reviews: []
  },
  summary: {
    ...ONLINE_PAYLOAD.summary!,
    pending_reviews: 0,
    review_titles: []
  }
}

const OFFLINE_PAYLOAD: AmcLoadResult = {
  ok: false,
  baseUrl: 'http://127.0.0.1:18879',
  checkedAt: 1_735_000_000_000,
  error: 'connect ECONNREFUSED 127.0.0.1:18879'
}

export default defineCheck({
  online: {
    requests: {
      'amc.load': () => ONLINE_PAYLOAD
    }
  },
  offline: {
    requests: {
      'amc.load': () => OFFLINE_PAYLOAD
    }
  },
  empty: {
    requests: {
      'amc.load': () => EMPTY_PAYLOAD
    }
  }
})
