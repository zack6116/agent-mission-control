# Agent Mission Control · Coding Agent 单文件工程百科（`START.md`）

> **给 Codex / Claude Code / Orca / Antigravity / Cursor 的启动协议**
>
> 当用户把这份 `START.md` 链接丢给你时，本文件已包含 **`agent-mission-control`** 从 30 秒本地体验、三端原生插件挂载、MCP/HTTP 接入，到按行业复制数字员工产线与提交前回归自检所需的全部真实源码契约。
> **不要猜测路径、不要编造路由、不要直接覆盖用户的本地文件**——按本手册先做只读体检，再分步执行。

---

## 一、5 条不可妥协护栏（Non-Negotiables）

在执行任何命令或修改任何文件前，你必须严格遵守以下 5 条红线：

1. **语言跟随（Language Match）**
   - 默认跟随用户语言：用户用中文提问时，全程使用中文进行汇报、列计划、解释排错与编写默认业务文案；仅终端命令、代码标识符、文件路径、JSON 键名与 URL 保持原样。
2. **Plan First & 保护用户已有文件**
   - 动代码前先做只读体检（检查 `git status`、现有目录结构与本地端口占用），向用户列出拟新增/修改的文件清单并获得确认；
   - 坚持增量改造，严禁暴力覆盖用户已有的 `config.json`、`inbox/`、`gallery/` 或其他既有业务文件（复制模板务必使用 `cp -n config.example.json config.json`）。
3. **`$0` 零依赖 30 秒先跑本地 Demo**
   - 本仓库后端 `server.py` 仅使用 Python 3.9+ 标准库、零第三方依赖、零 Docker、零 API Key、零外部网络请求；
   - 首次上手必须先跑内存模拟 Demo 验证全链路：
     ```sh
     python3 server.py --demo --port 18879
     ```
   - **端口契约务必核准**：`server.py` 的 `--demo` 与 `--config` 为互斥必填参数，CLI 中 `--port` 默认值为 **`8790`**（Local Default）；而 README 与三端插件（Orca / Obsidian / Chrome）及 `amc_mcp.py` 统一把 **`18879`** 设为 Demo 默认端口、**`8790`** 设为 Local Default 预设，避免体验 Demo 时撞上本地真实服务。
4. **审批闸门不可绕过（Human-in-the-Loop）**
   - 面向总控台待审稿件：调用 `POST /accept`、`POST /archive` 或 MCP 工具 `amc_decide_review` 之前，**必须向人类展示稿件标题、关键摘要与建议动作，并在人类明确指名确认后才能执行**；
   - 面向代码仓库与宿主环境：未经用户明确批准，严禁执行 `git push`、部署公网、修改仓库可见性/权限、向外部发送消息，或擅自向用户宿主（Orca / Obsidian / Chrome）写入插件配置。
5. **凭据与隐私红线**
   - 绝不在聊天中向用户索要明文 API Key、Token 或私钥；
   - 绝不把任何密钥、本机私人绝对路径、真实客户信息或未脱敏业务数据写入代码、提交历史、`config.example.json` 或演示数据集。

---

## 二、仓库完整目录地图与真实源码契约

### 2.1 目录与文件职责总表

