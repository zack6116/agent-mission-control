var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => AgentMissionControlPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/client.ts
var import_obsidian = require("obsidian");
var DEMO_BASE_URL = "http://127.0.0.1:18879";
var LOCAL_BASE_URL = "http://127.0.0.1:8790";
var OBSIDIAN_ORIGIN = "app://obsidian.md";
var AmcClientError = class extends Error {
  constructor(kind, message, status) {
    super(message);
    this.name = "AmcClientError";
    this.kind = kind;
    this.status = status;
  }
};
function normalizeBaseUrl(raw) {
  const text = (raw ?? DEMO_BASE_URL).trim().replace(/\/+$/, "");
  if (!text) {
    throw new AmcClientError("invalid-url", "Server URL cannot be empty.");
  }
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new AmcClientError(
      "invalid-url",
      "Invalid URL. Expected http://127.0.0.1:<port> or http://localhost:<port>."
    );
  }
  if (parsed.protocol !== "http:") {
    throw new AmcClientError("invalid-url", "Only http:// loopback URLs are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new AmcClientError("invalid-url", "Credentials in URL are not allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new AmcClientError("invalid-url", "Only loopback hosts (127.0.0.1 or localhost) are allowed.");
  }
  if (parsed.pathname && parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new AmcClientError("invalid-url", "Server URL must not include a path, query, or hash.");
  }
  const port = parsed.port ? Number(parsed.port) : 80;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new AmcClientError("invalid-url", "Invalid port number.");
  }
  return `http://127.0.0.1:${port}`;
}
function summaryFromState(state) {
  return {
    studio: state.studio,
    demo: state.demo,
    core_count: state.core.length,
    lane_count: state.lanes.length,
    pending_reviews: state.reviews.length,
    review_titles: state.reviews.map((r) => r.title),
    image_count: state.images.length
  };
}
async function runWithTimeout(promise, timeoutMs = 3e3) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new AmcClientError("timeout", `Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } catch (err) {
    if (err instanceof AmcClientError) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new AmcClientError("offline", msg);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}
async function fetchState(rawUrl, timeoutMs = 3e3) {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    (0, import_obsidian.requestUrl)({
      url: `${baseUrl}/state`,
      method: "GET",
      headers: { Origin: OBSIDIAN_ORIGIN },
      throw: false
    }),
    timeoutMs
  );
  if (res.status < 200 || res.status >= 300) {
    throw new AmcClientError("http", `HTTP ${res.status} loading /state`, res.status);
  }
  return res.json;
}
async function fetchSummary(rawUrl, timeoutMs = 3e3) {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    (0, import_obsidian.requestUrl)({
      url: `${baseUrl}/api/summary`,
      method: "GET",
      headers: { Origin: OBSIDIAN_ORIGIN },
      throw: false
    }),
    timeoutMs
  );
  if (res.status === 404) {
    const state = await fetchState(baseUrl, timeoutMs);
    return summaryFromState(state);
  }
  if (res.status < 200 || res.status >= 300) {
    throw new AmcClientError("http", `HTTP ${res.status} loading /api/summary`, res.status);
  }
  return res.json;
}
async function decideReview(rawUrl, action, id, timeoutMs = 3e3) {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    (0, import_obsidian.requestUrl)({
      url: `${baseUrl}/${action}`,
      method: "POST",
      headers: {
        Origin: OBSIDIAN_ORIGIN,
        "Content-Type": "text/plain; charset=utf-8"
      },
      body: id,
      throw: false
    }),
    timeoutMs
  );
  if (res.status < 200 || res.status >= 300) {
    throw new AmcClientError("http", `HTTP ${res.status} executing /${action}`, res.status);
  }
}

// src/settings.ts
var import_obsidian2 = require("obsidian");
var DEFAULT_SETTINGS = {
  baseUrl: DEMO_BASE_URL,
  pollIntervalSec: 15,
  defaultMode: "native"
};
var AmcSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Agent Mission Control" });
    let draftUrl = this.plugin.settings.baseUrl;
    new import_obsidian2.Setting(containerEl).setName("Local Server URL").setDesc("Loopback address only (http://127.0.0.1:<port> or http://localhost:<port>). localhost is normalized to 127.0.0.1.").addText(
      (text) => text.setPlaceholder(DEMO_BASE_URL).setValue(this.plugin.settings.baseUrl).onChange((value) => {
        draftUrl = value;
      })
    ).addButton(
      (btn) => btn.setButtonText("Save").setCta().onClick(async () => {
        try {
          const normalized = normalizeBaseUrl(draftUrl);
          await this.plugin.updateBaseUrl(normalized);
          new import_obsidian2.Notice(`Mission Control URL set to ${normalized}`);
          this.display();
        } catch (err) {
          new import_obsidian2.Notice(err instanceof Error ? err.message : String(err));
        }
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Quick Presets").setDesc("Switch between the Demo port (18879) and Local Default port (8790).").addButton(
      (btn) => btn.setButtonText("18879 (Demo)").onClick(async () => {
        await this.plugin.updateBaseUrl(DEMO_BASE_URL);
        new import_obsidian2.Notice(`Switched to ${DEMO_BASE_URL}`);
        this.display();
      })
    ).addButton(
      (btn) => btn.setButtonText("8790 (Local Default)").onClick(async () => {
        await this.plugin.updateBaseUrl(LOCAL_BASE_URL);
        new import_obsidian2.Notice(`Switched to ${LOCAL_BASE_URL}`);
        this.display();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Default View Mode").setDesc("Choose between compact native cards or the full Live Stage iframe.").addDropdown(
      (drop) => drop.addOption("native", "Native Cards (Default)").addOption("iframe", "Live Stage (iframe)").setValue(this.plugin.settings.defaultMode).onChange(async (value) => {
        this.plugin.settings.defaultMode = value === "iframe" ? "iframe" : "native";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian2.Setting(containerEl).setName("Status Bar Poll Interval (seconds)").setDesc("Refresh frequency for status bar pending review counts (5\u2013300 seconds).").addText(
      (text) => text.setPlaceholder("15").setValue(String(this.plugin.settings.pollIntervalSec)).onChange(async (value) => {
        const parsed = Number.parseInt(value, 10);
        if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 300) {
          this.plugin.settings.pollIntervalSec = parsed;
          await this.plugin.saveSettings();
          this.plugin.restartPolling();
        }
      })
    );
  }
};

// src/view.ts
var import_obsidian3 = require("obsidian");
var VIEW_TYPE_AMC = "agent-mission-control-view";
var START_COMMAND = "python3 server.py --demo --port 18879";
function statusClass(status) {
  const s = status.toLowerCase();
  if (s === "online" || s === "on time") return "amc-status-online";
  if (s === "simulated") return "amc-status-simulated";
  if (s === "offline" || s === "overdue" || s === "invalid") return "amc-status-offline";
  return "";
}
var AmcView = class extends import_obsidian3.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.state = null;
    this.errorText = null;
    this.loading = false;
    this.plugin = plugin;
    this.mode = plugin.settings.defaultMode;
  }
  getViewType() {
    return VIEW_TYPE_AMC;
  }
  getDisplayText() {
    return "Mission Control";
  }
  getIcon() {
    return "activity";
  }
  async onOpen() {
    await this.refresh();
  }
  async onClose() {
    this.contentEl.empty();
  }
  toggleMode() {
    this.mode = this.mode === "native" ? "iframe" : "native";
    this.render();
  }
  async refresh() {
    this.loading = true;
    this.render();
    try {
      const normalized = normalizeBaseUrl(this.plugin.settings.baseUrl);
      const state = await fetchState(normalized);
      this.state = state;
      this.errorText = null;
      this.plugin.updateStatusBarFromSummary(summaryFromState(state), normalized);
    } catch (err) {
      this.state = null;
      this.errorText = err instanceof Error ? err.message : String(err);
      this.plugin.updateStatusBarFromSummary(null, this.plugin.settings.baseUrl);
    } finally {
      this.loading = false;
      this.render();
    }
  }
  async handleDecision(action, id, title) {
    try {
      await decideReview(this.plugin.settings.baseUrl, action, id);
      new import_obsidian3.Notice(action === "accept" ? `Accepted: ${title}` : `Archived: ${title}`);
      await this.refresh();
    } catch (err) {
      new import_obsidian3.Notice(`Action failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  render() {
    const root = this.contentEl;
    root.empty();
    root.addClass("amc-root");
    let normalizedUrl = this.plugin.settings.baseUrl;
    try {
      normalizedUrl = normalizeBaseUrl(this.plugin.settings.baseUrl);
    } catch {
    }
    const header = root.createDiv({ cls: "amc-header" });
    const titleGroup = header.createDiv({ cls: "amc-title-group" });
    titleGroup.createEl("h3", {
      cls: "amc-title",
      text: this.state ? this.state.studio : "Agent Mission Control"
    });
    if (this.state) {
      titleGroup.createSpan({
        cls: `amc-pill ${this.state.demo ? "amc-pill-demo" : "amc-pill-online"}`,
        text: this.state.demo ? "DEMO" : "LOCAL"
      });
      titleGroup.createSpan({
        cls: "amc-pill",
        text: `${this.state.reviews.length} \u5F85\u5BA1`
      });
    } else {
      titleGroup.createSpan({
        cls: "amc-pill amc-pill-offline",
        text: this.loading ? "SYNCING" : "OFFLINE"
      });
    }
    const toolbar = header.createDiv({ cls: "amc-toolbar" });
    const modeBtn = toolbar.createEl("button", {
      cls: "amc-btn",
      text: this.mode === "native" ? "Live Stage" : "\u539F\u751F\u89C6\u56FE"
    });
    modeBtn.dataset.amcAction = "toggle-mode";
    modeBtn.addEventListener("click", () => this.toggleMode());
    const refreshBtn = toolbar.createEl("button", {
      cls: "amc-btn",
      text: this.loading ? "\u5237\u65B0\u4E2D\u2026" : "\u21BB \u5237\u65B0"
    });
    refreshBtn.disabled = this.loading;
    refreshBtn.dataset.amcAction = "refresh";
    refreshBtn.addEventListener("click", () => void this.refresh());
    const presets = root.createDiv({ cls: "amc-presets" });
    presets.createSpan({ text: `\u5F53\u524D\u5730\u5740\uFF1A${normalizedUrl}` });
    const demoBtn = presets.createEl("button", { cls: "amc-btn", text: "18879 (Demo)" });
    demoBtn.addEventListener("click", async () => {
      await this.plugin.updateBaseUrl(DEMO_BASE_URL);
    });
    const localBtn = presets.createEl("button", { cls: "amc-btn", text: "8790 (Local Default)" });
    localBtn.addEventListener("click", async () => {
      await this.plugin.updateBaseUrl(LOCAL_BASE_URL);
    });
    if (!this.state) {
      const box = root.createDiv({ cls: "amc-offline-box" });
      box.createEl("strong", { text: "Mission Control \u672A\u8FDE\u63A5" });
      box.createEl("div", {
        text: `\u65E0\u6CD5\u8FDE\u63A5\u5230 ${normalizedUrl}${this.errorText ? `\uFF08${this.errorText}\uFF09` : ""}\u3002\u8BF7\u5148\u5728\u672C\u5730\u7EC8\u7AEF\u542F\u52A8\u670D\u52A1\uFF1A`
      });
      box.createEl("code", { cls: "amc-code", text: START_COMMAND });
      const row = box.createDiv({ cls: "amc-card-actions" });
      const copyBtn = row.createEl("button", { cls: "amc-btn mod-cta", text: "\u590D\u5236\u542F\u52A8\u547D\u4EE4" });
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(START_COMMAND);
          new import_obsidian3.Notice("\u5DF2\u590D\u5236\u542F\u52A8\u547D\u4EE4\u5230\u526A\u8D34\u677F");
        } catch {
          new import_obsidian3.Notice(START_COMMAND);
        }
      });
      const retryBtn = row.createEl("button", { cls: "amc-btn", text: "\u91CD\u65B0\u68C0\u6D4B" });
      retryBtn.addEventListener("click", () => void this.refresh());
      return;
    }
    if (this.mode === "iframe") {
      const wrap = root.createDiv({ cls: "amc-iframe-wrap" });
      const iframe = wrap.createEl("iframe", { cls: "amc-stage-iframe" });
      iframe.src = normalizedUrl;
      iframe.setAttribute("title", "Agent Mission Control Live Stage");
      return;
    }
    const reviewSection = root.createDiv({ cls: "amc-section" });
    const reviewHead = reviewSection.createDiv({ cls: "amc-section-header" });
    reviewHead.createSpan({ text: `Review Inbox \xB7 \u5F85\u5BA1 ${this.state.reviews.length}` });
    if (this.state.reviews.length === 0) {
      reviewSection.createDiv({ cls: "amc-empty", text: "\u6682\u65E0\u5F85\u5BA1\u7A3F\u4EF6\uFF0C\u6536\u4EF6\u7BB1\u5DF2\u6E05\u7A7A\u3002" });
    } else {
      for (const review of this.state.reviews) {
        const card = reviewSection.createDiv({ cls: "amc-card" });
        const lines = review.body.split("\n");
        if (this.state.demo && lines[0]) {
          card.createDiv({ cls: "amc-review-meta", text: lines[0] });
        }
        card.createDiv({ cls: "amc-review-title", text: review.title });
        card.createEl("p", {
          cls: "amc-review-body",
          text: this.state.demo && lines.length > 1 ? lines.slice(1).join("\n") : review.body
        });
        const actions = card.createDiv({ cls: "amc-card-actions" });
        const acceptBtn = actions.createEl("button", {
          cls: "amc-btn amc-btn-accept",
          text: "Accept"
        });
        acceptBtn.dataset.amcReviewAction = "accept";
        acceptBtn.addEventListener("click", () => void this.handleDecision("accept", review.id, review.title));
        const archiveBtn = actions.createEl("button", {
          cls: "amc-btn amc-btn-archive",
          text: "Archive"
        });
        archiveBtn.dataset.amcReviewAction = "archive";
        archiveBtn.addEventListener("click", () => void this.handleDecision("archive", review.id, review.title));
      }
    }
    const coreSection = root.createDiv({ cls: "amc-section" });
    coreSection.createDiv({ cls: "amc-section-header", text: `\u6838\u5FC3\u4E2D\u67A2 (${this.state.core.length})` });
    const coreGrid = coreSection.createDiv({ cls: "amc-probe-grid" });
    for (const node of this.state.core) {
      const card = coreGrid.createDiv({ cls: "amc-card" });
      const row = card.createDiv({ cls: "amc-probe-row" });
      row.createSpan({ cls: "amc-probe-name", text: node.name });
      row.createSpan({ cls: `amc-status-dot ${statusClass(node.status)}`, text: node.status });
      if (node.role) {
        card.createDiv({ cls: "amc-probe-role", text: node.role });
      }
    }
    const lanesSection = root.createDiv({ cls: "amc-section" });
    lanesSection.createDiv({ cls: "amc-section-header", text: `\u4EA7\u7EBF\u63A2\u9488 (${this.state.lanes.length})` });
    for (const lane of this.state.lanes) {
      const card = lanesSection.createDiv({ cls: "amc-card" });
      card.createDiv({ cls: "amc-probe-name", text: lane.name });
      for (const step of lane.steps) {
        const row = card.createDiv({ cls: "amc-probe-row" });
        row.createSpan({ text: step.role ? `${step.name} \xB7 ${step.role}` : step.name });
        row.createSpan({ cls: `amc-status-dot ${statusClass(step.status)}`, text: step.status });
      }
    }
    const hubSection = root.createDiv({ cls: "amc-section" });
    hubSection.createDiv({
      cls: "amc-section-header",
      text: `${this.state.hub} (${this.state.images.length} assets)`
    });
    const supportCard = hubSection.createDiv({ cls: "amc-card" });
    supportCard.createDiv({
      cls: "amc-probe-role",
      text: `\u8D44\u4EA7\uFF1A${this.state.images.join(" \xB7 ") || "\u65E0"}`
    });
    supportCard.createDiv({
      cls: "amc-probe-role",
      text: `\u5916\u56F4\u534F\u540C\uFF1A${this.state.support.join(" \xB7 ") || "\u65E0"}`
    });
  }
};

