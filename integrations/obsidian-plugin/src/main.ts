import { Plugin, WorkspaceLeaf } from "obsidian";
import { fetchSummary, normalizeBaseUrl, type AmcSummary } from "./client";
import { AmcSettingTab, DEFAULT_SETTINGS, type AmcSettings } from "./settings";
import { AmcView, VIEW_TYPE_AMC } from "./view";

export default class AgentMissionControlPlugin extends Plugin {
  settings: AmcSettings = { ...DEFAULT_SETTINGS };
  statusBarEl: HTMLElement | null = null;
  private pollTimerId: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_AMC, (leaf) => new AmcView(leaf, this));

    this.addRibbonIcon("activity", "Agent Mission Control", () => {
      void this.activateView();
    });

    this.statusBarEl = this.addStatusBarItem();
    this.statusBarEl.addClass("amc-status-bar");
    this.statusBarEl.setText("AMC · --");
    this.statusBarEl.addEventListener("click", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "open-mission-control",
      name: "Open Agent Mission Control",
      callback: () => {
        void this.activateView();
      },
    });

    this.addCommand({
      id: "refresh-mission-control",
      name: "Refresh Agent Mission Control",
      callback: () => {
        void this.refreshOpenViews();
        void this.pollSummary();
      },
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
      },
    });

    this.addSettingTab(new AmcSettingTab(this.app, this));

    void this.pollSummary();
    this.restartPolling();
  }

  onunload(): void {
    this.clearPollTimer();
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<AmcSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(loaded ?? {}) };
    try {
      this.settings.baseUrl = normalizeBaseUrl(this.settings.baseUrl);
    } catch {
      this.settings.baseUrl = DEFAULT_SETTINGS.baseUrl;
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async updateBaseUrl(nextUrl: string): Promise<void> {
    this.settings.baseUrl = normalizeBaseUrl(nextUrl);
    await this.saveSettings();
    await this.pollSummary();
    await this.refreshOpenViews();
  }

  updateStatusBarFromSummary(summary: AmcSummary | null, baseUrl: string): void {
    if (!this.statusBarEl) return;
    if (summary) {
      this.statusBarEl.setText(`AMC · ${summary.pending_reviews} 待审`);
      this.statusBarEl.setAttr(
        "aria-label",
        `${summary.studio} (${summary.demo ? "Demo" : "Local"}) · ${baseUrl}`
      );
    } else {
      this.statusBarEl.setText("AMC · 离线");
      this.statusBarEl.setAttr("aria-label", `Agent Mission Control offline (${baseUrl})`);
    }
  }

  private clearPollTimer(): void {
    if (this.pollTimerId !== null) {
      window.clearInterval(this.pollTimerId);
      this.pollTimerId = null;
    }
  }

  restartPolling(): void {
    this.clearPollTimer();
    const sec = Math.min(300, Math.max(5, Math.round(this.settings.pollIntervalSec || 15)));
    this.pollTimerId = this.registerInterval(
      window.setInterval(() => {
        void this.pollSummary();
      }, sec * 1000)
    );
  }

  async pollSummary(): Promise<void> {
    try {
      const normalized = normalizeBaseUrl(this.settings.baseUrl);
      const summary = await fetchSummary(normalized);
      this.updateStatusBarFromSummary(summary, normalized);
    } catch {
      this.updateStatusBarFromSummary(null, this.settings.baseUrl);
    }
  }

  async refreshOpenViews(): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_AMC);
    for (const leaf of leaves) {
      if (leaf.view instanceof AmcView) {
        await leaf.view.refresh();
      }
    }
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;
    if (!workspace.layoutReady) {
      await new Promise<void>((resolve) => workspace.onLayoutReady(() => resolve()));
    }
    let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_TYPE_AMC)[0] ?? null;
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
}
