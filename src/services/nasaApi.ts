import fallbackData from '../data/fallback.json';
import type { Asteroid, NeoFeedResponse } from '../types/neo';

/** NASA NeoWs Feed endpoint URL. */
export const NASA_NEOWS_FEED_URL = 'https://api.nasa.gov/neo/rest/v1/feed';

/** Prefix for localStorage cache keys to avoid collisions. */
const CACHE_KEY_PREFIX = 'neo_tracker_feed_v1:';

/** Default cache time-to-live: 1 hour (in milliseconds) to prevent API rate-limit hits. */
export const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;

/** Origin of the returned asteroid dataset. */
export type NeoDataSource = 'api' | 'cache' | 'fallback';

/** Internal structure persisted inside localStorage. */
interface CachedNeoFeedEntry {
  cachedAt: number;
  data: NeoFeedResponse;
}

/** Optional configuration for `fetchNeoFeed`. */
export interface FetchNeoFeedOptions {
  /** Override the NASA API key (defaults to `VITE_NASA_API_KEY` or `'DEMO_KEY'`). */
  apiKey?: string;
  /** Skip reading from localStorage cache and force a fresh network request. */
  bypassCache?: boolean;
  /** Custom cache TTL in milliseconds (defaults to 1 hour). */
  cacheTtlMs?: number;
  /** Optional AbortSignal to cancel an in-flight request. */
  signal?: AbortSignal;
}

/** Standardized result returned by `fetchNeoFeed`. */
export interface NeoFeedResult {
  /** Raw NASA NeoWs feed structure. */
  data: NeoFeedResponse;
  /** Flattened asteroid list sorted chronologically by close-approach epoch. */
  asteroids: Asteroid[];
  /** True when the API call failed and bundled fallback data was returned instead. */
  isFallback: boolean;
  /** True when the dataset was served from localStorage cache. */
  fromCache: boolean;
  /** Indicates whether data came from live API, localStorage cache, or local fallback. */
  source: NeoDataSource;
  /** ISO-8601 timestamp indicating when the data was retrieved or cached. */
  fetchedAt: string;
  /** Human-readable error reason populated only when `isFallback` is true. */
  errorMessage?: string;
}

/**
 * Formats a Date object as `YYYY-MM-DD` (required by the NASA NeoWs Feed API).
 */
export function formatDateToIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Builds a deterministic localStorage key for a given date range.
 */
export function buildCacheKey(startDate: string, endDate: string): string {
  return `${CACHE_KEY_PREFIX}${startDate}_${endDate}`;
}

/**
 * Flattens the date-keyed `near_earth_objects` dictionary into a single array
 * sorted chronologically by each asteroid's primary close-approach timestamp.
 */
export function flattenNeoFeed(feed: NeoFeedResponse): Asteroid[] {
  const allAsteroids = Object.values(feed.near_earth_objects).flat();

  return allAsteroids.sort((a, b) => {
    const epochA = a.close_approach_data[0]?.epoch_date_close_approach ?? 0;
    const epochB = b.close_approach_data[0]?.epoch_date_close_approach ?? 0;
    return epochA - epochB;
  });
}

/**
 * Resolves the NASA API key from explicit options, Vite environment variables, or DEMO_KEY.
 */
function resolveApiKey(overrideKey?: string): string {
  const trimmedOverride = overrideKey?.trim();
  if (trimmedOverride) {
    return trimmedOverride;
  }

  const envKey = import.meta.env?.VITE_NASA_API_KEY?.trim();
  return envKey || 'DEMO_KEY';
}

/**
 * Safely retrieves a non-expired feed response from localStorage.
 * Returns null if storage is unavailable, entry is missing/corrupt, or TTL has elapsed.
 */
function readCachedFeed(
  cacheKey: string,
  cacheTtlMs: number
): CachedNeoFeedEntry | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    const raw = window.localStorage.getItem(cacheKey);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<CachedNeoFeedEntry>;
    if (
      typeof parsed.cachedAt !== 'number' ||
      !parsed.data ||
      typeof parsed.data.near_earth_objects !== 'object'
    ) {
      window.localStorage.removeItem(cacheKey);
      return null;
    }

    const isExpired = Date.now() - parsed.cachedAt > cacheTtlMs;
    if (isExpired) {
      window.localStorage.removeItem(cacheKey);
      return null;
    }

    return parsed as CachedNeoFeedEntry;
  } catch {
    return null;
  }
}

