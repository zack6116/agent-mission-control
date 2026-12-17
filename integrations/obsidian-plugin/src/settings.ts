import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { DEMO_BASE_URL, LOCAL_BASE_URL, normalizeBaseUrl } from "./client";
import type AgentMissionControlPlugin from "./main";

export type ViewMode = "native" | "iframe";

export interface AmcSettings {
  baseUrl: string;
  pollIntervalSec: number;
  defaultMode: ViewMode;
}

export const DEFAULT_SETTINGS: AmcSettings = {
  baseUrl: DEMO_BASE_URL,
  pollIntervalSec: 15,
  defaultMode: "native",
};

export class AmcSettingTab extends PluginSettingTab {
  plugin: AgentMissionControlPlugin;

  constructor(app: App, plugin: AgentMissionControlPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Agent Mission Control" });

    let draftUrl = this.plugin.settings.baseUrl;

    new Setting(containerEl)
      .setName("Local Server URL")
      .setDesc("Loopback address only (http://127.0.0.1:<port> or http://localhost:<port>). localhost is normalized to 127.0.0.1.")
      .addText((text) =>
        text
          .setPlaceholder(DEMO_BASE_URL)
          .setValue(this.plugin.settings.baseUrl)
          .onChange((value) => {
            draftUrl = value;
          })
      )
      .addButton((btn) =>
        btn
          .setButtonText("Save")
          .setCta()
          .onClick(async () => {
            try {
              const normalized = normalizeBaseUrl(draftUrl);
              await this.plugin.updateBaseUrl(normalized);
              new Notice(`Mission Control URL set to ${normalized}`);
              this.display();
            } catch (err) {
              new Notice(err instanceof Error ? err.message : String(err));
            }
          })
      );

    new Setting(containerEl)
      .setName("Quick Presets")
      .setDesc("Switch between the Demo port (18879) and Local Default port (8790).")
      .addButton((btn) =>
        btn.setButtonText("18879 (Demo)").onClick(async () => {
          await this.plugin.updateBaseUrl(DEMO_BASE_URL);
          new Notice(`Switched to ${DEMO_BASE_URL}`);
          this.display();
        })
      )
      .addButton((btn) =>
        btn.setButtonText("8790 (Local Default)").onClick(async () => {
          await this.plugin.updateBaseUrl(LOCAL_BASE_URL);
          new Notice(`Switched to ${LOCAL_BASE_URL}`);
          this.display();
        })
      );

    new Setting(containerEl)
      .setName("Default View Mode")
      .setDesc("Choose between compact native cards or the full Live Stage iframe.")
      .addDropdown((drop) =>
        drop
          .addOption("native", "Native Cards (Default)")
          .addOption("iframe", "Live Stage (iframe)")
          .setValue(this.plugin.settings.defaultMode)
          .onChange(async (value) => {
            this.plugin.settings.defaultMode = value === "iframe" ? "iframe" : "native";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Status Bar Poll Interval (seconds)")
      .setDesc("Refresh frequency for status bar pending review counts (5–300 seconds).")
      .addText((text) =>
        text
          .setPlaceholder("15")
          .setValue(String(this.plugin.settings.pollIntervalSec))
          .onChange(async (value) => {
            const parsed = Number.parseInt(value, 10);
            if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 300) {
              this.plugin.settings.pollIntervalSec = parsed;
              await this.plugin.saveSettings();
              this.plugin.restartPolling();
            }
          })
      );
  }
}
