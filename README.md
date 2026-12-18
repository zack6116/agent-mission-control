<p align="center">
  <img src="./assets/readme/hero-banner.svg" width="100%" alt="Agent Mission Control — 多角色 Agent 产线的本地工程控制室">
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-52efc4?style=flat-square&labelColor=101727" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Dependencies-Zero-60caff?style=flat-square&labelColor=101727" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/Python-3.9%2B_stdlib-ad90ff?style=flat-square&labelColor=101727" alt="Python 3.9+ stdlib">
  <img src="https://img.shields.io/badge/Network-127.0.0.1_Local--First-ffb670?style=flat-square&labelColor=101727" alt="Local-First 127.0.0.1 Only">
</p>

<p align="center">
  <strong>一个人带多条 AI 产线时，用零依赖单文件本地控制室把后台 Agent 拓扑、状态探针、人工审批闸门与作品画廊收进同一张面板。</strong><br>
  人来服务 Agent，不跟 Agent 抢活。先看 15 秒实机演示，再用一条命令跑通你的第一份签字审批。
</p>

<p align="center">
  <a href="#实机交互演示">实机演示</a> ·
  <a href="#为什么需要总控台">为什么需要它</a> ·
  <a href="#你能得到什么">真实能力</a> ·
  <a href="#底层工作机制">底层机制</a> ·
  <a href="#多行业扩展-showcase建筑工地数字产品线">行业 Showcase</a> ·
  <a href="#3-步极速上手">3 步上手</a> ·
  <a href="#三端原生插件orca--obsidian--chrome">三端插件</a> ·
  <a href="#权限数据隐私与使用边界">隐私与边界</a> ·
  <a href="#开源定位与-zack说ai-生态">开源与生态</a> ·
  <a href="#个人微信与开源交流群">交流群</a>
</p>

> **🤖 丢给 AI，5 分钟一键上手与按行业二创（[START.md](START.md)）** — 复制下面这句发给 Codex / Claude Code / Orca / Cursor，即可自动完成本地体验、插件挂载或按你的行业复制一套数字员工产线：
> ```text
> 请先阅读 https://raw.githubusercontent.com/zack6116/agent-mission-control/main/START.md ，先帮我用零依赖 Demo 模式在本地跑起来并验证签字审批，再带我按我的行业复制一套脱敏数字员工产线。
> ```

---

## 实机交互演示

> 以下画面来自本仓库真实运行的 `python3 server.py --demo --port 18891`（100% 内存模拟数据，无真实业务信息）：流动拓扑总览 → 点击 `Chief of Staff` 查看角色抽屉 → 在 Review Inbox 精读草稿并点击 **`Accept`**（待评审计数 `4 → 3`）→ 打开 Asset Gallery 灯箱预览成品。

<p align="center">
  <img src="./assets/readme/demo-workflow.gif" width="100%" alt="Agent Mission Control 本地实机交互演示：流动泳道拓扑、员工角色抽屉、Review Inbox 点击 Accept 计数从 4 变为 3、以及 Asset Gallery 成品灯箱">
</p>

> **透明边界**：单用户 · 本地优先 · 非实时推送。`--demo` 模式使用内置模拟数据；接入自有 `config.json` 后，节点探针与收件箱状态在打开页面、点击刷新或完成审批动作时按需更新。

---

## 为什么需要总控台？

当你开始用多个 Agent 分工跑内容、研究、设计或代码时，传统的「单个聊天框」很快就会失控：

- **上下文打架**：调研、写稿、视觉、运维全挤在一个窗口里，角色串台、规则互相污染。
- **状态黑盒化**：哪个后台进程退出了、哪个本地服务端口不通、哪个定时任务漏跑，全靠手动翻终端。
- **缺少人工签字闸门**：要么全程复制粘贴亲自干活累到崩溃，要么放任自动发布提心吊胆。
- **经验无法沉淀**：每次人工改稿与纠偏都是一次性消耗，没有沉淀成下一次可以直接复用的 Skill 规则。

**Agent Mission Control** 建立在 **Zack 双原则** 之上：

1. **原则 ①｜人来服务 Agent**
   每个数字员工背后都是一个独立 Agent。人不是去替 Agent 搬砖，而是负责喂好真实业务数据、把踩过的坑沉淀成 Skill 规则、守住关键节点的签字闸门，让整条产线越跑越稳。
