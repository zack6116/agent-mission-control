import { requestUrl } from "obsidian";

export const DEMO_BASE_URL = "http://127.0.0.1:18879";
export const LOCAL_BASE_URL = "http://127.0.0.1:8790";
export const OBSIDIAN_ORIGIN = "app://obsidian.md";

export interface AmcNode {
  name: string;
  role: string;
  status: string;
}

export interface AmcLane {
  name: string;
  steps: AmcNode[];
}

export interface AmcReview {
  id: string;
  title: string;
  body: string;
}

export interface AmcState {
  studio: string;
  core: AmcNode[];
  lanes: AmcLane[];
  hub: string;
  support: string[];
  reviews: AmcReview[];
  images: string[];
  demo: boolean;
}

export interface AmcSummary {
  studio: string;
  demo: boolean;
  core_count: number;
  lane_count: number;
  pending_reviews: number;
  review_titles: string[];
  image_count: number;
}

export type AmcErrorKind = "invalid-url" | "timeout" | "offline" | "http";

export class AmcClientError extends Error {
  kind: AmcErrorKind;
  status?: number;

  constructor(kind: AmcErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AmcClientError";
    this.kind = kind;
    this.status = status;
  }
}

export function normalizeBaseUrl(raw?: string): string {
  const text = (raw ?? DEMO_BASE_URL).trim().replace(/\/+$/, "");
  if (!text) {
    throw new AmcClientError("invalid-url", "Server URL cannot be empty.");
  }
  let parsed: URL;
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
  if ((parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash) {
    throw new AmcClientError("invalid-url", "Server URL must not include a path, query, or hash.");
  }
  const port = parsed.port ? Number(parsed.port) : 80;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new AmcClientError("invalid-url", "Invalid port number.");
  }
  return `http://127.0.0.1:${port}`;
}

export function summaryFromState(state: AmcState): AmcSummary {
  return {
    studio: state.studio,
    demo: state.demo,
    core_count: state.core.length,
    lane_count: state.lanes.length,
    pending_reviews: state.reviews.length,
    review_titles: state.reviews.map((r) => r.title),
    image_count: state.images.length,
  };
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs = 3000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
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

export async function fetchState(rawUrl: string, timeoutMs = 3000): Promise<AmcState> {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    requestUrl({
      url: `${baseUrl}/state`,
      method: "GET",
      headers: { Origin: OBSIDIAN_ORIGIN },
      throw: false,
    }),
    timeoutMs
  );
  if (res.status < 200 || res.status >= 300) {
    throw new AmcClientError("http", `HTTP ${res.status} loading /state`, res.status);
  }
  return res.json as AmcState;
}

export async function fetchSummary(rawUrl: string, timeoutMs = 3000): Promise<AmcSummary> {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    requestUrl({
      url: `${baseUrl}/api/summary`,
      method: "GET",
      headers: { Origin: OBSIDIAN_ORIGIN },
      throw: false,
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
  return res.json as AmcSummary;
}

export async function decideReview(
  rawUrl: string,
  action: "accept" | "archive",
  id: string,
  timeoutMs = 3000
): Promise<void> {
  const baseUrl = normalizeBaseUrl(rawUrl);
  const res = await runWithTimeout(
    requestUrl({
      url: `${baseUrl}/${action}`,
      method: "POST",
      headers: {
        Origin: OBSIDIAN_ORIGIN,
        "Content-Type": "text/plain; charset=utf-8",
      },
      body: id,
      throw: false,
    }),
    timeoutMs
  );
  if (res.status < 200 || res.status >= 300) {
    throw new AmcClientError("http", `HTTP ${res.status} executing /${action}`, res.status);
  }
}
