const TECH_PATTERNS = [
  /\b(ECONNREFUSED|ECONNABORTED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)\b/i,
  /\b(prisma|sequelize|mongodb|postgres|sqlstate|syntax error)\b/i,
  /\b(stack trace|at Object\.|TypeError|ReferenceError|UnhandledPromise)\b/i,
  /\b(localhost:\d+|127\.0\.0\.1|0\.0\.0\.0)\b/i,
  /\b(\/api\/|Bearer |x-webhook|Authorization:|companyId=)\b/i,
  /\b(JWT|jsonwebtoken|ioredis|node_modules)\b/i,
  /Unexpected token/i,
  /<html[\s>]/i,
  /\{"success":/i,
];

function looksTechnical(text) {
  const s = String(text || '');
  if (!s.trim()) return true;
  if (s.length > 220) return true;
  return TECH_PATTERNS.some((re) => re.test(s));
}

function sanitizeUserMessage(raw, fallback) {
  const text = String(raw || '').trim();
  if (!text) return fallback;
  if (looksTechnical(text)) return fallback;
  return text;
}

function parseResponseData(data) {
  if (!data) return null;
  if (typeof data === 'object') {
    if (typeof data.message === 'string') return data.message;
    if (Array.isArray(data.errors) && typeof data.errors[0] === 'string') return data.errors[0];
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      if (typeof parsed?.message === 'string') return parsed.message;
    } catch {
      if (data.length < 160 && !looksTechnical(data)) return data;
    }
  }
  return null;
}

/** Safe message for toasts / UI. Never surfaces stack traces, SQL, or API internals. */
export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;

  const msg = String(err.message || '');
  if (/JSON|Unexpected token/i.test(msg)) {
    return 'Something went wrong. Please refresh and try again.';
  }

  if (!err.response) {
    const code = err.code || '';
    if (code === 'ECONNABORTED') return 'That took too long. Please try again.';
    return 'Cannot reach the server right now. Please refresh and try again.';
  }

  const data = err.response.data;
  const status = err.response.status;

  if (status === 503) {
    return sanitizeUserMessage(
      parseResponseData(data),
      'Service is busy. Please try again in a moment.'
    );
  }
  if (status === 429) {
    return sanitizeUserMessage(parseResponseData(data), 'Too many attempts. Please wait a moment.');
  }
  if (status === 401) {
    return sanitizeUserMessage(parseResponseData(data), 'Please sign in again.');
  }
  if (status === 403) {
    return sanitizeUserMessage(
      parseResponseData(data),
      'You do not have permission for this action.'
    );
  }
  if (status === 404) {
    return sanitizeUserMessage(parseResponseData(data), 'We could not find that item.');
  }
  if (status >= 500) {
    return sanitizeUserMessage(
      parseResponseData(data),
      'Something went wrong on our side. Please try again.'
    );
  }

  const parsed = parseResponseData(data);
  return sanitizeUserMessage(parsed, fallback);
}
