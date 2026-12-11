import { env } from '../config/env.js';
import { brand } from '../config/brand.js';
import { invokeMailLambda } from './lambdaMail.js';
import { sendCrmMail } from './mailTransport.js';
import prisma from '../config/db.js';

function appBaseUrl() {
  return (env.frontendUrl || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
}

function roleLabel(role) {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'MANAGER') return 'Manager';
  return 'Sales Employee';
}

/**
 * Send login credentials to a newly created teammate (Pexbit → their email).
 * Marks welcomeEmailSentAt so the generic welcome is not double-sent later.
 */
export async function sendEmployeeCredentialsEmail({ user, plainPassword, companyName }) {
  if (!user?.email || !plainPassword) {
    return { sent: false, error: 'missing_email_or_password' };
  }

  const siteUrl = appBaseUrl();
  const loginUrl = `${siteUrl}/login`;
  const workspace = companyName || user.company?.name || 'your workspace';
  const subject = `Your PEXBIT CRM login — ${workspace}`;
  const text = [
    `Hi ${user.name || 'there'},`,
    '',
    `Your PEXBIT CRM account for "${workspace}" is ready.`,
    `Role: ${roleLabel(user.role)}`,
    '',
    `Login URL: ${loginUrl}`,
    `Email: ${user.email}`,
    `Password: ${plainPassword}`,
    '',
    'Please sign in and change your password after first login.',
    '',
    '— PEXBIT CRM',
  ].join('\n');

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#0f172a;border-radius:16px;color:#f8fafc">
      <p style="margin:0;font-size:11px;letter-spacing:0.25em;text-transform:uppercase;color:${brand.primary}">PEXBIT CRM</p>
      <h1 style="margin:16px 0;font-size:24px;color:#f8fafc">Your login is ready</h1>
      <p style="color:#cbd5e1;line-height:1.6">Hi <strong>${user.name || 'there'}</strong> — your seat on <strong style="color:#fde68a">${workspace}</strong> is active as ${roleLabel(user.role)}.</p>
      <table style="width:100%;margin:20px 0;border-collapse:collapse;background:#1e293b;border-radius:12px">
        <tr><td style="padding:12px 16px;color:#94a3b8;font-size:12px">Login</td><td style="padding:12px 16px"><a href="${loginUrl}" style="color:${brand.primary}">${loginUrl}</a></td></tr>
        <tr><td style="padding:12px 16px;color:#94a3b8;font-size:12px">Email</td><td style="padding:12px 16px;color:#f8fafc">${user.email}</td></tr>
        <tr><td style="padding:12px 16px;color:#94a3b8;font-size:12px">Password</td><td style="padding:12px 16px;color:#fde68a;font-family:ui-monospace,monospace">${plainPassword}</td></tr>
      </table>
      <p style="color:#94a3b8;font-size:13px;line-height:1.5">Change your password after the first sign-in.</p>
      <p style="margin:24px 0 0"><a href="${loginUrl}" style="display:inline-block;padding:12px 24px;background:${brand.primary};color:#ffffff;font-weight:700;text-decoration:none;border-radius:8px">Open PEXBIT CRM</a></p>
    </div>
  `;

  let delivery = { sent: false };

  if (env.welcomeEmailLambdaName) {
    delivery = await invokeMailLambda({
      type: 'WELCOME',
      to: user.email,
      email: user.email,
      name: user.name,
      companyName: workspace,
      role: user.role,
      dashboardUrl: loginUrl,
      siteUrl,
      userId: user.id,
      companyId: user.companyId,
      password: plainPassword,
      credentials: true,
      subject,
      text,
      html,
    });
    if (!delivery.sent && !delivery.skip) {
      console.warn('[Employee invite] Lambda unavailable, trying SMTP:', delivery.error);
    }
  }

  if (!delivery.sent) {
    try {
      await sendCrmMail({ to: user.email, subject, text, html });
      delivery = { sent: true, via: 'smtp' };
    } catch (err) {
      delivery = { sent: false, error: err.message || 'SMTP_FAILED', via: 'smtp' };
      console.error('[Employee invite] SMTP failed:', delivery.error);
    }
  }

  if (delivery.sent && user.id) {
    await prisma.user
      .update({
        where: { id: user.id },
        data: { welcomeEmailSentAt: new Date() },
      })
      .catch(() => {});
    console.log('[Employee invite] credentials mailed', {
      to: user.email,
      via: delivery.via || delivery.provider || 'mail',
    });
  }

  return delivery;
}

export function sendEmployeeCredentialsEmailAsync(payload) {
  setImmediate(() => {
    sendEmployeeCredentialsEmail(payload)
      .then((delivery) => {
        if (!delivery?.sent) {
          console.error('[Employee invite] not delivered:', delivery?.error || 'unknown');
        }
      })
      .catch((err) => {
        console.error('[Employee invite]', err.message);
      });
  });
}
