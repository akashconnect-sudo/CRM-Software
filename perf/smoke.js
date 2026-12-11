import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Light smoke against the throwaway test API (port 5001).
 * Start API with NODE_ENV=test before running: npm run test:perf
 */
export const options = {
  vus: 5,
  duration: '20s',
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

const base = (__ENV.BASE_URL || 'http://127.0.0.1:5001/api/health').replace(/\/$/, '');

export default function () {
  const res = http.get(base);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'body ok': (r) => {
      try {
        const j = r.json();
        return j.ok === true || j.status === 'healthy' || j.success === true;
      } catch {
        return false;
      }
    },
  });
  sleep(0.3);
}
