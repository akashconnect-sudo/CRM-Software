import { describe, it, expect } from 'vitest';
import { buildWelcomeEmail, WELCOME_STEPS } from '../../../infra/lambda/welcome-email/template.js';

describe('welcome email template', () => {
  const mail = buildWelcomeEmail({
    name: 'Test Admin',
    companyName: 'Test Company Alpha',
    role: 'SUPER_ADMIN',
    dashboardUrl: 'https://crm.pexbit.in/dashboard',
    siteUrl: 'https://crm.pexbit.in',
    termsUrl: 'https://crm.pexbit.in/terms',
  });

  it('subject starts with Welcome to PEXBIT CRM', () => {
    expect(mail.subject.startsWith('Welcome to PEXBIT CRM')).toBe(true);
  });

  it('HTML heading says Welcome to PEXBIT CRM', () => {
    expect(mail.html).toMatch(/<h1[^>]*>\s*Welcome to PEXBIT CRM\s*<\/h1>/i);
  });

  it('includes five numbered steps', () => {
    expect(WELCOME_STEPS).toHaveLength(5);
    for (let i = 0; i < 5; i += 1) {
      expect(mail.html).toContain(`${i + 1}.`);
      expect(mail.text).toContain(`${i + 1}. ${WELCOME_STEPS[i]}`);
    }
  });

  it('Terms & Conditions link is the last anchor in the HTML', () => {
    const anchors = [...mail.html.matchAll(/<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
    expect(anchors.length).toBeGreaterThan(0);
    const last = anchors[anchors.length - 1];
    expect(last[1]).toContain('/terms');
    expect(last[2].replace(/&amp;/g, '&')).toMatch(/Terms\s*&\s*Conditions/i);
  });

  it('has a plain-text version', () => {
    expect(mail.text).toContain('Welcome to PEXBIT CRM');
    expect(mail.text).toContain('Terms & Conditions:');
  });

  it('never contains Abroad/Aboard', () => {
    expect(mail.html + mail.text + mail.subject).not.toMatch(/abroad|aboard/i);
  });
});