| 路径 | 角色与职责 | 备注 |
| --- | --- | --- |
| `START.md` | 本文件：Coding Agent 单文件启动协议、源码契约与二创实战百科 | 已在 `.gitignore` 白名单放行 |
| `README.md` | 项目总览、实机演示 GIF、Zack 双原则、建筑工地 Showcase、三端插件入口与交流群 | 人类读者第一门面 |
| `server.py` | 252 行零依赖 Python `ThreadingHTTPServer` 后端：静态页、4 类探针、轻量汇总、SHA-256 原子审批与回环安全校验 | 仅绑 `127.0.0.1` |
| `index.html` | 171 行零构建单文件暗色 Live Stage 控制室前端：SVG 贝塞尔流动拓扑、节点抽屉、Review Inbox 与画廊灯箱 | 无外部 CDN / 打包器 |
| `config.example.json` | 可复制修改的本地工作室拓扑与探针配置模板（`studio`/`inbox`/`gallery`/`core`/`lanes`/`hub`/`support`） | 不要把个人配置直接写回此模板 |
| `.gitignore` | 白名单模式（`/*` 开头），显式放行仓库源码/文档/资产/测试/插件，默认忽略用户的 `config.json`、`inbox/`、`gallery/` | 新增根文件须加 `!/<file>` |
| `CHANGELOG.md` | 版本变更记录 | — |
| `LICENSE` | MIT 开源许可证 | — |
| `assets/readme/` | README 视觉资产：`hero-banner.svg`、`demo-workflow.gif`、`architecture-loop.gif`、`multi-industry-lines.gif`、`construction-legion-loop.gif`、`demo-desktop.png`、`demo-topo.png`、`wechat-zack6116-qr.png` | 受 `.gitignore` 显式清单保护 |
| `integrations/README.md` | 三端原生插件与 Skill / MCP 中文安装与排障手册 | 权威客户端集成说明 |
| `integrations/orca-plugin/` | Orca 原生插件（Manifest v2 / `trusted-worker` + Components Panel），含 `orca-plugin.json`、`src/worker.ts`、`src/panel.tsx`、`src/client.ts`、`src/protocol.ts` 及单测 | 最小权限，不申请终端写入 |
| `integrations/orca-skill-mcp/` | 零依赖 Python stdio MCP Server（`amc_mcp.py`）与通用 Agent 技能文件（`SKILL.md`） | 暴露 3 个 MCP 工具 |
| `integrations/obsidian-plugin/` | Obsidian 桌面端插件：免构建可审计 `main.js`、`manifest.json`、`styles.css` 及 TypeScript 源码 `src/*.ts`、`package.json`、`esbuild.config.mjs` | 零读写用户笔记库 |
| `integrations/chrome-extension/` | Chrome / Chromium Manifest V3 零构建原生 ESM 扩展：`manifest.json`、`background.js`、`popup.*`、`sidepanel.*`、`shared/amc-client.js` | 加载已解压目录即用 |
| `tests/test_server_and_mcp.py` | `server.py` 路由/安全/探针/原子移动与 `amc_mcp.py` stdio JSON-RPC 自动化测试套件 | `unittest` 标准库 |
| `tests/test_start_md.py` | `START.md` 与 `README.md` 路径真实性、源码契约一致性、脱敏合规与视觉资产完整性守门单测 | 修改文档/源码后必跑 |

### 2.2 `server.py` CLI 参数与 HTTP 接口契约

#### CLI 启动参数（逐字对照 `server.py` `argparse`）

```sh
# 模式 1：内存演示模式（内置 4 篇中文演示稿 + 4 张 Canvas 艺术图，退出即还原）
python3 server.py --demo --port 18879

# 模式 2：本地真实模式（相对 config.json 所在目录解析 inbox 与 gallery）
python3 server.py --config config.json --port 8790

# 测试/自动化动态端口（OS 自动分配空闲回环端口，stdout 立即打印 http://127.0.0.1:<port>）
python3 server.py --demo --port 0
```

- `--demo` 与 `--config <Path>` 属于 `add_mutually_exclusive_group(required=True)`，二者必须且只能传一个；
- `--port <int>` 默认值为 `8790`；启动成功后立即向 stdout 打印 `http://127.0.0.1:<port>` 并 `flush=True`。

#### 全部 HTTP 路由与 JSON 契约

| 方法与路由 | 校验条件 | 请求体 / 参数 | 成功响应与数据结构 |
| --- | --- | --- | --- |
| `GET /` | `Host == 127.0.0.1:<port>` | 无 | `200 text/html; charset=utf-8`，返回 `index.html` |
| `GET /state` | `Host == 127.0.0.1:<port>` | 无 | `200 application/json`：完整拓扑、实时探针结果、待审全文与画廊清单（见下方 JSON） |
| `GET /api/summary` | `Host == 127.0.0.1:<port>` | 无 | `200 application/json`：轻量摘要，**不触发**系统进程/HTTP/心跳探针，专供状态栏与 Badge 轮询 |
| `GET /image/<hex>` | 仅非 Demo 模式 + 严格 `Host` | `<hex>` 为文件名的 `os.fsencode(name).hex()` | `200 image/png\|jpeg\|webp`，仅读取 `gallery/` 第一层 ≤ `8 MiB`（`8388608` B）普通单硬链接文件 |
| `POST /accept` | 严格 `Host` + `trusted_origin(Origin)` | 纯文本 `review.id`（`0 < Content-Length <= 512`） | `200 {}`：Demo 从内存删记录；Local 校验 SHA-256 后原子移入 `inbox/accept/`；冲突返回 `409` |
| `POST /archive` | 严格 `Host` + `trusted_origin(Origin)` | 纯文本 `review.id`（`0 < Content-Length <= 512`） | `200 {}`：Demo 从内存删记录；Local 校验 SHA-256 后原子移入 `inbox/archive/`；冲突返回 `409` |
| `OPTIONS <any>` | 严格 `Host` + `trusted_origin(Origin)` | 无 | `204` 空响应体 + 受控 CORS 响应头；未通过返回 `403` |