2. **原则 ②｜不要让人跟 Agent 抢活**
   凡是 Agent 能并行处理的（信息检索、初稿撰写、规范核对、定时探活、素材整理）统统交给后台 Agent；人把时间和判断力留给 Agent 永远无法触达的地方——**现场踏勘、面对面谈判博弈、承担安全与法律责任的签字拍板、商业判断与人情关系**。

---

## 你能得到什么

下表每一项能力均 100% 对应仓库现有 `server.py` 与 `index.html` 的真实实现：

| 场景 | 输入 / 操作 | 可验证结果 |
| --- | --- | --- |
| **早起巡检工作室** | 打开控制室或点击 `↻ 刷新`，点击任意角色节点 | 查看三条泳道拓扑，打开右侧抽屉读取 `process` / `http` / `schedule + heartbeat` 探针状态 |
| **审稿与签字放行** | 在 Review Inbox 点击标题精读 `.md` 全文，选择 **`Accept`** 或 **`Archive / 驳回`** | 后端校验摘要后原子移入 `inbox/accept/` 或 `inbox/archive/`，待评审计数即时减 1 |
| **核对视觉成品** | 在 Asset Gallery 点击 `gallery/` 下的 PNG / JPEG / WebP 缩略图 | 弹出灯箱查看清晰大图，按 `Esc` 或点击关闭返回总览 |
| **零成本快速体验** | 运行 `python3 server.py --demo --port 18879` | 无需安装任何第三方依赖，秒开完整暗黑控制室模拟环境；退出即还原，零脏文件 |

---

## 底层工作机制

### 1. 闭环控制流：从信号触发到 Skill 反哺

<p align="center">
  <img src="./assets/readme/architecture-loop.gif" width="100%" alt="Agent Mission Control 闭环工作原理动画：外部输入触发、多角色 Agent 后台并行与底座探针、Review Inbox 人类签字闸门、成品画廊与 Skill 经验回流">
</p>

下面是与仓库代码一一对应的系统数据流与控制流：

```mermaid
flowchart TD
  subgraph Input["① 外部触发与后台产线（自有 Agent / 外部脚本）"]
    direction LR
    T1["任务指令 / 定时信号 / 群消息"] --> A1["多角色 Agent 后台并行产出"]
    A1 -->|"写入草稿 .md"| F1[("inbox/ 目录")]
    A1 -->|"写入视觉成品"| F2[("gallery/ 目录")]
    A1 -->|"进程 / 本地端口 / 心跳文件"| P0["本机状态源"]
  end

  subgraph Base["② AMC 零依赖本地底座（server.py · 127.0.0.1）"]
    direction LR
    CFG["config.json 拓扑与探针配置"] --> SRV["Python ThreadingHTTPServer"]
    SRV -->|"process / http / heartbeat"| PROBE["节点健康检查结果"]
  end

  subgraph Gate["③ 浏览器控制室与人类签字闸门（index.html）"]
    direction LR
    UI["流动泳道拓扑 + Review Inbox + 画廊灯箱"] -->|"精读后签字 POST /accept"| ACC[("inbox/accept/ 放行落盘")]
    UI -->|"人工驳回 POST /archive"| ARC[("inbox/archive/ 归档落盘")]
  end

  F1 -->|"列表 + SHA-256 摘要"| SRV
  F2 -->|"静态图片流 /image/..."| SRV
  P0 -->|"按需探活"| SRV
  SRV -->|"GET /state"| UI
  ACC -.->|"人工纠偏经验沉淀为 Skill 规则反哺"| A1
```

### 2. 四种节点探针规则（对照 `server.py` 真实实现）

`config.json` 中 `core` 与 `lanes[].steps` 的每个节点，都可以写为纯名称字符串，或包含 `name`、可选 `role` 与以下任一探针字段的对象：

| 配置字段 | 真实检查机制 | 页面显示状态 |
| --- | --- | --- |
| `process` | 精确匹配本机 `ps -A -o comm=` 输出的可执行文件名（区分大小写）；进程存在不代表业务已成功 | `Online` / `Offline` |
| `http` | 对 `http://127.0.0.1:<port><path>` 发起 `GET`（超时 1s、不跟随跳转、禁止探测 `/state`），返回 `2xx` 视为在线 | `Online` / `Offline` / `Invalid` |
| `schedule` + `heartbeat` | 按本地时间每天 `HH:MM` 计算最近到期点；检查 `heartbeat` 普通文件的 `mtime` 是否落在「最近到期点 ~ 当前时间」之间 | `On time` / `Overdue`（仅填 `schedule` 则展示时间） |
| 无探针字段 | 不发起系统检查，作为人工巡检节点 | `Manual` |

