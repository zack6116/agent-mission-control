export interface AmcNode {
  name: string
  role: string
  status: string
}

export interface AmcLane {
  name: string
  steps: AmcNode[]
}

export interface AmcReview {
  id: string
  title: string
  body: string
}

export interface AmcState {
  studio: string
  core: AmcNode[]
  lanes: AmcLane[]
  hub: string
  support: string[]
  reviews: AmcReview[]
  images: string[]
  demo: boolean
}

export interface AmcSummary {
  studio: string
  demo: boolean
  core_count: number
  lane_count: number
  pending_reviews: number
  review_titles: string[]
  image_count: number
}

export interface AmcLoadResult {
  ok: boolean
  baseUrl: string
  checkedAt: number
  state?: AmcState
  summary?: AmcSummary
  error?: string
}

declare module 'orca' {
  interface PluginRequests {
    'amc.load': { input?: { baseUrl?: string }; output: AmcLoadResult }
    'amc.decide': {
      input: { action: 'accept' | 'archive'; id: string; baseUrl?: string }
      output: AmcLoadResult
    }
    'amc.setUrl': { input: { baseUrl: string }; output: AmcLoadResult }
  }

  interface PluginPanelEvents {
    'amc.updated': AmcLoadResult
  }
}