`GET /state` 响应结构（精确字段名）：
```json
{
  "studio": "Solo AI Studio",
  "core": [
    { "name": "Chief of Staff", "role": "统筹调度", "status": "Simulated" }
  ],
  "lanes": [
    {
      "name": "Video Factory",
      "steps": [
        { "name": "Script", "role": "", "status": "Simulated" }
      ]
    }
  ],
  "hub": "Artifact Hub",
  "support": ["Scheduler", "Local Storage", "Media Library"],
  "reviews": [
    { "id": "把一周工作压缩成一张图", "title": "把一周工作压缩成一张图", "body": "VIDEO / 01\n..." }
  ],
  "images": ["Orbit", "Wave", "Bloom", "Phase"],
  "demo": true
}
```
> 注：在 Local 模式下，`reviews[].id` 是 `sha256(os.fsencode(filename) + b"\0" + file_bytes).hexdigest()`，`title` 去掉 `.md` 后缀，仅扫描 `inbox/` 第一层、非隐藏、普通单硬链接且 ≤ `256 KiB`（`262144` B）的 `.md` 文件。

`GET /api/summary` 响应结构（精确字段名）：
```json
{
  "studio": "Solo AI Studio",
  "demo": true,
  "core_count": 3,
  "lane_count": 3,
  "pending_reviews": 4,
  "review_titles": ["把一周工作压缩成一张图", "一个人的设计系统", "研究笔记如何变成选题", "本地优先的工作流"],
  "image_count": 4
}
```

### 2.3 安全边界与 4 种探针机制拆解

- **只绑 `127.0.0.1` + 严格 `Host` 防线**：`server.py` 硬编码 `HOST = "127.0.0.1"`，所有 `GET`/`POST`/`OPTIONS` 均校验 `Host == "127.0.0.1:<port>"`。哪怕访问 `localhost:<port>` 或任意伪造域名都会直接返回 `403`，从根源阻断 DNS Rebinding 与公网误暴露。
- **`trusted_origin(origin)` 精确白名单（绝不用 `*`）**：仅放行以下 3 类来源：
  1. 同源：`http://127.0.0.1:<port>`（同源时不输出 `Access-Control-Allow-Origin`）；
  2. Obsidian 桌面容器：`app://obsidian.md`；
  3. Chrome / Chromium 扩展：必须以 `chrome-extension://` 开头、总长度精确为 **51** 字符、且后 32 位全部落在小写字母 `a-p` 区间；
  4. 其余任意来源（`https://evil.example`、`null`、`file://`、`http://localhost:<port>` 等）在 `OPTIONS`/`POST` 一律 `403`，在 `GET` 绝不回显 `Access-Control-Allow-Origin`。
- **受控内嵌 CSP 与安全头**：所有响应均下发：
  - `Cache-Control: no-store`
  - `X-Content-Type-Options: nosniff`
  - `Content-Security-Policy: default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self' chrome-extension: app:`
  既保证单文件 `index.html` 无需构建即可运行，又严格限定只允许自身、Chrome 扩展与 Obsidian 桌面容器以 `<iframe>` 嵌套 Live Stage。
