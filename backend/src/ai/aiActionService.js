/**
 * Pex AI desk actions: import+assign leads, schedule meeting + email team.
 */
import { randomUUID } from 'crypto';
import prisma from '../config/db.js';
import { importLeadsBulk } from '../services/leadImportService.js';
import { sendCrmMail } from '../services/mailTransport.js';
import { createNotification } from '../services/notificationService.js';

export async function listSalesSeats(companyId) {
  return prisma.user.findMany({
    where: {
      companyId,
      status: 'ACTIVE',
      role: { in: ['SALES_EMPLOYEE', 'MANAGER'] },
    },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, email: true, role: true },
  });
}

function matchEmployeesByNames(employees, text) {
  const raw = String(text || '').toLowerCase();
  if (/\b(all|sab|everyone|poori team|sari team|saari team)\b/.test(raw)) {
    return employees;
  }
  const hits = employees.filter((e) => {
    const name = String(e.name || '').toLowerCase();
    if (!name) return false;
    return raw.includes(name) || name.split(/\s+/).some((part) => part.length > 2 && raw.includes(part));
  });
  return hits;
}

/**
 * Preview leads from attachment — ask which sales seats should get them.
 */
export async function previewLeadAttachment({ companyId, rows }) {
  const cleaned = (rows || [])
    .map((r) => ({
      customerName: String(r.customerName || r.name || '').trim(),
      phone: String(r.phone || '').trim(),
      email: r.email ? String(r.email).trim() : '',
      city: r.city ? String(r.city).trim() : '',
      requirement: r.requirement ? String(r.requirement).trim() : '',
      notes: r.notes ? String(r.notes).trim() : '',
    }))
    .filter((r) => r.customerName && r.phone)
    .slice(0, 200);

  const sales = await listSalesSeats(companyId);
  return {
    leadCount: cleaned.length,
    leads: cleaned,
    sales: sales.map((s) => ({ id: s.id, name: s.name, role: s.role })),
    reply:
      cleaned.length === 0
        ? 'File me valid leads nahi mili. Name aur phone columns chahiye.'
        : `${cleaned.length} lead${cleaned.length === 1 ? '' : 's'} ready hain. Kis sales employee ko assign karun?\n${sales
            .map((s) => `• ${s.name}`)
            .join('\n') || '• (Team me koi sales seat nahi)'}\n\nNames likho, ya "all" bolo.`,
  };
}

/**
 * Create leads and assign to chosen sales seats (round-robin across selected).
 */
export async function importLeadsForAssignees({
  companyId,
  rows,
  assigneeText,
  assigneeIds,
  assignedBy,
}) {
  const sales = await listSalesSeats(companyId);
  let chosen = [];
  if (Array.isArray(assigneeIds) && assigneeIds.length) {
    const set = new Set(assigneeIds);
    chosen = sales.filter((s) => set.has(s.id));
  } else {
    chosen = matchEmployeesByNames(sales, assigneeText);
  }
  if (!chosen.length) {
    return {
      ok: false,
      reply: `In names se koi active sales seat match nahi hui. Team: ${sales.map((s) => s.name).join(', ') || 'empty'}.`,
    };
  }

  // Prefer SALES_EMPLOYEE for import assign rule; fall back to chosen list.
  const salesOnly = chosen.filter((c) => c.role === 'SALES_EMPLOYEE');
  const pool = salesOnly.length ? salesOnly : chosen;
  const buckets = pool.map(() => []);
  (rows || []).forEach((row, idx) => {
    buckets[idx % pool.length].push(row);
  });

  let imported = 0;
  let skipped = 0;
  let failed = 0;
  for (let i = 0; i < pool.length; i += 1) {
    if (!buckets[i].length) continue;
    try {
      const result = await importLeadsBulk({
        companyId,
        rows: buckets[i],
        assignmentMode: 'ASSIGN_TO',
        assignToEmployeeId: pool[i].id,
        assignedBy,
      });
      imported += result?.importedCount || 0;
      skipped += (result?.duplicateCount || 0) + (result?.skippedDueToPlanLimit || 0);
      failed += result?.failedCount || 0;
    } catch (err) {
      failed += buckets[i].length;
      if (pool.length === 1) {
        return { ok: false, reply: err.message || 'Lead import failed.' };
      }
    }
  }

  return {
    ok: true,
    reply: `${imported} lead${imported === 1 ? '' : 's'} import + assign ho gayi → ${pool
      .map((c) => c.name)
      .join(', ')}. Duplicates/skipped: ${skipped}. Failed: ${failed}.`,
    assignees: pool.map((c) => c.name),
  };
}

/**
 * Super Admin / Manager: create meeting for whole team and email everyone.
 */