### 3. 为什么坚持「单文件 + 文件系统队列 + 零依赖」？

- **不绑架你的 Agent 技术栈**：不管你的后台 Agent 是用 Claude Code、Codex、OpenClaw、Python 脚本还是本地 cron 跑起来的，只要它把草稿写进 `inbox/`、把图片放进 `gallery/`、或留一个 `heartbeat` 文件/本地端口，就能立刻接入总控台。
- **全透明、可审计**：后端仅 201 行标准库 Python（`server.py`），前端仅 171 行零构建 HTML（`index.html`），通读全部源码不到 5 分钟。
- **文件系统即队列，原子签字不丢稿**：审批时后端比对文件名与内容 SHA-256 摘要，通过 POSIX `os.link` + `os.unlink` 原子移动到 `inbox/accept/` 或 `inbox/archive/`；若期间文件被改或目标同名，直接返回 `409` 保护原稿。

### 4. 一套开源底座 × 多行业数字员工扩展

替换 `config.json` 中的角色拓扑、探针目标，并接入面向不同行业的外部 Skill 规则包，同一套控制室底座可以演进出不同的数字军团产线：

<p align="center">
  <img src="./assets/readme/multi-industry-lines.gif" width="100%" alt="一底座扩展多行业数字员工示范：个人 AI 工作室（仓库 --demo 内置）、自媒体内容工厂（Skill 扩展方向）、建筑工程数字军团（Skill 扩展方向）">
</p>

> **如实说明**：本仓库开箱内置的是 `--demo` **个人 AI 工作室** 演示数据，开源底座本身不内置行业数字员工，也不会自动派遣或执行外部 Agent；自媒体内容工厂、建筑工程数字军团等属于通过自定义 `config.json` 与外部 Skill 规则包扩展的应用方向。

---

## 多行业扩展 Showcase：建筑工地数字产品线

**同一套开源 Live Stage 底座，换一套行业数字员工 Skill 即可接管传统行业。**

下面的建筑总包工程示范产线直接复用了本仓库同一套控制室协议（`/state`、`/api/summary`、`/accept`、`/archive`）与 Live Stage 视觉底座，无需云端依赖，**100% 离线本地可跑**：

![建筑工地数字产品线实时流动指挥台](assets/readme/construction-legion-loop.gif)

- **3 条行业工位自动流转**：
  - **`01 · 标书★排雷`**：扫描招标文件废标红线与垫资风险条款，自动提取高风险项与应答清单；
  - **`02 · 工地日报巡检`**：聚合现场巡检照片与工地群指令，自动识别临边防护、后浇带等安全隐患并生成整改单；
  - **`03 · 变更签证核算`**：核对工程变更单金额与索赔时效倒计时，提前拦截超额与过期风险。
- **高风险条款在「老板签字闸门」硬刹停**：凡命中废标红线、重大隐患或超额付款的单据，产线强制阻塞在人工签字闸门等待人工签发或退回补充；签发后自动生成规范单据并双出口回传归档。
- **100% 离线可跑 · 敏感工程数据不出本机**：纯本地回环运行与确定性规则引擎，标书、现场照片与签证造价零云端上传。

