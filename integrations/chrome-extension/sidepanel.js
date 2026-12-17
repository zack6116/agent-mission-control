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
let currentMode = "native"; // "native" | "iframe"
let currentTab = "reviews"; // "reviews" | "probes" | "gallery"
let currentState = null;
let lastError = null;

function statusClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "online" || s === "on time") return "online";
  if (s === "simulated") return "simulated";
  if (s === "offline" || s === "overdue" || s === "invalid") return "offline";
  return "";
}

function updateHeader() {
  const dot = $("status-dot");
  const modePill = $("mode-pill");
  const pendingPill = $("pending-pill");
  const toggleBtn = $("mode-toggle-btn");
  const tabsEl = $("native-tabs");

  toggleBtn.textContent = currentMode === "native" ? "Live Stage" : "原生视图";
  tabsEl.classList.toggle("hidden", currentMode === "iframe" || !currentState);

  if (currentState) {
    $("studio-name").textContent = currentState.studio;
    dot.className = "dot online";
    modePill.textContent = currentState.demo ? "DEMO" : "LOCAL";
    modePill.className = `pill ${currentState.demo ? "demo" : "local"}`;
    pendingPill.textContent = `${currentState.reviews.length} 待审`;
  } else {
    $("studio-name").textContent = "Agent Mission Control";
    dot.className = "dot offline";
    modePill.textContent = "OFFLINE";
    modePill.className = "pill offline";
    pendingPill.textContent = "OFF";
  }
}

function renderOffline(workspace) {
  workspace.className = "";
  const box = document.createElement("div");
  box.className = "offline-box";

  const title = document.createElement("strong");
  title.textContent = "Mission Control 未连接";
  box.append(title);

  const msg = document.createElement("div");
  msg.textContent = `无法连接到 ${currentBaseUrl}${lastError ? `（${lastError}）` : ""}。请先在本地终端启动服务：`;
  box.append(msg);

  const code = document.createElement("code");
  code.className = "code-block";
  code.textContent = START_COMMAND;
  box.append(code);

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const copyBtn = document.createElement("button");
  copyBtn.className = "btn primary";
  copyBtn.textContent = "复制启动命令";
  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(START_COMMAND);
      copyBtn.textContent = "已复制";
      setTimeout(() => {
        copyBtn.textContent = "复制启动命令";
      }, 1500);
    } catch {
      $("error-line").textContent = START_COMMAND;
    }
  };

  const retryBtn = document.createElement("button");
  retryBtn.className = "btn";
  retryBtn.textContent = "重新检测";
  retryBtn.onclick = () => void load();

  actions.append(copyBtn, retryBtn);
  box.append(actions);
  workspace.append(box);
}

function renderReviewsTab(workspace, state) {
  if (!state.reviews || state.reviews.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "暂无待审稿件，收件箱已清空。";
    workspace.append(empty);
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
    workspace.append(card);
  }
}

function renderProbesTab(workspace, state) {
  const coreCard = document.createElement("section");
  coreCard.className = "card";
  const coreTitle = document.createElement("div");
  coreTitle.className = "card-title";
  coreTitle.textContent = `核心中枢 (${state.core.length})`;
  coreCard.append(coreTitle);

  for (const node of state.core) {
    const row = document.createElement("div");
    row.className = "probe-row";
    const left = document.createElement("span");
    left.textContent = node.role ? `${node.name} · ${node.role}` : node.name;
    const right = document.createElement("span");
    right.className = `status-badge ${statusClass(node.status)}`;
    right.textContent = node.status;
    row.append(left, right);
    coreCard.append(row);
  }
  workspace.append(coreCard);

  for (const lane of state.lanes) {
    const card = document.createElement("section");
    card.className = "card";
    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = lane.name;
    card.append(title);

    for (const step of lane.steps) {
      const row = document.createElement("div");
      row.className = "probe-row";
      const left = document.createElement("span");
      left.textContent = step.role ? `${step.name} · ${step.role}` : step.name;
      const right = document.createElement("span");
      right.className = `status-badge ${statusClass(step.status)}`;
      right.textContent = step.status;
      row.append(left, right);
      card.append(row);
    }
    workspace.append(card);
  }

  const supportCard = document.createElement("section");
  supportCard.className = "card";
  const supportTitle = document.createElement("div");
  supportTitle.className = "card-title";
  supportTitle.textContent = "外围协同";
  supportCard.append(supportTitle);

  const chips = document.createElement("div");
  chips.className = "chip-row";
  for (const item of state.support) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = item;
    chips.append(chip);
  }
  supportCard.append(chips);
  workspace.append(supportCard);
}

