// Simple in-memory TTL cache with basic LRU eviction
// Not suitable for multi-instance deployments; replace with Redis for production clustering

const DEFAULT_TTL_MS = parseInt(process.env.CACHE_TTL_MS || "30000", 10); // 30s default
const DEFAULT_MAX_ITEMS = parseInt(process.env.CACHE_MAX_ITEMS || "500", 10);

class TtlCache {
  constructor(maxItems = DEFAULT_MAX_ITEMS) {
    this.store = new Map();
    this.maxItems = maxItems;
  }

  _now() {
    return Date.now();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    const { value, expiresAt } = entry;
    if (expiresAt && expiresAt <= this._now()) {
      this.store.delete(key);
      return undefined;
    }
    // mark as recently used
    this.store.delete(key);
    this.store.set(key, entry);
    return value;
  }

  set(key, value, ttlMs = DEFAULT_TTL_MS) {
    const expiresAt = ttlMs > 0 ? this._now() + ttlMs : 0;
    if (this.store.size >= this.maxItems) {
      // delete least recently used (first entry)
      const firstKey = this.store.keys().next().value;
      if (firstKey !== undefined) this.store.delete(firstKey);
    }
    this.store.set(key, { value, expiresAt });
  }

  del(key) {
    this.store.delete(key);
  }

  async wrap(key, ttlMs, fetcher) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const value = await fetcher();
    this.set(key, value, ttlMs);
    return value;
  }
}

export const cache = new TtlCache();

export function cacheKeyFromRequest(req, suffix = "") {
  const url = req?.url || "";
  return `${url}${suffix ? `|${suffix}` : ""}`;
}