- **POSIX 文件描述符防逃逸与原子签字**：
  - 启动时以 `os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW` 固定 `inbox` 与 `gallery` 的 `dir_fd`，读取文件加 `O_NOFOLLOW | O_NONBLOCK`，强制校验 `S_ISREG`、`st_nlink == 1` 与体积上限；
  - 审批落盘时创建权限 `0o700` 的 `inbox/accept/` 或 `inbox/archive/`，通过同文件系统 `os.link(..., follow_symlinks=False)` + `os.unlink(...)` 原子移动；期间原稿被改、ID 失效或目标同名直接返 `409` 绝不静默覆盖。
- **4 种节点探针（`config.json` 中 `core` 与 `lanes[].steps` 均支持）**：
  1. `process`：调用 `ps -A -o comm=`（超时 2s），精确匹配可执行文件名（区分大小写）→ `Online` / `Offline`；
  2. `http`：仅允许 `http://127.0.0.1:<port><path>`，**禁止路径为 `/state` 或 `/api/summary`**（命中直接返回 `Invalid`，防止总控台自探测递归），超时 1s、不跟随重定向、`2xx` 判 `Online` 否则 `Offline`；
  3. `schedule` + `heartbeat`：按每日 `HH:MM` 计算最近到期时间点，检查 `base / heartbeat` 普通文件 `mtime` 是否落在 `[due, now]` 之间 → `On time` / `Overdue`（仅配置 `schedule` 时直接展示 `HH:MM`）；
  4. 无探针字段 → `Manual`（Demo 模式全部显示 `Simulated`）。

### 2.4 Live Stage 前端动画舞台与审批流转（`index.html`）

- **舞台拓扑结构**：`#stage` 容器叠加点阵背景与全尺寸 `<svg>`；顶部 `#core` 渲染核心中枢角色，中部 `#lines` 渲染各条 `.lane` 泳道（`LINE 01/02/03`）及步骤节点，右侧悬浮 `#hub` 显示资产总数，底部 `#support` 展示外围协同模块；使用四色色板 `['#60caff', '#ad90ff', '#52efc4', '#ffb670']`。
- **贝塞尔流动粒子引擎**：`layout()` 读取各节点 `getBoundingClientRect()` 生成三次贝塞尔虚线 `path`（`stroke-dasharray="5 5"`）与发光粒子 `circle`，`ResizeObserver` 监听尺寸重排，`requestAnimationFrame(animate)` 持续驱动虚线位移与 `getPointAtLength()` 粒子流动。
- **人机交互与老板审批闸门**：
  - 点击任意节点 → 打开右侧抽屉（`dialog.drawer`）查看角色与探针状态；
  - Review Inbox 卡片点击标题 → 弹出 `<dialog>` 精读 `.md` 全文；
  - 点击 **`Accept`** 或 **`Archive / 驳回`** → 发起 `POST /accept` / `POST /archive`（请求体为纯文本 `r.id`），成功后立即重拉 `GET /state` 更新待评审计数与顶部 `LANES / PENDING`；失败（如 `409`）弹出「操作未确认」告警；
  - Asset Gallery 点击缩略图 → 弹出高清灯箱（Demo 模式由 Canvas 动态绘制 `Orbit`/`Wave`/`Bloom`/`Phase`，Local 模式从 `/image/<hex>` 加载真实图片）。

### 2.5 `integrations/` 三端原生插件与 Skill / MCP 架构

三端客户端与 MCP Server 均遵循统一连接规范：**默认连接 `http://127.0.0.1:18879`（Demo），内置 `8790`（Local Default）一键预设，只允许 `127.0.0.1` / `localhost` 回环地址，且请求前自动将 `localhost` 归一化为 `127.0.0.1`**。