function renderGalleryTab(workspace, state) {
  const card = document.createElement("section");
  card.className = "card";
  const title = document.createElement("div");
  title.className = "card-title";
  title.textContent = `${state.hub} (${state.images.length} assets)`;
  card.append(title);

  if (!state.images || state.images.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "暂无画廊资产";
    card.append(empty);
  } else {
    for (const img of state.images) {
      const row = document.createElement("div");
      row.className = "probe-row";
      const left = document.createElement("span");
      left.textContent = img;
      const right = document.createElement("span");
      right.className = "status-badge";
      right.textContent = state.demo ? "Demo Art" : "Image";
      row.append(left, right);
      card.append(row);
    }
  }
  workspace.append(card);
}

function render() {
  updateHeader();
  const workspace = $("workspace");
  workspace.replaceChildren();

  if (!currentState) {
    renderOffline(workspace);
    return;
  }

  if (currentMode === "iframe") {
    workspace.className = "iframe-mode";
    const iframe = document.createElement("iframe");
    iframe.className = "stage-iframe";
    iframe.src = currentBaseUrl;
    iframe.title = "Agent Mission Control Live Stage";
    workspace.append(iframe);
    return;
  }

  workspace.className = "";
  if (currentTab === "reviews") {
    renderReviewsTab(workspace, currentState);
  } else if (currentTab === "probes") {
    renderProbesTab(workspace, currentState);
  } else {
    renderGalleryTab(workspace, currentState);
  }
}

async function handleDecision(action, id) {
  $("error-line").textContent = "";
  try {
    await decideReview(currentBaseUrl, action, id);
    await notifyBadgeRefresh();
    await load();
  } catch (err) {
    $("error-line").textContent = `审批失败：${err instanceof Error ? err.message : String(err)}`;
  }
}

async function applyBaseUrl(raw) {
  $("error-line").textContent = "";
  try {
    currentBaseUrl = await setStoredBaseUrl(raw);
    $("url-input").value = currentBaseUrl;
    await notifyBadgeRefresh();
    await load();
  } catch (err) {
    $("error-line").textContent = err instanceof Error ? err.message : String(err);
  }
}

async function load() {
  currentBaseUrl = await getStoredBaseUrl();
  $("url-input").value = currentBaseUrl;
  try {
    currentState = await fetchState(currentBaseUrl);
    lastError = null;
  } catch (err) {
    currentState = null;
    lastError = err instanceof Error ? err.message : String(err);
  }
  render();
  await notifyBadgeRefresh();
}

$("mode-toggle-btn").addEventListener("click", () => {
  currentMode = currentMode === "native" ? "iframe" : "native";
  render();
});

$("refresh-btn").addEventListener("click", () => void load());
$("open-tab-btn").addEventListener("click", () => void chrome.tabs.create({ url: currentBaseUrl }));
$("preset-demo").addEventListener("click", () => void applyBaseUrl(DEFAULT_BASE_URL));
$("preset-local").addEventListener("click", () => void applyBaseUrl(LOCAL_DEFAULT_URL));

$("url-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void applyBaseUrl($("url-input").value);
});

for (const btn of document.querySelectorAll(".tab")) {
  btn.addEventListener("click", () => {
    currentTab = btn.dataset.tab || "reviews";
    for (const item of document.querySelectorAll(".tab")) {
      item.classList.toggle("active", item === btn);
    }
    render();
  });
}

void load();
