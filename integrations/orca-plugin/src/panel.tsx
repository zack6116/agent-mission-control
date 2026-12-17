import {
  atom,
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Code,
  EmptyState,
  Field,
  Heading,
  Input,
  KeyValue,
  List,
  ListItem,
  Markdown,
  plugin,
  read,
  RelativeTime,
  Row,
  Separator,
  set,
  shell,
  Spinner,
  Stack,
  Tab,
  Tabs,
  Text,
  Toolbar,
  type PanelContext
} from 'orca'
import type { AmcLoadResult, AmcReview } from './protocol'

const DEMO_URL = 'http://127.0.0.1:18879'
const LOCAL_URL = 'http://127.0.0.1:8790'

const loadState = atom<AmcLoadResult | null>(null)
const loading = atom(false)
const busyReviewId = atom<string | null>(null)
const activeTab = atom('amc.tab', 'reviews', { persist: 'plugin' })
const selectedReviewId = atom<string | null>(null)
const urlDraft = atom('amc.urlDraft', DEMO_URL, { persist: 'plugin' })
const actionNotice = atom<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null)

function syncResult(result: AmcLoadResult): void {
  set(loadState, result)
  set(urlDraft, result.baseUrl)
  const reviews = result.state?.reviews ?? []
  const current = read(selectedReviewId)
  if (reviews.length === 0) {
    set(selectedReviewId, null)
  } else if (!current || !reviews.some((r) => r.id === current)) {
    set(selectedReviewId, reviews[0].id)
  }
}

