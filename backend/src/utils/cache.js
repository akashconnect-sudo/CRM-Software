import { getRedis } from '../config/redis.js';

/** TTLs in seconds */
export const TTL = {
  DASHBOARD: 60,
  PIPELINE: 60,
  FOLLOWUPS: 60,
  SETTINGS: 600,
  EMPLOYEES: 300,
  PERMISSIONS: 300,
};

/**
 * Cache key: pexbit:{orgId}:{resource}:{id}
 * orgId is always companyId (tenant).
 */
export function cacheKey(orgId, resource, id = 'all') {
  if (!orgId) throw new Error('cacheKey requires orgId');
  const safeId = String(id ?? 'all').replace(/:/g, '_');
  return `pexbit:${orgId}:${resource}:${safeId}`;
}

function usableRedis() {
  const redis = getRedis();
  if (!redis) return null;
  // Only use when ready — otherwise fall back to DB this request
  if (redis.status && redis.status !== 'ready') return null;
  return redis;
}

/**
 * Cache-aside: return cached JSON or run loader, then store.
 * On any Redis failure → loader() only (silent aside from warn logs).
 */
export async function cacheGetOrSet(key, ttlSeconds, loader) {
  const redis = usableRedis();
  if (redis) {
    try {
      const hit = await redis.get(key);
      if (hit != null) return JSON.parse(hit);
    } catch (err) {
      console.warn('[cache] get failed:', err.message);
    }
  }

  const value = await loader();

  const redisWrite = usableRedis();
  if (redisWrite && value !== undefined) {
    try {
      await redisWrite.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      console.warn('[cache] set failed:', err.message);
    }
  }

  return value;
}

/** Delete one key — never throws to callers. */
export async function cacheDel(key) {
  const redis = usableRedis();
  if (!redis) return;
  try {
    await redis.del(key);
  } catch (err) {
    console.warn('[cache] del failed:', err.message);
  }
}

/** Delete all keys for an org matching resource prefix (SCAN). */
export async function cacheInvalidateOrg(orgId, resources = null) {
  const redis = usableRedis();
  if (!redis || !orgId) return;

  const patterns = resources?.length
    ? resources.map((r) => `pexbit:${orgId}:${r}:*`)
    : [`pexbit:${orgId}:*`];

  try {
    for (const pattern of patterns) {
      let cursor = '0';
      do {
        const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = next;
        if (keys.length) await redis.del(...keys);
      } while (cursor !== '0');
    }
  } catch (err) {
    console.warn('[cache] invalidate failed:', err.message);
  }
}

export async function invalidateDashboardCaches(companyId) {
  await cacheInvalidateOrg(companyId, ['dashboard', 'pipeline', 'followups']);
}

export async function invalidateSettingsCache(companyId) {
  await cacheInvalidateOrg(companyId, ['settings', 'permissions']);
}

export async function invalidateEmployeeCaches(companyId) {
  await cacheInvalidateOrg(companyId, ['employees', 'permissions']);
}
