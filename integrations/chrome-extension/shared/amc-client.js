export const DEFAULT_BASE_URL = "http://127.0.0.1:18879";
export const LOCAL_DEFAULT_URL = "http://127.0.0.1:8790";
export const STORAGE_KEY_URL = "amcBaseUrl";
export const START_COMMAND = "python3 server.py --demo --port 18879";

export function normalizeBaseUrl(raw) {
  const text = String(raw ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  if (!text) {
    throw new Error("Server URL cannot be empty.");
  }
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new Error("Invalid URL. Expected http://127.0.0.1:<port> or http://localhost:<port>.");
  }
  if (parsed.protocol !== "http:") {
    throw new Error("Only http:// loopback URLs are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Credentials in URL are not allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("Only loopback hosts (127.0.0.1 or localhost) are allowed.");
  }
  if ((parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash) {
    throw new Error("Server URL must not include a path, query, or hash.");
  }
  const port = parsed.port ? Number(parsed.port) : 80;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid port number.");
  }
  return `http://127.0.0.1:${port}`;
}

export async function getStoredBaseUrl() {
  try {
    const data = await chrome.storage.local.get(STORAGE_KEY_URL);
    const saved = data?.[STORAGE_KEY_URL];
    if (typeof saved === "string" && saved.trim()) {
      return normalizeBaseUrl(saved);
    }
  } catch {
    // Fallback to default URL.
  }
  return DEFAULT_BASE_URL;
}

export async function setStoredBaseUrl(raw) {
  const normalized = normalizeBaseUrl(raw);
  await chrome.storage.local.set({ [STORAGE_KEY_URL]: normalized });
  return normalized;
}

export function summaryFromState(state) {
  const reviews = Array.isArray(state?.reviews) ? state.reviews : [];
  return {
    studio: state?.studio ?? "Agent Mission Control",
    demo: Boolean(state?.demo),
    core_count: Array.isArray(state?.core) ? state.core.length : 0,
    lane_count: Array.isArray(state?.lanes) ? state.lanes.length : 0,
    pending_reviews: reviews.length,
    review_titles: reviews.map((r) => r.title),
    image_count: Array.isArray(state?.images) ? state.images.length : 0,
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchState(rawUrl, timeoutMs = 3000) {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await fetchWithTimeout(`${baseUrl}/state`, { method: "GET" }, timeoutMs);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading /state`);
  }
  return await res.json();
}

export async function fetchSummary(rawUrl, timeoutMs = 3000) {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await fetchWithTimeout(`${baseUrl}/api/summary`, { method: "GET" }, timeoutMs);
  if (res.status === 404) {
    const state = await fetchState(baseUrl, timeoutMs);
    return summaryFromState(state);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading /api/summary`);
  }
  return await res.json();
}

export async function decideReview(rawUrl, action, id, timeoutMs = 3000) {
  if (action !== "accept" && action !== "archive") {
    throw new Error(`Unsupported action: ${action}`);
  }
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await fetchWithTimeout(
    `${baseUrl}/${action}`,
    {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: id,
    },
    timeoutMs
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} executing /${action}`);
  }
}

export async function notifyBadgeRefresh() {
  try {
    return await chrome.runtime.sendMessage({ type: "amc:refresh-badge" });
  } catch {
    return null;
  }
}
