import { STORAGE_KEY_URL, fetchSummary, getStoredBaseUrl } from "./shared/amc-client.js";

const ALARM_NAME = "amc-badge-poll";

async function setBadge(text, color, title) {
  await chrome.action.setBadgeText({ text });
  if (color) {
    await chrome.action.setBadgeBackgroundColor({ color });
  }
  if (title) {
    await chrome.action.setTitle({ title });
  }
}

export async function refreshBadge() {
  const baseUrl = await getStoredBaseUrl();
  try {
    const summary = await fetchSummary(baseUrl, 3000);
    const count = Number(summary.pending_reviews || 0);
    const mode = summary.demo ? "Demo" : "Local";
    if (count > 0) {
      await setBadge(
        String(count),
        "#0f766e",
        `${summary.studio} (${mode}) · ${count} pending · ${baseUrl}`
      );
    } else {
      await setBadge("", "#0f766e", `${summary.studio} (${mode}) · All clear · ${baseUrl}`);
    }
    return { ok: true, badge: count > 0 ? String(count) : "", summary, baseUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await setBadge("OFF", "#b45309", `Agent Mission Control offline (${baseUrl})`);
    return { ok: false, badge: "OFF", error: msg, baseUrl };
  }
}

async function ensureAlarm() {
  await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 0.5 });
}

chrome.runtime.onInstalled.addListener(() => {
  void ensureAlarm();
  void refreshBadge();
});

chrome.runtime.onStartup.addListener(() => {
  void ensureAlarm();
  void refreshBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    void refreshBadge();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes[STORAGE_KEY_URL]) {
    void refreshBadge();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === "amc:refresh-badge") {
    void refreshBadge().then((result) => sendResponse(result));
    return true;
  }
  return false;
});

void ensureAlarm();
void refreshBadge();