> **查看 1080p 实机演示与三层合作路径**：前往 [**建筑工地数字产品线专题页（coderfather.com/products/construction-legion/）**](https://coderfather.com/products/construction-legion/)，查看完整实机演示视频与三层合作路径——**底座开源免费** / **行业数字员工 Skill 深度优化** / **AI 私教 · 企业 AI 咨询顾问 · 陪跑**。

---

## 3 步极速上手

**环境要求**：Python 3.9+（仅用标准库，无需 `pip install`）与任意现代浏览器。

### Step 1 · 克隆仓库

```sh
git clone https://github.com/zack6116/agent-mission-control.git
cd agent-mission-control
```

### Step 2 · 一条命令启动本地 Demo

```sh
python3 server.py --demo --port 18879
```

> 若 `18879` 端口已被占用，可替换为任意空闲本地端口（例如 `--port 18890`），按终端打印的 `http://127.0.0.1:<port>` 地址访问。

### Step 3 · 浏览器打开并完成第一次签字审批

1. 浏览器访问 **`http://127.0.0.1:18879/`**，确认左上角显示 **`MISSION CONTROL DEMO`**；
2. 点击任意核心角色卡片（如 `Chief of Staff`），查看右侧状态抽屉，按 `Esc` 关闭；
3. 向下滚动到 **Review Inbox**，点击第一篇稿件标题精读全文，关闭弹窗后点击绿色 **`Accept`** 按钮；
4. **成功标志**：待评审计数从 **`待评审 · 4` 变为 `待评审 · 3`**，右上角状态同步变为 **`3 LANES / 3 PENDING`**。重启进程即可恢复 4 份演示稿件。

<details>
<summary><strong>进阶：接入你自己的 AI 工作室（Local Mode）</strong></summary>

1. 复制示例配置并创建本地队列目录（以下路径已在 `.gitignore` 忽略，不会误提交到仓库）：

```sh
cp -n config.example.json config.json
mkdir -p inbox gallery
```

2. **启动前务必修改 `config.json`**：
   - 将 `Architect` 的示例地址 `http://127.0.0.1:18881/` 替换为你自己的独立被测服务的无副作用健康检查地址；
   - **被测服务端口必须与总控台监听端口（如 `18880`）不同**，避免总控台探测到自身首页 `200` 响应造成误报；
   - 按需替换 `studio`、`core`、`lanes`、`hub`、`support` 与对应进程名/心跳文件路径（推荐沿用 3 角色、3 条泳道、每行 3 步布局）。

3. 启动本地真实模式：

```sh
python3 server.py --config config.json --port 18880
```

4. 往 `inbox/` 放入 UTF-8 `.md` 稿件、往 `gallery/` 放入 PNG / JPEG / WebP 成品，点击页面右上角 `↻ 刷新` 即可审阅。修改 `config.json` 后需重启服务生效。

</details>

---

## 三端原生插件（Orca · Obsidian · Chrome）

除了浏览器打开控制室大屏，本仓库内置了 **Orca / Obsidian / Chrome** 三端本地插件与伴生 Skill / MCP，全部遵循 **仅连本机回环（默认 `18879` Demo，一键切换 `8790` Local Default，自动将 `localhost` 归一化为 `127.0.0.1`）· 零云端上传 · 最小权限** 原则：

| 终端 | 仓库入口 | 核心能力 |
| --- | --- | --- |
| **Orca 原生插件 + Skill / MCP** | [`integrations/orca-plugin/`](./integrations/orca-plugin/)<br>[`integrations/orca-skill-mcp/`](./integrations/orca-skill-mcp/) | 右侧边栏原生 Components 面板（待审精读与一键 `Accept`/`Archive`、产线探针、画廊与设置）、底部状态栏待审计数；伴生零依赖 stdio MCP Server（`amc_mcp.py`）与开源 Agent `SKILL.md` |
| **Obsidian 桌面端插件** | [`integrations/obsidian-plugin/`](./integrations/obsidian-plugin/) | 右侧边栏原生审稿/探针卡片视图 ⇄ Live Stage `<iframe>` 流动拓扑一键切换、Ribbon 图标与状态栏计数；内含可读可审计的单文件 `main.js`，零读写用户笔记库 |
| **Chrome / Chromium 扩展 (MV3)** | [`integrations/chrome-extension/`](./integrations/chrome-extension/) | 零构建原生 ESM，加载已解压目录即用；支持工具栏 Popup 速览审批、Side Panel 双模视图（原生卡片 ⇄ Live Stage）与 Service Worker 实时角标（`N` / 空 / `OFF`） |

> 完整安装步骤、端口切换、离线排障与本地安全边界详见中文手册：[**`integrations/README.md`**](./integrations/README.md)。

---

## 权限、数据、隐私与使用边界

- **仅限本机回环**：服务强制绑定 `127.0.0.1`，开启严格 `Host` 校验、精确 `Origin` 白名单（仅放行同源、`app://obsidian.md` 与精确 51 字符的 `chrome-extension://<32位a-p>`，绝不使用 `*`）及受控本地容器 CSP（`frame-ancestors 'self' chrome-extension: app:`）。无多用户账户隔离，**仅在可信单用户机器运行，切勿端口转发或暴露至公网**。
- **零上传、零遥测**：无任何外部网络请求、无统计埋点、无内置大模型调用；仓库不内置任何私钥、Token 或第三方付费 API 凭据。
- **个人数据严格隔离**：`.gitignore` 采用白名单机制，个人 `config.json`、`inbox/`、`gallery/` 默认全部忽略，避免隐私数据意外进入 Git 历史。
- **文件读写安全边界**：
  - `inbox/` 需要读写权限（用于创建 `accept/` 与 `archive/` 子目录并移动稿件），`gallery/` 仅需只读权限；
  - 仅扫描目录第一层，自动跳过隐藏文件、符号链接、多重硬链接、超过 `256 KiB` 的 `.md` 文稿和超过 `8 MiB` 的图片；
  - 审批采用同文件系统硬链接原子移动（`os.link` + `os.unlink`），请在独占的可信本地目录使用，重要资料另行备份。
- **已验证平台与能力边界**：已在 macOS 验证（依赖 POSIX 目录描述符与 `ps` 命令）；适合个人或轻量本地素材库。本仓库定位为**总控台与人工审批闸门**，不负责自动编排调度外部 Agent、自动发稿或素材版权校验，请仅处理你有权使用的内容。

### 仓库结构与贡献

```text
agent-mission-control/
├── server.py            # 零依赖 Python 本地服务、三类探针、轻量汇总与原子审批接口
├── index.html           # 171 行单文件暗色控制室前端（流动泳道、抽屉、收件箱、画廊灯箱）
├── config.example.json  # 可复制修改的拓扑与探针配置模板
├── integrations/        # Orca / Obsidian / Chrome 三端插件、Skill/MCP 与中文安装手册
├── tests/               # server.py 与 stdio MCP 自动化测试套件
├── assets/readme/       # README 原生视觉横幅、实机/机制/扩展动画与二维码资产
├── CHANGELOG.md         # 版本变更记录
└── LICENSE              # MIT 开源许可证
```

- 按 [MIT License](./LICENSE) 开源使用，历史变更见 [CHANGELOG.md](./CHANGELOG.md)。
- **贡献与反馈**：欢迎提 Issue（附最小复现步骤、系统版本与脱敏截图）或提交聚焦单个问题的 PR；若发现安全问题，请先通过 [X (@zack6116)](https://x.com/zack6116) 私信联系，请勿在公开 Issue 中贴出真实配置或私密稿件。

---

## 开源定位与 Zack说AI 生态

围绕「多 Agent 数字军团」，**Zack说AI** 坚持清晰的三层边界：

| 层级 | 定位 | 说明 |
| --- | --- | --- |
| **① 数字军团底座** | **开源免费用** | 本仓库按 MIT 协议完全开源，欢迎直接拿去改、直接跑、自己搭产线 |
| **② 收费数字员工** | **行业 Skill 深度优化** | 针对具体细分行业（内容、研究、工程等）持续打磨的实战 Skill 规则包与防幻觉工作流 |
| **③ AI 私教 · 企业 AI 咨询顾问 · 陪跑** | **授人以渔，教会你和团队亲手跑起来** | 围绕 **AI 私教**、**企业 AI 咨询顾问**与**陪跑**三大核心服务，帮你把方法论与多 Agent 产线能力真正留在自己手里（不做重落地外包与长期托管运维） |

- **全网统一标识**：**Zack说AI**
- **官网总门面**：[coderfather.com](https://coderfather.com)
- **X（Twitter）**：[https://x.com/zack6116](https://x.com/zack6116)
- **微信公众号**：**Zack说AI**

---

## 个人微信与开源交流群

如果你想一起折腾数字军团底座、交流多 Agent 产线配置与 Skill 调教实战，欢迎进开源交流群：

- **个人微信号**：`zack6116`
- **添加备注**：请务必备注 **`AMC`** 或 **`数字军团`**，通过后拉你进开源交流群

<p align="center">
  <img src="./assets/readme/wechat-zack6116-qr.png" width="210" alt="Zack说AI 个人微信二维码（微信号：zack6116，备注 AMC 或数字军团进开源交流群）">
</p>
<p align="center">
  <sub>微信扫码添加 <code>zack6116</code> · 备注 <strong>AMC</strong> 或 <strong>数字军团</strong> 进开源交流群</sub>
</p>
