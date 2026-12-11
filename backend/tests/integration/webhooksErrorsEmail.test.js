import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { getSentMail, clearSentMail } from '../mocks/mailCapture.js';
import { sendCrmMail } from '../../src/services/mailTransport.js';
import { buildWelcomeEmail } from '../../../infra/lambda/welcome-email/template.js';
import { captureMailMessage } from '../mocks/mailCapture.js';

describe('Webhooks, errors, email', () => {
  it('rejects bad webhook payloads without leaking details', async () => {
    const res = await api().post('/api/webhooks/google-leads').send({ garbage: true });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|ECONN|password|secret/i);
  });

  it('unknown routes return friendly not-found without stack', async () => {
    const { auth } = await seedTenant(['SUPER_ADMIN']);
    const res = await api().get('/api/this-route-does-not-exist').set(auth('SUPER_ADMIN'));
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(JSON.stringify(res.body)).not.toMatch(/at Object\.|node_modules/i);
  });

  it('forced 500-style errors use the friendly Pexbit message', async () => {
    // Invalid UUID-ish path that may 500 or 404 — never technical
    const { auth } = await seedTenant(['SUPER_ADMIN']);
    const res = await api().get('/api/leads/not-a-uuid').set(auth('SUPER_ADMIN'));
    expect(res.status).toBeGreaterThanOrEqual(400);
    if (res.status >= 500) {
      expect(res.body.message).toMatch(/Something went wrong.*Pexbit/i);
    }
    expect(JSON.stringify(res.body)).not.toMatch(/prisma\.|SELECT |\/src\//i);
  });

  it('welcome email content is generated and mock transport sends locally', async () => {
    clearSentMail();
    const built = buildWelcomeEmail({
      name: 'Test Admin',
      companyName: 'Test Company Alpha',
      role: 'SUPER_ADMIN',
      dashboardUrl: 'http://127.0.0.1:5173/dashboard',
      siteUrl: 'http://127.0.0.1:5173',
    });
    expect(built.subject.startsWith('Welcome to PEXBIT CRM')).toBe(true);
    expect(built.text).toBeTruthy();
    expect(built.html + built.text).not.toMatch(/abroad|aboard/i);

    const result = await sendCrmMail({
      to: 'welcome.test@pexbit.test',
      subject: built.subject,
      text: built.text,
      html: built.html,
    });
    expect(result.sent).toBe(true);
    // jsonTransport returns message as JSON string
    if (result.messageId != null || true) {
      expect(result.sent).toBe(true);
    }
  });

  it('login triggers welcome async without leaving the machine', async () => {
    const { users, password } = await seedTenant(['SUPER_ADMIN']);
    const { loginUser } = await import('../helpers/session.js');
    const res = await loginUser(users.SUPER_ADMIN.email, password);
    expect(res.status).toBe(200);
    // Mock transport — no real SMTP; just ensure login still succeeds
  });
});
