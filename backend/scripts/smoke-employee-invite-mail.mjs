/**
 * Smoke: SMTP ready + employee credentials mail path (no new DB user required).
 * Usage: node scripts/smoke-employee-invite-mail.mjs
 */
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env') });

const { getMailTransporter, sendCrmMail, getSmtpFromAddress } = await import(
  '../src/services/mailTransport.js'
);
const { sendEmployeeCredentialsEmail } = await import(
  '../src/services/employeeInviteEmailService.js'
);
const { env } = await import('../src/config/env.js');

const results = [];

function ok(name, detail) {
  results.push({ name, ok: true, detail });
  console.log(`OK  ${name}${detail ? ` — ${detail}` : ''}`);
}
function fail(name, detail) {
  results.push({ name, ok: false, detail });
  console.error(`FAIL ${name} — ${detail}`);
}

async function main() {
  const mailAuthConfigured = Boolean(env.smtpUser && env.smtpPass);
  const mailAuthLen = env.smtpPass ? String(env.smtpPass).replace(/\s/g, '').length : 0;
  console.log('Mail config (no secrets):', {
    smtpHost: env.smtpHost,
    smtpPort: env.smtpPort,
    smtpUser: env.smtpUser ? 'set' : 'missing',
    mailAuth: mailAuthConfigured ? `set(${mailAuthLen} chars)` : 'missing',
    smtpFrom: getSmtpFromAddress() || 'missing',
    lambda: env.welcomeEmailLambdaName ? 'set' : 'missing',
    awsKey: process.env.AWS_ACCESS_KEY_ID ? 'set' : 'missing',
  });

  const transport = getMailTransporter();
  if (!transport) {
    fail('smtp_transport', 'SMTP_USER/SMTP_PASS missing — invite mail cannot send');
  } else {
    ok('smtp_transport', 'transporter created');
    try {
      await transport.verify();
      ok('smtp_verify', 'SMTP accepted login');
    } catch (err) {
      fail('smtp_verify', err.message);
    }
  }

  const to = String(env.smtpUser || '')
    .trim()
    .toLowerCase();
  if (!to) {
    fail('self_send', 'No SMTP_USER to send test to');
  } else {
    try {
      const delivery = await sendEmployeeCredentialsEmail({
        user: {
          id: null,
          email: to,
          name: 'Mail Smoke Test',
          role: 'SALES_EMPLOYEE',
          companyId: null,
        },
        plainPassword: 'SmokeTest@123',
        companyName: 'Pexbit smoke check',
      });
      if (delivery.sent) {
        ok('credentials_mail', `sent via ${delivery.via || delivery.provider || 'mail'} to ${to}`);
      } else {
        fail('credentials_mail', delivery.error || 'not sent');
      }
    } catch (err) {
      fail('credentials_mail', err.message);
    }
  }

  try {
    await import('../src/controllers/employeeController.js');
    await import('../src/controllers/calendarController.js');
    await import('../src/routes/calendarRoutes.js');
    ok('backend_modules', 'employee + calendar controllers/routes import clean');
  } catch (err) {
    fail('backend_modules', err.message);
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\nSummary:', failed.length ? `${failed.length} failed` : 'all passed');
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
