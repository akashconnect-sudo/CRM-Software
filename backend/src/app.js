import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import prisma from './config/db.js';
import { env, corsOriginCheck } from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { rateLimitByIp, requestTimeout } from './middleware/resilience.js';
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
  if (!raw || /^(HOST)?$/i.test(dbHost) || dbHost.toUpperCase() === 'HOST') {
    return res.status(503).json({
      ok: false,
      service: 'pexbit-crm-api',
      database: 'missing',
      dbHost: dbHost || null,
      hint:
        'Set DATABASE_URL (or POSTGRES_PRISMA_URL) in Vercel env to your Supabase pooler URL, then Redeploy.',
    });
  }
  try {
    await withDbRetry(() => prisma.$queryRaw`SELECT 1`);
    res.json({ ok: true, service: 'pexbit-crm-api', database: 'connected', dbHost });
  } catch (err) {
    res.status(503).json({
      ok: false,
      service: 'pexbit-crm-api',
      database: 'error',
      dbHost,
      message: err.message,
    });
  }
});

app.use('/api', rateLimitByIp, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