/**
 * Safely stores a feed response in localStorage.
 * Silently ignores QuotaExceededError or disabled storage environments.
 */
function writeCachedFeed(cacheKey: string, data: NeoFeedResponse): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const entry: CachedNeoFeedEntry = {
      cachedAt: Date.now(),
      data,
    };

    window.localStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

/**
 * Clears all NEO Tracker feed entries from localStorage.
 */
export function clearNeoFeedCache(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(CACHE_KEY_PREFIX)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Type guard verifying the minimum structure of a NASA NeoWs feed payload.
 */
function isValidNeoFeedResponse(payload: unknown): payload is NeoFeedResponse {
  if (!payload || typeof payload !== 'object') {
    return false;
  }

  const candidate = payload as Partial<NeoFeedResponse>;
  return (
    typeof candidate.element_count === 'number' &&
    Boolean(candidate.near_earth_objects) &&
    typeof candidate.near_earth_objects === 'object'
  );
}

/**
 * Fetches Near-Earth Objects from the NASA NeoWs Feed API for the requested date range.
 *
 * Behavior:
 * 1. Checks `localStorage` cache first (unless `bypassCache` is true) to conserve NASA API quota.
 * 2. Sends a GET request to `/neo/rest/v1/feed` with `VITE_NASA_API_KEY` or `'DEMO_KEY'`.
 * 3. Persists successful responses in `localStorage`.
 * 4. On any network, HTTP, rate-limit (429), or parsing failure, gracefully returns the
 *    bundled `fallback.json` dataset with `isFallback: true`.
 */
export async function fetchNeoFeed(
  startDate: string,
  endDate: string,
  options: FetchNeoFeedOptions = {}
): Promise<NeoFeedResult> {
  const {
    apiKey: overrideApiKey,
    bypassCache = false,
    cacheTtlMs = DEFAULT_CACHE_TTL_MS,
    signal,
  } = options;

  const cacheKey = buildCacheKey(startDate, endDate);

  // 1. Return cached response if available and fresh.
  if (!bypassCache) {
    const cached = readCachedFeed(cacheKey, cacheTtlMs);
    if (cached) {
      return {
        data: cached.data,
        asteroids: flattenNeoFeed(cached.data),
        isFallback: false,
        fromCache: true,
        source: 'cache',
        fetchedAt: new Date(cached.cachedAt).toISOString(),
      };
    }
  }

  // 2. Request live data from NASA NeoWs Feed API.
  const apiKey = resolveApiKey(overrideApiKey);
  const query = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    api_key: apiKey,
  });

  const requestUrl = `${NASA_NEOWS_FEED_URL}?${query.toString()}`;

  try {
    const response = await fetch(requestUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          'NASA API rate limit exceeded (HTTP 429). Switched to offline fallback dataset.'
        );
      }

      throw new Error(
        `NASA NeoWs API returned HTTP ${response.status} (${response.statusText || 'Request failed'}).`
      );
    }

    const payload: unknown = await response.json();

    if (!isValidNeoFeedResponse(payload)) {
      throw new Error('NASA NeoWs API returned an unexpected payload structure.');
    }

    writeCachedFeed(cacheKey, payload);

    return {
      data: payload,
      asteroids: flattenNeoFeed(payload),
      isFallback: false,
      fromCache: false,
      source: 'api',
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    const fallbackFeed: NeoFeedResponse = fallbackData;
    const errorMessage =
      error instanceof Error
        ? error.message
        : 'Unknown network error while contacting NASA NeoWs API.';

    return {
      data: fallbackFeed,
      asteroids: flattenNeoFeed(fallbackFeed),
      isFallback: true,
      fromCache: false,
      source: 'fallback',
      fetchedAt: new Date().toISOString(),
      errorMessage,
    };
  }
}
