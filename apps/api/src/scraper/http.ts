/**
 * Polite HTTP client: disk cache, bounded concurrency, retries.
 *
 * Site notes (see docs/site-study.md):
 *  - 403 means "page does NOT exist", not "blocked" — never retry it.
 *  - 429/5xx are the only statuses worth retrying.
 *  - No crawl-delay published; we still throttle.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import axios, { type AxiosRequestConfig } from "axios";

export const USER_AGENT =
  "SupplyUSA-ResearchBot/1.0 (+first-party catalog build; contact: local)";

/** Where raw responses are cached so re-runs are free. */
/** `src/scraper/http.ts` → `apps/api/.cache/` */
const CACHE_ROOT = new URL("../../.cache", import.meta.url).pathname;

export class NotFoundError extends Error {
  constructor(url: string) {
    super(`Not found (403/404): ${url}`);
    this.name = "NotFoundError";
  }
}

/** Simple counting semaphore. */
class Semaphore {
  private active = 0;
  private readonly queue: (() => void)[] = [];
  constructor(private readonly limit: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.limit) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
}

const gate = new Semaphore(4);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Stable cache file name for a URL. */
function cachePathFor(url: string): string {
  const clean = url
    .replace(/^https?:\/\//, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
  return join(CACHE_ROOT, clean);
}

export interface FetchOptions {
  /** Serve from cache without hitting the network. Default true. */
  useCache?: boolean;
  /** Milliseconds between requests on this call. */
  delay?: number;
  timeoutMs?: number;
}

/** GET a URL, caching the body on disk. Throws NotFoundError on 403/404. */
export async function fetchText(
  url: string,
  opts: FetchOptions = {},
): Promise<{ body: string; fromCache: boolean; status: number }> {
  const { useCache = true, delay = 150, timeoutMs = 30_000 } = opts;
  const file = cachePathFor(url);

  if (useCache) {
    try {
      const cached = await readFile(file, "utf8");
      // Cache entries are raw bodies; a leading header line marks the status.
      const nl = cached.indexOf("\n");
      if (nl > 0) {
        const status = Number(cached.slice(0, nl));
        if (status === 403 || status === 404) {
          throw new NotFoundError(url);
        }
        if (status === 200) return { body: cached.slice(nl + 1), fromCache: true, status };
      }
    } catch (err) {
      if (err instanceof NotFoundError) throw err;
      // miss → fall through to network
    }
  }

  const config: AxiosRequestConfig = {
    timeout: timeoutMs,
    maxRedirects: 5,
    maxContentLength: 20 * 1024 * 1024,
    responseType: "text",
    validateStatus: (s) => (s >= 200 && s < 300) || s === 403 || s === 404,
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  };

  return gate.run(async () => {
    await sleep(delay);

    let lastError: unknown;
    // Retry only 429 and 5xx. 403/404 are terminal.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await sleep(500 * 2 ** (attempt - 1));
      try {
        const res = await axios.get<string>(url, config);
        const status = res.status;

        if (status === 403 || status === 404) {
          await persist(file, status, "");
          throw new NotFoundError(url);
        }
        if (status === 429 || status >= 500) {
          lastError = new Error(`HTTP ${status} for ${url}`);
          continue;
        }

        const body = typeof res.data === "string" ? res.data : String(res.data);
        await persist(file, status, body);
        return { body, fromCache: false, status };
      } catch (err) {
        if (err instanceof NotFoundError) throw err;
        lastError = err;
        if (axios.isAxiosError(err) && err.response) {
          const s = err.response.status;
          if (s === 403 || s === 404) throw new NotFoundError(url);
          if (s !== 429 && s < 500) break;
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(`Request failed: ${url}`);
  });
}

async function persist(file: string, status: number, body: string): Promise<void> {
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${status}\n${body}`, "utf8");
  } catch {
    // Caching is best-effort; never fail the fetch because of it.
  }
}

/** Fetch and JSON.parse. */
export async function fetchJson<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { body } = await fetchText(url, { delay: 0, ...opts });
  return JSON.parse(body) as T;
}
