# Agent Mission Control 三端插件与生态集成手册

本目录提供 **Agent Mission Control (`server.py`)** 的三端官方客户端插件及通用 Agent Skill / MCP Server，全部遵循 **本地优先、零云端上传、零侵入主工作区** 原则。

---

## 目录一览

| 路径 | 形态 | 核心能力 |
| --- | --- | --- |
| `integrations/orca-plugin/` | Orca 原生插件（Manifest v2 / `trusted-worker` + Components Panel） | 右侧边栏原生面板（待审精读与审批 / 产线探针 / 画廊与设置）、底部状态栏实时待审计数、命令面板快捷切换 |
| `integrations/orca-skill-mcp/` | 开源通用 Agent Skill + 零依赖 stdio MCP Server | 供任意支持 Skill / MCP 的 Agent 查询摘要、读取探针与稿件正文、并在人类确认后执行审批 |
| `integrations/obsidian-plugin/` | Obsidian 桌面端插件（含已编译可审计单文件 `main.js`） | 右侧边栏原生审稿与探针视图、一键切换 Live Stage `<iframe>` 拓扑、状态栏计数、零读写笔记库 |
| `integrations/chrome-extension/` | Chrome Manifest V3 扩展（零构建原生 ESM） | 工具栏 Popup 速览审批、Side Panel 原生视图 ⇄ Live Stage 双模切换、Service Worker 实时 Badge 徽标 |

---

## 前置步骤：启动本地服务

三端客户端均默认连接 **`http://127.0.0.1:18879`**（Demo 端口），并在设置区提供 **`18879 (Demo)`** 与 **`8790 (Local Default)`** 一键预设及自定义本机端口输入：

```bash
# 体验 Demo 模式（默认 18879）
python3 server.py --demo --port 18879

# 或使用自有配置运行（本地默认 8790）
python3 server.py --config config.json --port 8790
```

> 所有客户端均只允许连接回环地址 `http://127.0.0.1:<port>` 或 `http://localhost:<port>`，且在发起请求前自动将 `localhost` 归一化为 `127.0.0.1`。

---

## 1. Orca 原生插件与伴生 Skill / MCP

### 1.1 原生插件（`integrations/orca-plugin/`）

本地校验与测试（不注入宿主环境）：

```bash
orca plugin types integrations/orca-plugin
orca plugin validate integrations/orca-plugin --json
orca plugin inspect integrations/orca-plugin --json
orca plugin test integrations/orca-plugin --json
orca plugin check integrations/orca-plugin --json
```

在个人 Orca 桌面端按需加载时，可在审查 `orca plugin inspect` 输出的最小权限清单（仅申请 `storage:own`、`settings:own`、`notifications:show`，不申请终端写入权限）后，再由本人决定是否安装启用。

### 1.2 伴生 Skill 与 MCP Server（`integrations/orca-skill-mcp/`）

- **Skill**：将 `integrations/orca-skill-mcp/SKILL.md` 放入你的 Agent Skills 目录即可。
- **MCP Server（纯 Python 标准库）**：同时支持 `Content-Length` 帧与逐行 JSON-RPC 2.0，暴露 `amc_get_summary`、`amc_get_state`、`amc_decide_review` 三个工具：

```bash
python3 integrations/orca-skill-mcp/amc_mcp.py --url http://127.0.0.1:18879
# 或通过环境变量指定
AMC_URL=http://127.0.0.1:8790 python3 integrations/orca-skill-mcp/amc_mcp.py
```

---

## 2. Obsidian 桌面端插件（`integrations/obsidian-plugin/`）

### 直接安装（推荐，免构建）

仓库已包含可读可审计的编译产物 `main.js`：

1. 在目标 Obsidian 库的 `.obsidian/plugins/` 下新建目录 `agent-mission-control/`；
2. 复制以下三个文件进去：
   - `integrations/obsidian-plugin/manifest.json`
   - `integrations/obsidian-plugin/main.js`
   - `integrations/obsidian-plugin/styles.css`
3. 在 Obsidian 设置 → 第三方插件中开启 **Agent Mission Control**；
4. 点击左侧 Ribbon 图标或执行命令面板 `Open Agent Mission Control`，即可在右侧边栏查看待审稿件与产线探针，或一键切换到 **Live Stage** 完整流动拓扑。

### 从源码重新构建

```bash
cd integrations/obsidian-plugin
npm install
npm run typecheck
npm run build
```

---

## 3. Chrome / Chromium 扩展（`integrations/chrome-extension/`）

零构建步骤，直接加载已解压目录即可：

1. 打开 `chrome://extensions/`（或兼容 Chromium 的浏览器扩展页）；
2. 开启右上角 **开发者模式（Developer mode）**；
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择 `integrations/chrome-extension/` 目录；
4. 点击工具栏图标打开 Popup 速览审批，或点击「打开 Side Panel」进入侧边栏双模视图（原生审稿/探针/画廊 ⇄ Live Stage `<iframe>`）。

图标徽标（Badge）含义：
- **数字（如 `4`）**：当前待审稿件数量；
- **空白**：在线且暂无待审稿件；
- **`OFF`**：本地服务未启动或不可达。

---

## 4. 离线排障与本地安全边界

### 离线排障

1. 确认 `server.py` 正在运行，且监听端口与插件设置一致（`18879` 或 `8790`）；
2. 在终端执行快速探测：
   ```bash
   curl -s http://127.0.0.1:18879/api/summary
   ```
3. 如果切换了端口，在插件设置区点击 `18879 (Demo)`、`8790 (Local Default)` 或填入 `http://127.0.0.1:<你的端口>` 并点击刷新。

### 安全边界

- **仅限本机回环**：`server.py` 仅监听 `127.0.0.1`，严格校验 `Host == 127.0.0.1:<port>`；三端客户端与 MCP Server 均拒绝任何非回环外部域名。
- **精确 Origin 白名单**：`server.py` 仅对同源 `http://127.0.0.1:<port>`、`app://obsidian.md` 以及精确 51 字符的 `chrome-extension://<32位a-p>` 放行受控本地 CORS 与审批写请求，绝不使用 `Access-Control-Allow-Origin: *`，外部网页、`null`、`file:` 与 `localhost` 伪造源一律返回 `403`。
- **受控内嵌 CSP**：响应头仅允许 `frame-ancestors 'self' chrome-extension: app:`，禁止被任意外部网站 iframe 嵌套。
- **最小权限原则**：Orca 插件不申请 `terminal:send`；Obsidian 插件绝不读写用户笔记库文件；Chrome 扩展仅申请 `sidePanel`、`storage`、`alarms` 与回环 `host_permissions`。