| 集成形态 | 入口路径 | 核心架构与通信机制 | 最小权限 / 安装核验 |
| --- | --- | --- | --- |
| **Orca 原生插件** | `integrations/orca-plugin/` | Manifest v2（`engines.orca: ">=1.4.276"`），`execution: "trusted-worker"` + `ui: "components"` 沙箱隔离：`src/panel.tsx` 不直接联网，通过 `src/protocol.ts` 定义的 `PluginRequests`（`amc.load` / `amc.decide` / `amc.setUrl`）与 `PluginPanelEvents`（`amc.updated`）交由 `src/worker.ts` + `src/client.ts`（`node:http`）访问本机回环；注册命令 `amc.refresh`、`amc.useDemo`、`amc.useLocal` 与状态栏 `amc-status` | 仅申请 `storage:own`、`settings:own`、`notifications:show`（无 `terminal:send`）；先跑 `orca plugin validate/inspect/test/check integrations/orca-plugin --json` 审查后再按需启用 |
| **通用 Skill + stdio MCP** | `integrations/orca-skill-mcp/` | `amc_mcp.py` 纯 Python 标准库实现，同时兼容 LSP 风格 `Content-Length` 帧与逐行 NDJSON JSON-RPC 2.0；通过 `--url` 或 `AMC_URL` 指定端点；暴露 **`amc_get_summary`**（只读）、**`amc_get_state`**（只读）、**`amc_decide_review`**（写操作，参数 `action: "accept" \| "archive"` + `id`）三个工具；`SKILL.md` 规定写入前必须经人类明确确认 | 零第三方依赖：`python3 integrations/orca-skill-mcp/amc_mcp.py --url http://127.0.0.1:18879`；把 `SKILL.md` 复制到你的 Agent Skills 目录 |
| **Obsidian 桌面端插件** | `integrations/obsidian-plugin/` | `isDesktopOnly: true`（`minAppVersion: "1.5.0"`），通过 Obsidian `requestUrl` 携带 `Origin: app://obsidian.md` 通信；注册右侧视图 `agent-mission-control-view`、Ribbon 图标、状态栏与 3 个命令（`open-mission-control` / `refresh-mission-control` / `toggle-mission-control-stage`），支持原生卡片 ⇄ Live Stage `<iframe>` 切换 | 免构建直接复制 `manifest.json`、`main.js`、`styles.css` 到目标库的 `.obsidian/plugins/agent-mission-control/`；零读写用户笔记库文件 |
| **Chrome / Chromium MV3 扩展** | `integrations/chrome-extension/` | 零构建原生 ESM：`background.js` 用 `chrome.alarms`（每 0.5 分钟）轮询 `/api/summary` 更新图标角标（待审数字 / 空 / `OFF`）；`popup.html`/`popup.js` 速览审批；`sidepanel.html`/`sidepanel.js` 支持 3 标签页原生视图（待审/探针/画廊）⇄ Live Stage `<iframe>` 双模切换 | 仅申请 `sidePanel`、`storage`、`alarms` 与 `http://127.0.0.1/*`、`http://localhost/*`；在 `chrome://extensions/` 开启开发者模式加载已解压目录 |

---

## 三、4 套端到端「照着跑就能二创」实战 Recipe

### Recipe 1：30 秒零配置体验 + 任选挂载三端插件

```sh
# 1. 克隆并进入仓库（若用户已在本地目录则跳过克隆）
git clone https://github.com/zack6116/agent-mission-control.git
cd agent-mission-control

# 2. 零依赖启动内存 Demo（默认 18879，若被占用改用空闲端口如 18890）
python3 server.py --demo --port 18879
```

**验证闭环（另开终端）**：
```sh
# 查轻量摘要（应看到 pending_reviews: 4）
curl -s http://127.0.0.1:18879/api/summary

# 浏览器打开 http://127.0.0.1:18879/：
# ① 确认顶部显示 MISSION CONTROL DEMO 与 3 LANES / 4 PENDING
# ② 点击 Chief of Staff 查看右侧节点抽屉，按 Esc 关闭
# ③ 在 Review Inbox 点击第一篇稿件精读全文，点击 Accept，确认计数 4 → 3
# ④ 在 Asset Gallery 点击任意画作验证高清灯箱
```

**任选挂载一端插件（按用户偏好选择其一，切勿未经确认擅自写入宿主）**：
- **Chrome（最快）**：`chrome://extensions/` → 开启开发者模式 → 加载已解压目录 `integrations/chrome-extension/` → 点击工具栏图标确认角标数字与 Side Panel Live Stage 正常；
- **Obsidian**：复制 `integrations/obsidian-plugin/{manifest.json,main.js,styles.css}` 到 `<Vault>/.obsidian/plugins/agent-mission-control/` → 在设置启用 → 点击左侧 Ribbon 图标；
- **Orca**：先运行离线只读校验审查权限清单，再由用户决定是否安装启用：
  ```sh
  orca plugin types integrations/orca-plugin
  orca plugin validate integrations/orca-plugin --json
  orca plugin inspect integrations/orca-plugin --json
  orca plugin test integrations/orca-plugin --json
  orca plugin check integrations/orca-plugin --json
  ```

