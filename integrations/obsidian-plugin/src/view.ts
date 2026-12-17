import { ItemView, Notice, WorkspaceLeaf } from "obsidian";
import {
  DEMO_BASE_URL,
  LOCAL_BASE_URL,
  decideReview,
  fetchState,
  normalizeBaseUrl,
  summaryFromState,
  type AmcState,
} from "./client";
import type AgentMissionControlPlugin from "./main";
import type { ViewMode } from "./settings";

export const VIEW_TYPE_AMC = "agent-mission-control-view";

const START_COMMAND = "python3 server.py --demo --port 18879";

function statusClass(status: string): string {
  const s = status.toLowerCase();
  if (s === "online" || s === "on time") return "amc-status-online";
  if (s === "simulated") return "amc-status-simulated";
  if (s === "offline" || s === "overdue" || s === "invalid") return "amc-status-offline";
  return "";
}

export class AmcView extends ItemView {
  plugin: AgentMissionControlPlugin;
  mode: ViewMode;
  state: AmcState | null = null;
  errorText: string | null = null;
  loading = false;

  constructor(leaf: WorkspaceLeaf, plugin: AgentMissionControlPlugin) {
    super(leaf);
    this.plugin = plugin;
    this.mode = plugin.settings.defaultMode;
  }

  getViewType(): string {
    return VIEW_TYPE_AMC;
  }

  getDisplayText(): string {
    return "Mission Control";
  }

  getIcon(): string {
    return "activity";
  }

  async onOpen(): Promise<void> {
    await this.refresh();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  toggleMode(): void {
    this.mode = this.mode === "native" ? "iframe" : "native";
    this.render();
  }

  async refresh(): Promise<void> {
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

  private async handleDecision(action: "accept" | "archive", id: string, title: string): Promise<void> {
    try {
      await decideReview(this.plugin.settings.baseUrl, action, id);
      new Notice(action === "accept" ? `Accepted: ${title}` : `Archived: ${title}`);
      await this.refresh();
    } catch (err) {
      new Notice(`Action failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private render(): void {
    const root = this.contentEl;
    root.empty();
    root.addClass("amc-root");

    let normalizedUrl = this.plugin.settings.baseUrl;
    try {
      normalizedUrl = normalizeBaseUrl(this.plugin.settings.baseUrl);
    } catch {
      // Keep raw value to display validation error cleanly.
    }

    const header = root.createDiv({ cls: "amc-header" });
    const titleGroup = header.createDiv({ cls: "amc-title-group" });
    titleGroup.createEl("h3", {
      cls: "amc-title",
      text: this.state ? this.state.studio : "Agent Mission Control",
    });

    if (this.state) {
      titleGroup.createSpan({
        cls: `amc-pill ${this.state.demo ? "amc-pill-demo" : "amc-pill-online"}`,
        text: this.state.demo ? "DEMO" : "LOCAL",
      });
      titleGroup.createSpan({
        cls: "amc-pill",
        text: `${this.state.reviews.length} 待审`,
      });
    } else {
      titleGroup.createSpan({
        cls: "amc-pill amc-pill-offline",
        text: this.loading ? "SYNCING" : "OFFLINE",
      });
    }

    const toolbar = header.createDiv({ cls: "amc-toolbar" });
    const modeBtn = toolbar.createEl("button", {
      cls: "amc-btn",
      text: this.mode === "native" ? "Live Stage" : "原生视图",
    });
    modeBtn.dataset.amcAction = "toggle-mode";
    modeBtn.addEventListener("click", () => this.toggleMode());

    const refreshBtn = toolbar.createEl("button", {
      cls: "amc-btn",
      text: this.loading ? "刷新中…" : "↻ 刷新",
    });
    refreshBtn.disabled = this.loading;
    refreshBtn.dataset.amcAction = "refresh";
    refreshBtn.addEventListener("click", () => void this.refresh());

    const presets = root.createDiv({ cls: "amc-presets" });
    presets.createSpan({ text: `当前地址：${normalizedUrl}` });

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
      box.createEl("strong", { text: "Mission Control 未连接" });
      box.createEl("div", {
        text: `无法连接到 ${normalizedUrl}${this.errorText ? `（${this.errorText}）` : ""}。请先在本地终端启动服务：`,
      });
      box.createEl("code", { cls: "amc-code", text: START_COMMAND });
      const row = box.createDiv({ cls: "amc-card-actions" });
      const copyBtn = row.createEl("button", { cls: "amc-btn mod-cta", text: "复制启动命令" });
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(START_COMMAND);
          new Notice("已复制启动命令到剪贴板");
        } catch {
          new Notice(START_COMMAND);
        }
      });
      const retryBtn = row.createEl("button", { cls: "amc-btn", text: "重新检测" });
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

    // Native Review Inbox section
    const reviewSection = root.createDiv({ cls: "amc-section" });
    const reviewHead = reviewSection.createDiv({ cls: "amc-section-header" });
    reviewHead.createSpan({ text: `Review Inbox · 待审 ${this.state.reviews.length}` });

    if (this.state.reviews.length === 0) {
      reviewSection.createDiv({ cls: "amc-empty", text: "暂无待审稿件，收件箱已清空。" });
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
          text: this.state.demo && lines.length > 1 ? lines.slice(1).join("\n") : review.body,
        });
        const actions = card.createDiv({ cls: "amc-card-actions" });
        const acceptBtn = actions.createEl("button", {
          cls: "amc-btn amc-btn-accept",
          text: "Accept",
        });
        acceptBtn.dataset.amcReviewAction = "accept";
        acceptBtn.addEventListener("click", () => void this.handleDecision("accept", review.id, review.title));

        const archiveBtn = actions.createEl("button", {
          cls: "amc-btn amc-btn-archive",
          text: "Archive",
        });
        archiveBtn.dataset.amcReviewAction = "archive";
        archiveBtn.addEventListener("click", () => void this.handleDecision("archive", review.id, review.title));
      }
    }

    // Core Probes section
    const coreSection = root.createDiv({ cls: "amc-section" });
    coreSection.createDiv({ cls: "amc-section-header", text: `核心中枢 (${this.state.core.length})` });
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

    // Production Lanes section
    const lanesSection = root.createDiv({ cls: "amc-section" });
    lanesSection.createDiv({ cls: "amc-section-header", text: `产线探针 (${this.state.lanes.length})` });
    for (const lane of this.state.lanes) {
      const card = lanesSection.createDiv({ cls: "amc-card" });
      card.createDiv({ cls: "amc-probe-name", text: lane.name });
      for (const step of lane.steps) {
        const row = card.createDiv({ cls: "amc-probe-row" });
        row.createSpan({ text: step.role ? `${step.name} · ${step.role}` : step.name });
        row.createSpan({ cls: `amc-status-dot ${statusClass(step.status)}`, text: step.status });
      }
    }

    // Hub & Support summary
    const hubSection = root.createDiv({ cls: "amc-section" });
    hubSection.createDiv({
      cls: "amc-section-header",
      text: `${this.state.hub} (${this.state.images.length} assets)`,
    });
    const supportCard = hubSection.createDiv({ cls: "amc-card" });
    supportCard.createDiv({
      cls: "amc-probe-role",
      text: `资产：${this.state.images.join(" · ") || "无"}`,
    });
    supportCard.createDiv({
      cls: "amc-probe-role",
      text: `外围协同：${this.state.support.join(" · ") || "无"}`,
    });
  }
}
