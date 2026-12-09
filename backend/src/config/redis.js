import Redis from 'ioredis';
import { env } from './env.js';

let client = null;
let warnedMissing = false;
let warnedDown = false;

/**
 * Lazy Redis client from REDIS_URL only.
 * Returns null when unset — callers must fall back to DB.
 */
export function getRedis() {
  const url = env.redisUrl;
  if (!url) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.warn('[redis] REDIS_URL not set — cache disabled, using database');
    }
    return null;
  }

  if (client) return client;

  try {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 3000,
      retryStrategy(times) {
        if (times > 4) return null;
        return Math.min(times * 200, 1000);
      },
    });

    client.on('error', (err) => {
      if (!warnedDown) {
        warnedDown = true;
        console.warn('[redis] connection error — falling back to database:', err.message);
      }
    });

    client.on('ready', () => {
      warnedDown = false;
    });

    return client;
  } catch (err) {
    console.warn('[redis] init failed — cache disabled:', err.message);
    client = null;
    return null;
  }
}