// src/main.ts
var AgentMissionControlPlugin = class extends import_obsidian4.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.statusBarEl = null;
    this.pollTimerId = null;
  }
  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE_AMC, (leaf) => new AmcView(leaf, this));
    this.addRibbonIcon("activity", "Agent Mission Control", () => {
      void this.activateView();
    });
    this.statusBarEl = this.addStatusBarItem();
    this.statusBarEl.addClass("amc-status-bar");
    this.statusBarEl.setText("AMC \xB7 --");
    this.statusBarEl.addEventListener("click", () => {
      void this.activateView();
    });
    this.addCommand({
      id: "open-mission-control",
      name: "Open Agent Mission Control",
      callback: () => {
        void this.activateView();
      }
    });
    this.addCommand({
      id: "refresh-mission-control",
      name: "Refresh Agent Mission Control",
      callback: () => {
        void this.refreshOpenViews();
        void this.pollSummary();
      }
    });
    this.addCommand({
      id: "toggle-mission-control-stage",
      name: "Toggle Native / Live Stage View",
      callback: () => {
        const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_AMC);
        for (const leaf of leaves) {
          if (leaf.view instanceof AmcView) {
            leaf.view.toggleMode();
          }
        }
      }
    });
    this.addSettingTab(new AmcSettingTab(this.app, this));
    void this.pollSummary();
    this.restartPolling();
  }
  onunload() {
    this.clearPollTimer();
  }
  async loadSettings() {
    const loaded = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...loaded ?? {} };
    try {
      this.settings.baseUrl = normalizeBaseUrl(this.settings.baseUrl);
    } catch {
      this.settings.baseUrl = DEFAULT_SETTINGS.baseUrl;
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async updateBaseUrl(nextUrl) {
    this.settings.baseUrl = normalizeBaseUrl(nextUrl);
    await this.saveSettings();
    await this.pollSummary();
    await this.refreshOpenViews();
  }
  updateStatusBarFromSummary(summary, baseUrl) {
    if (!this.statusBarEl) return;
    if (summary) {
      this.statusBarEl.setText(`AMC \xB7 ${summary.pending_reviews} \u5F85\u5BA1`);
      this.statusBarEl.setAttr(
        "aria-label",
        `${summary.studio} (${summary.demo ? "Demo" : "Local"}) \xB7 ${baseUrl}`
      );
    } else {
      this.statusBarEl.setText("AMC \xB7 \u79BB\u7EBF");
      this.statusBarEl.setAttr("aria-label", `Agent Mission Control offline (${baseUrl})`);
    }
  }
  clearPollTimer() {
    if (this.pollTimerId !== null) {
      window.clearInterval(this.pollTimerId);
      this.pollTimerId = null;
    }
  }
  restartPolling() {
    this.clearPollTimer();
    const sec = Math.min(300, Math.max(5, Math.round(this.settings.pollIntervalSec || 15)));
    this.pollTimerId = this.registerInterval(
      window.setInterval(() => {
        void this.pollSummary();
      }, sec * 1e3)
    );
  }
  async pollSummary() {
    try {
      const normalized = normalizeBaseUrl(this.settings.baseUrl);
      const summary = await fetchSummary(normalized);
      this.updateStatusBarFromSummary(summary, normalized);
    } catch {
      this.updateStatusBarFromSummary(null, this.settings.baseUrl);
    }
  }
  async refreshOpenViews() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_AMC);
    for (const leaf of leaves) {
      if (leaf.view instanceof AmcView) {
        await leaf.view.refresh();
      }
    }
  }
  async activateView() {
    const { workspace } = this.app;
    if (!workspace.layoutReady) {
      await new Promise((resolve) => workspace.onLayoutReady(() => resolve()));
    }
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_AMC)[0] ?? null;
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
      if (leaf) {
        await leaf.setViewState({ type: VIEW_TYPE_AMC, active: true });
      }
    }
    if (leaf) {
      await workspace.revealLeaf(leaf);
    }
  }
};
