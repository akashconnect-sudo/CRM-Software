function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function roleLabel(role) {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'MANAGER') return 'Manager';
  return 'Sales Team';
}

/** Five onboarding steps shown in welcome HTML + plain text. */
export const WELCOME_STEPS = [
  'Open your dashboard and complete Get started',
  'Create a team and add members',
  'Import or add your first customers',
  'Assign leads and log your first call',
  'Set a follow-up so nothing slips',
];

/**
 * Professional welcome email — subject, HTML, and plain-text.
 * Terms & Conditions link is always the last interactive element in the HTML body.
 */
export function buildWelcomeEmail({
  name,
  companyName,
  role,
  dashboardUrl,
  siteUrl,
  termsUrl,
} = {}) {
  const safeName = escapeHtml(name || 'there');
  const safeCompany = escapeHtml(companyName || 'your workspace');
  const safeRole = escapeHtml(roleLabel(role));
  const year = new Date().getFullYear();
  const dash = dashboardUrl || `${(siteUrl || '').replace(/\/$/, '')}/dashboard`;
  const home = (siteUrl || dash).replace(/\/dashboard\/?$/, '') || dash;
  const terms = termsUrl || `${home.replace(/\/$/, '')}/terms`;

  const subject = `Welcome to PEXBIT CRM — ${companyName || 'your workspace'} is ready`;

  const textSteps = WELCOME_STEPS.map((step, i) => `${i + 1}. ${step}`).join('\n');

  const text = [
    `Hi ${name || 'there'},`,
    '',
    `Welcome to PEXBIT CRM. Your workspace "${companyName || 'CRM'}" is ready.`,
    `Role: ${roleLabel(role)}`,
    '',
    'Open your dashboard:',
    dash,
    '',
    'Getting started:',
    textSteps,
    '',
    `Terms & Conditions: ${terms}`,
    '',
    '— PEXBIT CRM',
  ].join('\n');

  const stepsHtml = WELCOME_STEPS.map(
    (step, i) => `
                <tr>
                  <td style="padding:6px 0;font-size:15px;line-height:1.5;color:#334155;">
                    <strong style="color:#A100FF;">${i + 1}.</strong> ${escapeHtml(step)}
                  </td>
                </tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#0b1220;font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0b1220;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(145deg,#0f172a 0%,#1e293b 55%,#0f172a 100%);padding:36px 40px;">
              <p style="margin:0 0 12px;font-size:12px;letter-spacing:0.28em;text-transform:uppercase;color:#A100FF;font-weight:600;">PEXBIT CRM</p>
              <h1 style="margin:0 0 16px;font-size:34px;line-height:1.2;font-weight:700;color:#f8fafc;">Welcome to PEXBIT CRM</h1>
              <p style="margin:0;font-size:16px;line-height:1.65;color:#cbd5e1;">
                Hi <strong style="color:#ffffff;">${safeName}</strong> —
                <strong style="color:#fde68a;">${safeCompany}</strong> is ready.
                You are signed in as <strong style="color:#ffffff;">${safeRole}</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 8px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.7;color:#334155;">
                Your workspace is live. Use the steps below to get productive quickly.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${stepsHtml}
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 40px 28px;">
              <a href="${escapeHtml(dash)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;background:#A100FF;">
                Open your dashboard
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 40px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="margin:0 0 10px;font-size:12px;color:#94a3b8;">© ${year} PEXBIT CRM · ${safeCompany}</p>
              <p style="margin:0;font-size:12px;">
                <a href="${escapeHtml(terms)}" style="color:#64748b;text-decoration:underline;">Terms &amp; Conditions</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