export async function scheduleMeetingAndNotify({
  companyId,
  createdById,
  createdByName,
  title,
  scheduledAt,
  platform,
  remarks,
  assignAll = true,
  assigneeIds,
}) {
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime())) {
    return { ok: false, reply: 'Meeting ka date/time clear nahi hai. Example: 15 Dec 2026 4pm Zoom' };
  }

  let recipientIds = [];
  if (assignAll) {
    const all = await prisma.user.findMany({
      where: {
        companyId,
        status: 'ACTIVE',
        role: { in: ['SALES_EMPLOYEE', 'MANAGER', 'SUPER_ADMIN'] },
      },
      select: { id: true, name: true, email: true },
    });
    recipientIds = all;
  } else if (assigneeIds?.length) {
    recipientIds = await prisma.user.findMany({
      where: { companyId, status: 'ACTIVE', id: { in: assigneeIds } },
      select: { id: true, name: true, email: true },
    });
  }

  if (!recipientIds.length) {
    return { ok: false, reply: 'Team me koi active member nahi mila meeting ke liye.' };
  }

  const meetingTitle = String(title || 'Team meeting').trim().slice(0, 120);
  const platformBit = platform ? `Platform: ${platform}` : '';
  const remarkText = [platformBit, remarks].filter(Boolean).join(' · ').slice(0, 2000) || null;

  const eventId = randomUUID();
  await prisma.calendarEvent.create({
    data: {
      id: eventId,
      companyId,
      createdById,
      title: meetingTitle,
      type: 'MEETING',
      scheduledAt: when,
      remarks: remarkText,
      assignees: {
        create: recipientIds.map((u) => ({ id: randomUUID(), userId: u.id })),
      },
    },
  });

  const whenLabel = when.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const notifTitle = `Meeting: ${meetingTitle}`;
  const notifMessage = `${meetingTitle} on ${whenLabel}${platform ? ` · ${platform}` : ''} · from ${createdByName || 'Admin'}`;

  await Promise.all(
    recipientIds.map((u) =>
      createNotification({
        userId: u.id,
        type: 'CALENDAR_EVENT',
        title: notifTitle,
        message: notifMessage.slice(0, 500),
      }).catch(() => null)
    )
  );

  let mailed = 0;
  const mailSubject = `Meeting: ${meetingTitle} — ${whenLabel}`;
  const mailText = [
    `Hi,`,
    ``,
    `${createdByName || 'Admin'} scheduled a team meeting.`,
    `Title: ${meetingTitle}`,
    `When: ${whenLabel}`,
    platform ? `Platform: ${platform}` : null,
    remarks ? `Notes: ${remarks}` : null,
    ``,
    `See Calendar in Pexbit CRM for details.`,
  ]
    .filter(Boolean)
    .join('\n');

  for (const u of recipientIds) {
    if (!u.email) continue;
    try {
      await sendCrmMail({
        to: u.email,
        subject: mailSubject,
        text: mailText,
        html: `<p>${mailText.replace(/\n/g, '<br/>')}</p>`,
      });
      mailed += 1;
    } catch {
      /* SMTP may be unset — notifications still sent */
    }
  }

  return {
    ok: true,
    eventId,
    reply: `Meeting set: "${meetingTitle}" on ${whenLabel}${
      platform ? ` (${platform})` : ''
    }. ${recipientIds.length} teammate(s) notified${mailed ? `, ${mailed} email(s) sent` : ''}.`,
  };
}

/** Very light parse for "Meeting tomorrow 4pm Zoom" style asks. */
export function parseMeetingIntent(text) {
  const q = String(text || '');
  const lower = q.toLowerCase();
  if (!/meeting|baithak|schedule.*meet|meet\b/.test(lower)) return null;

  const platform =
    (lower.match(/\b(zoom|google meet|meet|teams|phone|call)\b/) || [])[1] || null;

  // Prefer ISO-like or explicit date; else tomorrow/today + time
  let when = null;
  const iso = q.match(/\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}/);
  if (iso) when = new Date(iso[0]);

  if (!when) {
    const base = new Date();
    if (/day after tomorrow|parso/.test(lower)) base.setDate(base.getDate() + 2);
    else if (/tomorrow|kal\b/.test(lower)) base.setDate(base.getDate() + 1);
    const tm = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
    if (tm) {
      let h = parseInt(tm[1], 10);
      const m = tm[2] ? parseInt(tm[2], 10) : 0;
      const ap = tm[3];
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
      base.setHours(h, m, 0, 0);
      when = base;
    }
  }

  const titleMatch = q.match(/(?:meeting|baithak)\s+(?:on|for|about)?\s*["']?([^"'.\n]{3,60})/i);
  const title = titleMatch?.[1]?.trim() || 'Team meeting';

  return {
    title,
    scheduledAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : null,
    platform,
    remarks: q.slice(0, 500),
  };
}
