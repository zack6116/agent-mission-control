import {
  DEFAULT_BASE_URL,
  LOCAL_DEFAULT_URL,
  START_COMMAND,
  decideReview,
  fetchState,
  getStoredBaseUrl,
  notifyBadgeRefresh,
  setStoredBaseUrl,
} from "./shared/amc-client.js";

const $ = (id) => document.getElementById(id);

let currentBaseUrl = DEFAULT_BASE_URL;

function setStatusUI({ online, studio, demo, lanes, pending, url }) {
  $("studio-name").textContent = studio || "Agent Mission Control";
  $("meta-url").textContent = url.replace("http://", "");
  const dot = $("status-dot");
  const pill = $("mode-pill");
  dot.className = `dot ${online ? "online" : "offline"}`;
  if (online) {
    pill.textContent = demo ? "DEMO" : "LOCAL";
    pill.className = `pill ${demo ? "demo" : "local"}`;
    $("meta-summary").textContent = `${lanes} 产线 · ${pending} 待审`;
  } else {
    pill.textContent = "OFFLINE";
    pill.className = "pill offline";
    $("meta-summary").textContent = "服务未连接";
  }
}

function renderOffline(errorMessage) {
  const root = $("content");
  root.replaceChildren();
  const box = document.createElement("div");
  box.className = "offline-card";

  const title = document.createElement("strong");
  title.textContent = "Mission Control 未连接";
  box.append(title);

  const desc = document.createElement("div");
  desc.textContent = `无法连接 ${currentBaseUrl}（${errorMessage}）。请在本地启动服务：`;
  box.append(desc);

  const code = document.createElement("code");
  code.className = "code-block";
  code.textContent = START_COMMAND;
  box.append(code);

  const row = document.createElement("div");
  row.className = "card-actions";
  const retry = document.createElement("button");
  retry.className = "btn primary";
  retry.textContent = "重新检测";
  retry.onclick = () => void load();
  row.append(retry);
  box.append(row);

  root.append(box);
}

function renderReviews(state) {
  const root = $("content");
  root.replaceChildren();

  if (!state.reviews || state.reviews.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "暂无待审稿件，收件箱已清空。";
    root.append(empty);
    return;
  }

  for (const review of state.reviews) {
    const card = document.createElement("article");
    card.className = "card";
    const lines = String(review.body || "").split("\n");

    if (state.demo && lines[0]) {
      const tag = document.createElement("div");
      tag.className = "card-tag";
      tag.textContent = lines[0];
      card.append(tag);
    }

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = review.title;
    card.append(title);

    const body = document.createElement("p");
    body.className = "card-body";
    body.textContent = state.demo && lines.length > 1 ? lines.slice(1).join("\n") : review.body;
    card.append(body);

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const acceptBtn = document.createElement("button");
    acceptBtn.className = "btn small accept";
    acceptBtn.textContent = "Accept";
    acceptBtn.dataset.action = "accept";
    acceptBtn.onclick = () => void handleDecision("accept", review.id);

    const archiveBtn = document.createElement("button");
    archiveBtn.className = "btn small";
    archiveBtn.textContent = "Archive";
    archiveBtn.dataset.action = "archive";
    archiveBtn.onclick = () => void handleDecision("archive", review.id);

    actions.append(acceptBtn, archiveBtn);
    card.append(actions);
    root.append(card);
  }
}

async function handleDecision(action, id) {
  $("url-error").textContent = "";
  try {
    await decideReview(currentBaseUrl, action, id);
    await notifyBadgeRefresh();
    await load();
  } catch (err) {
    $("url-error").textContent = `审批失败：${err instanceof Error ? err.message : String(err)}`;
  }
}

async function applyBaseUrl(raw) {
  $("url-error").textContent = "";
  try {
    currentBaseUrl = await setStoredBaseUrl(raw);
    $("url-input").value = currentBaseUrl;
    await notifyBadgeRefresh();
    await load();
  } catch (err) {
    $("url-error").textContent = err instanceof Error ? err.message : String(err);
  }
}

async function load() {
  currentBaseUrl = await getStoredBaseUrl();
  $("url-input").value = currentBaseUrl;
  try {
    const state = await fetchState(currentBaseUrl);
    setStatusUI({
      online: true,
      studio: state.studio,
      demo: state.demo,
      lanes: state.lanes.length,
      pending: state.reviews.length,
      url: currentBaseUrl,
    });
    renderReviews(state);
    await notifyBadgeRefresh();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setStatusUI({ online: false, url: currentBaseUrl });
    renderOffline(msg);
    await notifyBadgeRefresh();
  }
}

$("refresh-btn").addEventListener("click", () => void load());
$("preset-demo").addEventListener("click", () => void applyBaseUrl(DEFAULT_BASE_URL));
$("preset-local").addEventListener("click", () => void applyBaseUrl(LOCAL_DEFAULT_URL));

$("url-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void applyBaseUrl($("url-input").value);
});

$("open-tab-btn").addEventListener("click", () => {
  void chrome.tabs.create({ url: currentBaseUrl });
});

$("open-sidepanel-btn").addEventListener("click", async () => {
  try {
    const win = await chrome.windows.getCurrent();
    if (win?.id !== undefined && chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ windowId: win.id });
    }
  } catch (err) {
    $("url-error").textContent = err instanceof Error ? err.message : String(err);
  }
});

void load();