---

### Recipe 2：按你的行业复制一套数字员工产线（双样板实战）

设计任何行业数字员工产线前，先对齐 **Zack 双原则**：
1. **人来服务 Agent**：人负责喂好真实业务规范、把每次人工改稿沉淀为可复用 Skill 规则、守住高风险签字闸门；
2. **不要让人跟 Agent 抢活**：检索、初稿、规范核对、定时探活、素材整理统统交给后台 Agent；人把精力留给现场踏勘、谈判博弈、承担安全与法律责任的签字拍板与商业判断。

#### 两套真实样板对照

| 维度 | 样板 A：一人内容工厂 / 个人 AI 工作室（仓库模板） | 样板 B：建筑工地数字产品线（真实行业扩展） |
| --- | --- | --- |
| 参考来源 | 本仓库 `config.example.json` | 专题页 [`coderfather.com/products/construction-legion/`](https://coderfather.com/products/construction-legion/) + `assets/readme/construction-legion-loop.gif` |
| 核心中枢（`core`） | `Chief of Staff`（统筹调度）/ `Architect`（服务架构）/ `Designer`（视觉设计） | 项目总控 / 标书风控官 / 现场安全官（按实际工程岗位配置） |
| 3 条产线泳道（`lanes`） | `Video Factory` / `Content Line` / `Research & Evolution` | `01 · 标书★排雷`（废标红线与垫资风险）/ `02 · 工地日报巡检`（临边防护与隐患整改单）/ `03 · 变更签证核算`（金额与索赔时效） |
| 老板签字红线闸门 | 对外发布终稿、热点观点稿写入 `inbox/*.md` 待人工 `Accept`/`Archive` | 命中废标红线、重大安全隐患、超额签证付款的单据强制阻塞在 `inbox/*.md`，人工签发后归档流转 |
| 运行与隐私形态 | 100% 本地 `127.0.0.1`，个人稿件不入 Git | 100% 离线本地可跑，标书/现场照片/造价零云端上传 |

#### Coding Agent 改造 5 步操作清单

1. **安全初始化本地运行目录**（`.gitignore` 白名单已自动忽略，不会污染 Git）：
   ```sh
   cp -n config.example.json config.json
   mkdir -p inbox gallery
   ```
2. **定制 `config.json` 拓扑与探针**：
   - 修改 `studio`、`core`（推荐 3 角色）、`lanes`（推荐 3 条泳道 × 每条 3 步）、`hub` 与 `support`；
   - 为各工位挂接真实探针：`process`（进程名）、`http`（独立被测服务的无副作用健康接口，**端口必须与总控台端口不同，且路径不能为 `/state` 或 `/api/summary`**）、`schedule` + `heartbeat`（定时落盘心跳文件）；暂未自动化的步骤留空即显示 `Manual`。
3. **建立「老板签字红线闸门」落盘规范**：
   - 在你的业务 Agent 提示词 / `SKILL.md` 中约定：凡涉及对外发布、高额支出、合规红线或安全整改的产物，**禁止直接自动发送**，必须按固定结构输出为 UTF-8 Markdown 文件写入 `inbox/`（单个 ≤ `256 KiB`），视觉证据/图纸/海报写入 `gallery/`（PNG/JPEG/WebP，单个 ≤ `8 MiB`）。
4. **准备 100% 脱敏仿真数据并启动 Local Mode 联调**：
   - 用虚构项目代号、模拟金额与合成图片（严禁真实客户姓名/合同/手机号）往 `inbox/` 放 2~3 份测试 `.md`、往 `gallery/` 放 1 张测试图；
   - 启动并验证：
     ```sh
     python3 server.py --config config.json --port 8790
     ```
   - 在浏览器 `http://127.0.0.1:8790/` 逐一核对探针状态、精读卡片，点一次 `Accept` 与一次 `Archive / 驳回`，确认文件已原子移入 `inbox/accept/` 与 `inbox/archive/`。
5. **建立 Skill 纠偏飞轮**：
   - 定期复盘 `inbox/archive/` 中的驳回稿件，把「为什么驳回、下次怎么避免」提炼成硬规则写回对应数字员工的 `SKILL.md`。

---

### Recipe 3：把真实 Coding Agent / Bot 接入总控台

**核心架构原则**：外部 Agent / Bot 通过**写本地文件**向总控台交付产物（写 `inbox/*.md`、写 `gallery/*.png`、更新 `heartbeat` 文件），通过 **MCP 或本地 HTTP API** 只读汇报产线状态，在人工闸门前主动停下等待老板拍板。

#### 通道 A：零依赖 stdio MCP 接入（Codex / Claude Code / Orca / Cursor）

在支持 MCP 的客户端中注册本地 stdio Server（支持 `--url` 或 `AMC_URL` 环境变量，默认 `http://127.0.0.1:18879`）：

```json
{
  "mcpServers": {
    "agent-mission-control": {
      "command": "python3",
      "args": [
        "integrations/orca-skill-mcp/amc_mcp.py",
        "--url",
        "http://127.0.0.1:8790"
      ]
    }
  }
}
```
> 提示：请将 `args[0]` 替换为你本机克隆仓库中 `integrations/orca-skill-mcp/amc_mcp.py` 的实际路径，或从仓库根目录启动客户端；也可将 `integrations/orca-skill-mcp/SKILL.md` 装入你的 Agent Skills 目录。

**标准人机协同调用流**：
1. 巡检快报：调用 `amc_get_summary` 获取待审数量与标题列表（不触发重探针）；
2. 深度体检：用户要求查看详情时，调用 `amc_get_state` 获取每个工位探针状态（`Online` / `Offline` / `On time` / `Overdue` / `Invalid` / `Manual`）及待审稿件完整 `id` 与正文；
3. 闸门确认：向老板清晰汇报「标题 + 关键风险/摘要 + 建议（`accept` 或 `archive`）」，**停下等待老板明确指名确认**；
4. 签字落盘：收到明确回复后，调用 `amc_decide_review(action="accept", id="<exact_id>")`（或 `"archive"`），并回报服务端返回的最新 `pending_reviews` 计数。

#### 通道 B：本地 HTTP API 接入（外部脚本 / Cron / 自建 Bot）

```sh
# 1. 只读拉取轻量摘要与完整状态（必须用 127.0.0.1，不能用 localhost）
curl -s http://127.0.0.1:8790/api/summary
curl -s http://127.0.0.1:8790/state

# 2. 仅在人类明确批准后，按精确 review.id 执行审批（必须带同源 Origin 头，纯文本 body ≤ 512B）
curl -s -X POST http://127.0.0.1:8790/accept \
  -H "Origin: http://127.0.0.1:8790" \
  -H "Content-Type: text/plain; charset=utf-8" \
  --data-raw "<exact_review_id>"
```

---

### Recipe 4：修改后必跑的 0 回归与脱敏自检清单

在向用户交付任何二创改动或准备本地 commit 之前，**必须**按顺序跑完以下检查：

```sh
# 1. 全量 Python 自动化测试（含 server.py、amc_mcp.py 与 START.md/README.md 合规守门）
python3 -m unittest discover -s tests -v

# 2. 若改动了 Orca 插件，运行官方校验与测试
orca plugin validate integrations/orca-plugin --json
orca plugin test integrations/orca-plugin --json
orca plugin check integrations/orca-plugin --json

# 3. 若改动了 Obsidian 插件源码，重编译并做类型检查
# (cd integrations/obsidian-plugin && npm run typecheck && npm run build)

# 4. 检查 Git 状态与白名单边界（确认未误跟踪 config.json / inbox / gallery / 大文件）
git status --short
git diff --stat

# 5. 检查是否存在意外超 5 MiB 的大文件或残留临时文件
find . -maxdepth 4 -not -path './.git/*' -not -path '*/node_modules/*' -size +5M -print
```

> 再次提醒：所有检查全部绿灯后，把 `git diff --stat` 与测试结果汇报给用户审阅；**未经用户明确许可，严禁执行 `git push`**。

---

## 四、前 15 分钟高频排错手册

| 现象 / 报错 | 根因定位 | 一步解决命令 / 做法 |
| --- | --- | --- |
| `OSError: [Errno 48] Address already in use` | 端口 `18879` 或 `8790` 已被现有进程占用 | 先用 `lsof -nP -iTCP:18879 -sTCP:LISTEN` 查看占用者；换空闲端口启动 `python3 server.py --demo --port 18890`，并在插件设置区同步改为 `http://127.0.0.1:18890` |
| 浏览器或插件请求返回 `403 Forbidden` | `Host` 不是 `127.0.0.1:<port>`，或 `POST`/`OPTIONS` 的 `Origin` 不在 `trusted_origin()` 三类白名单内 | ① 浏览器直接访问 `http://127.0.0.1:<port>/`（不要用 `localhost`）；② 核对扩展来源是否为合法 51 字符 `chrome-extension://<32位a-p>` 或 `app://obsidian.md`；③ `curl` 发 `POST` 须显式加 `-H "Origin: http://127.0.0.1:<port>"` |
| `localhost` 无法直连，但插件能连 | `server.py` 强制校验 `Host == 127.0.0.1:<port>`；而三端插件与 `amc_mcp.py` 内部自带 `normalizeBaseUrl` / `normalize_base_url` 自动把 `localhost` 归一化为 `127.0.0.1` | 浏览器与 `curl` 统一使用 `http://127.0.0.1:<port>`；插件里填 `localhost` 或 `127.0.0.1` 均可自动归一化 |
| 点击 `Accept` / `Archive` 返回 `409 Conflict` | 打开卡片后文件被外部改写导致 SHA-256 摘要变化、稿件已被审批移走、`inbox/accept/` 或 `inbox/archive/` 下已有同名文件，或目录无写权限 | 点击页面 `↻ 刷新` 核对当前收件箱与 `inbox/accept/`、`inbox/archive/` 同名冲突，修正后再审批 |
| `http` 探针显示 `Invalid` 或把总控台自己误判为 `Online` | `config.json` 的 `http` 字段填了非 `127.0.0.1` 地址、路径填了 `/state` 或 `/api/summary`（被防自探测规则拦截），或端口与总控台自身监听端口相同 | 将 `http` 改为独立被测服务的 `http://127.0.0.1:<其他端口>/health`，保存后重启 `server.py` |
| 跑完无头浏览器验证后内存升高或端口残留 | 自动化脚本异常退出未关闭无头 Chrome，或后台测试子进程未回收 | 脚本务必使用 `try ... finally` 显式调用 `browser.close()` 与终止临时 `server.py`；结束后执行 `pgrep -fl "headless"` 与 `lsof -nP -iTCP:18879 -sTCP:LISTEN` 确认 0 残留 |

---

## 五、开源定位与 Zack说AI 三层轻资产生态

围绕「多 Agent 数字军团」，**Zack说AI** 坚持清晰的三层边界：

1. **① 数字军团底座 — MIT 开源免费用**
   本仓库（`agent-mission-control`）按 [MIT License](LICENSE) 完全开源、100% 离线本地可跑。欢迎 Star、Fork、按你的行业自由二创并提交聚焦单个问题的 PR。
2. **② 行业数字员工 Skill 深度调教与持续优化**
   面向具体细分行业（如自媒体内容工厂、建筑工程数字军团等，可参阅 [**建筑工地数字产品线专题页**](https://coderfather.com/products/construction-legion/)）持续打磨实战 Skill 规则包与防幻觉签字工作流。
3. **③ AI 私教 · 企业 AI 咨询顾问 · 陪跑**
   聚焦轻资产知识与方法论赋能，授人以渔，帮你和团队亲手把多 Agent 产线搭起来、跑稳、把能力真正留在自己手里：
   - **咨询与陪跑入口**：[**coderfather.com/consult/**](https://coderfather.com/consult/)
   - **对外交流微信号**：**`zack6116`**（添加请备注 **`AMC`** 或 **`数字军团`** 进开源交流群）
   - **官网总门面**：[coderfather.com](https://coderfather.com) · **X**：[https://x.com/zack6116](https://x.com/zack6116) · **微信公众号**：**Zack说AI**
