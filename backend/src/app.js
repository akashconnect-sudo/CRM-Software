import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import prisma from './config/db.js';
import { env, corsOriginCheck } from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { rateLimitByIp, requestTimeout } from './middleware/resilience.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { withDbRetry } from './utils/dbRetry.js';

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
app.use(securityHeaders);
app.use(requestTimeout);

app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request body. Use JSON object format.',
      code: 'INVALID_JSON',
    });
  }
  return next(err);
});

/** Backend only — open the frontend URL in the browser for the CRM UI */
app.get('/', (_req, res) => {
  res.json({
    success: true,
    service: 'pexbit-crm-api',
    message: 'This is the API server. Open the frontend URL for the dashboard.',
    frontend: env.frontendUrl,
    endpoints: { health: '/api/health', login: '/api/auth/login' },
  });
});

app.get('/api', (_req, res) => {
  res.json({
    success: true,
    message: 'API is running. Prefix routes with /api — e.g. /api/health',
    health: '/api/health',
  });
});

app.get('/api/health', async (_req, res) => {
  const raw = process.env.DATABASE_URL || '';
  let dbHost = '';
  try {
    dbHost = new URL(raw.replace(/^postgres:/, 'postgresql:')).hostname;
  } catch {
    dbHost = '';
  }

  let version = '1.0.0';
  try {
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    version = require('../../package.json').version || version;
  } catch {
    /* keep default */
  }

  const payload = {
    ok: false,
    status: 'unhealthy',
    service: 'pexbit-crm-api',
    version,
    database: 'unknown',
    redis: 'disabled',
    // Hostname only — never full connection string or secrets
    dbHost: dbHost || null,
  };

  if (!raw || /^(HOST)?$/i.test(dbHost) || dbHost.toUpperCase() === 'HOST') {
    payload.database = 'missing';
    return res.status(503).json({
      ...payload,
      hint: 'Set DATABASE_URL (or POSTGRES_PRISMA_URL) in Vercel env to your Supabase pooler URL, then Redeploy.',
    });
  }

  try {
    await withDbRetry(() => prisma.$queryRaw`SELECT 1`);
    payload.database = 'connected';
  } catch (_err) {
    payload.database = 'error';
    return res.status(503).json({
      ...payload,
      message:
        'Something went wrong. Please try again later or contact Pexbit (infopexbit@gmail.com).',
    });
  }

  try {
    const { getRedis } = await import('./config/redis.js');
    const redis = getRedis();
    if (!redis) {
      payload.redis = 'disabled';
    } else {
      const pong = await Promise.race([
        redis.ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
      ]);
      payload.redis = pong === 'PONG' ? 'connected' : 'error';
    }
  } catch {
    payload.redis = env.redisUrl ? 'error' : 'disabled';
  }

  payload.ok = true;
  payload.status = 'healthy';
  return res.json(payload);
});

app.use('/api', rateLimitByIp, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