async function refresh(): Promise<void> {
  set(loading, true)
  try {
    const result = await plugin.request('amc.load')
    syncResult(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    set(loadState, {
      ok: false,
      baseUrl: read(urlDraft) || DEMO_URL,
      checkedAt: Date.now(),
      error: message
    })
  } finally {
    set(loading, false)
  }
}

async function applyUrl(targetUrl: string): Promise<void> {
  set(loading, true)
  set(actionNotice, null)
  try {
    const result = await plugin.request('amc.setUrl', { baseUrl: targetUrl })
    syncResult(result)
    set(actionNotice, {
      tone: result.ok ? 'success' : 'info',
      text: result.ok ? `已连接 ${result.baseUrl}` : `地址已保存为 ${result.baseUrl}（当前未连接）`
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    set(actionNotice, { tone: 'danger', text: message })
  } finally {
    set(loading, false)
  }
}

async function decide(action: 'accept' | 'archive', review: AmcReview): Promise<void> {
  set(busyReviewId, review.id)
  set(actionNotice, null)
  try {
    const result = await plugin.request('amc.decide', { action, id: review.id })
    syncResult(result)
    set(actionNotice, {
      tone: 'success',
      text: action === 'accept' ? `已采纳「${review.title}」` : `已归档「${review.title}」`
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    set(actionNotice, { tone: 'danger', text: `审批失败：${message}` })
  } finally {
    set(busyReviewId, null)
  }
}

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'accent' | 'neutral' {
  const s = status.toLowerCase()
  if (s === 'online' || s === 'on time') return 'success'
  if (s === 'simulated') return 'accent'
  if (s === 'offline' || s === 'overdue' || s === 'invalid') return 'danger'
  return 'neutral'
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(
    plugin.on('amc.updated', (payload) => {
      syncResult(payload)
    })
  )
  void refresh()
}

export default function Panel() {
  const data = read(loadState)
  const isLoading = read(loading)
  const tab = read(activeTab)
  const draft = read(urlDraft)
  const notice = read(actionNotice)
  const busyId = read(busyReviewId)
  const currentUrl = data?.baseUrl ?? DEMO_URL

  if (!data && isLoading) {
    return (
      <Stack gap="md" align="center">
        <Spinner label="正在连接 Agent Mission Control…" />
      </Stack>
    )
  }

  const state = data?.ok ? data.state : undefined
  const reviews = state?.reviews ?? []
  const selectedId = read(selectedReviewId)
  const selectedReview = reviews.find((r) => r.id === selectedId) ?? reviews[0] ?? null

  return (
    <Stack gap="md">
      <Row justify="between" align="center" wrap>
        <Stack gap="xs">
          <Heading level={2}>{state ? state.studio : 'Agent Mission Control'}</Heading>
          <Row gap="xs" align="center" wrap>
            {state ? (
              <Badge tone={state.demo ? 'accent' : 'success'}>{state.demo ? 'DEMO' : 'LOCAL'}</Badge>
            ) : (
              <Badge tone="warning">OFFLINE</Badge>
            )}
            <Badge tone="neutral">{`${reviews.length} 待审`}</Badge>
            {data ? (
              <Text muted size="xs">
                更新于 <RelativeTime at={data.checkedAt} />
              </Text>
            ) : null}
          </Row>
        </Stack>
        <Toolbar label="Mission Control 操作" gap="xs">
          <Button
            size="sm"
            variant="outline"
            icon="refresh"
            disabled={isLoading}
            onPress={() => void refresh()}
          >
            刷新
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="open-external"
            onPress={() => void shell.openExternal(currentUrl)}
          >
            完整大屏
          </Button>
        </Toolbar>
      </Row>

      {notice ? (
        <Callout tone={notice.tone} title={notice.tone === 'danger' ? '操作提示' : '状态更新'}>
          <Text size="sm">{notice.text}</Text>
        </Callout>
      ) : null}

      {!state ? (
        <Stack gap="sm">
          <Callout tone="warning" title="Mission Control 未连接" icon="warning">
            <Stack gap="xs">
              <Text size="sm">
                当前无法连接到 <Code>{currentUrl}</Code>
                {data?.error ? `（${data.error}）` : ''}。请先在本地终端启动服务：
              </Text>
              <Code block>python3 server.py --demo --port 18879</Code>
              <Row gap="xs" wrap>
                <Button size="sm" icon="refresh" disabled={isLoading} onPress={() => void refresh()}>
                  重新检测
                </Button>
                <Button size="sm" variant="outline" onPress={() => void applyUrl(DEMO_URL)}>
                  18879 (Demo)
                </Button>
                <Button size="sm" variant="outline" onPress={() => void applyUrl(LOCAL_URL)}>
                  8790 (Local Default)
                </Button>
              </Row>
            </Stack>
          </Callout>

          <Card title="连接地址" description="仅允许本机回环地址（127.0.0.1 / localhost）">
            <Stack gap="sm">
              <Field label="本机服务地址">
                <Input
                  label="本机服务地址"
                  labelHidden
                  value={draft}
                  placeholder={DEMO_URL}
                  onChange={(value) => set(urlDraft, value)}
                  onSubmit={(value) => void applyUrl(value)}
                />
              </Field>
              <Button size="sm" disabled={isLoading} onPress={() => void applyUrl(draft)}>
                保存并连接
              </Button>
            </Stack>
          </Card>
        </Stack>
      ) : (
        <Tabs
          label="Mission Control 视图"
          value={tab}
          onChange={(next) => set(activeTab, next)}
        >
          <Tab value="reviews" label={`待审 (${reviews.length})`} icon="file-text">
            {reviews.length === 0 ? (
              <EmptyState
                title="暂无待审稿件"
                description="收件箱已清空，所有稿件均已处理完成。"
                icon="check"
              />
            ) : (
              <Stack gap="md">
                <List label="待审列表">
                  {reviews.map((review) => (
                    <ListItem
                      key={review.id}
                      title={review.title}
                      description={review.body.split('\n')[0]}
                      icon="file-text"
                      current={selectedReview?.id === review.id}
                      onPress={() => set(selectedReviewId, review.id)}
                    />
                  ))}
                </List>

                {selectedReview ? (
                  <Card title={selectedReview.title} description="精读与审批">
                    <Stack gap="sm">
                      <Box padding="sm" border radius="md" background="muted" maxHeight={260} scroll="y">
                        <Markdown content={selectedReview.body} />
                      </Box>
                      <Row gap="xs" wrap>
                        <Button
                          tone="success"
                          icon="check"
                          disabled={busyId === selectedReview.id}
                          onPress={() => void decide('accept', selectedReview)}
                        >
                          Accept
                        </Button>
                        <Button
                          tone="danger"
                          variant="outline"
                          icon="close"
                          disabled={busyId === selectedReview.id}
                          onPress={() => void decide('archive', selectedReview)}
                        >
                          Archive
                        </Button>
                      </Row>
                    </Stack>
                  </Card>
                ) : null}
              </Stack>
            )}
          </Tab>

          <Tab value="probes" label="产线探针" icon="activity">
            <Stack gap="md">
              <Card title="核心中枢" description={`共 ${state.core.length} 个核心角色`}>
                <KeyValue
                  label="核心节点"
                  items={state.core.map((node) => ({
                    label: node.role ? `${node.name} (${node.role})` : node.name,
                    value: node.status,
                    tone: statusTone(node.status)
                  }))}
                />
              </Card>

              {state.lanes.map((lane) => (
                <Card key={lane.name} title={lane.name} description={`${lane.steps.length} 个环节`}>
                  <KeyValue
                    label={lane.name}
                    items={lane.steps.map((step) => ({
                      label: step.role ? `${step.name} (${step.role})` : step.name,
                      value: step.status,
                      tone: statusTone(step.status)
                    }))}
                  />
                </Card>
              ))}

              <Card title="外围协同">
                <Row gap="xs" wrap>
                  {state.support.map((item) => (
                    <Badge key={item} tone="neutral">
                      {item}
                    </Badge>
                  ))}
                </Row>
              </Card>
            </Stack>
          </Tab>

          <Tab value="gallery" label="画廊与设置" icon="settings">
            <Stack gap="md">
              <Card title={state.hub} description={`共 ${state.images.length} 件资产`}>
                {state.images.length === 0 ? (
                  <EmptyState title="暂无画廊资产" icon="layers" />
                ) : (
                  <List label="作品画廊">
                    {state.images.map((name) => (
                      <ListItem
                        key={name}
                        title={name}
                        description={state.demo ? 'Demo 艺术预览' : '本地画廊文件'}
                        icon="layers"
                      />
                    ))}
                  </List>
                )}
              </Card>

              <Separator />

              <Card title="连接设置" description="仅允许 127.0.0.1 / localhost 回环端口">
                <Stack gap="sm">
                  <Row gap="xs" wrap>
                    <Button
                      size="sm"
                      variant={currentUrl === DEMO_URL ? 'solid' : 'outline'}
                      onPress={() => void applyUrl(DEMO_URL)}
                    >
                      18879 (Demo)
                    </Button>
                    <Button
                      size="sm"
                      variant={currentUrl === LOCAL_URL ? 'solid' : 'outline'}
                      onPress={() => void applyUrl(LOCAL_URL)}
                    >
                      8790 (Local Default)
                    </Button>
                  </Row>
                  <Field label="自定义本机地址" description="localhost 将自动归一化为 127.0.0.1">
                    <Input
                      label="自定义本机地址"
                      labelHidden
                      value={draft}
                      placeholder={DEMO_URL}
                      onChange={(value) => set(urlDraft, value)}
                      onSubmit={(value) => void applyUrl(value)}
                    />
                  </Field>
                  <Row gap="xs">
                    <Button size="sm" disabled={isLoading} onPress={() => void applyUrl(draft)}>
                      应用地址
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="open-external"
                      onPress={() => void shell.openExternal(currentUrl)}
                    >
                      在浏览器打开
                    </Button>
                  </Row>
                </Stack>
              </Card>
            </Stack>
          </Tab>
        </Tabs>
      )}
    </Stack>
  )
}
