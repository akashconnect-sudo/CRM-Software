/**
 * Tenant-scoped tools for Pex AI.
 * Every query MUST filter by companyId.
 * Covers calls, meetings/calendar, follow-ups, leads, reports — full CRM desk.
 */
import prisma from '../config/db.js';
import { AI_ASSISTANT_NAME } from '../constants/ai.js';

export function createAdvisorTools(companyId) {
  if (!companyId) throw new Error('companyId required for AI tools');

  return {
    async queryLeads({ status, hotOnly, limit = 20, search } = {}) {
      const where = { companyId, deletedAt: null };
      if (status) where.status = String(status).toUpperCase();
      if (search) {
        where.OR = [
          { customerName: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { email: { contains: search, mode: 'insensitive' } },
        ];
      }
      const leads = await prisma.lead.findMany({
        where,
        take: Math.min(Number(limit) || 20, 50),
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          leadNumber: true,
          customerName: true,
          phone: true,
          status: true,
          source: true,
          followUpDate: true,
          pulseReasoning: true,
          assignedTo: { select: { name: true } },
          createdAt: true,
        },
      });
      let rows = leads;
      if (hotOnly) {
        rows = rows.filter((l) =>
          ['INTERESTED', 'FOLLOW_UP', 'NEW', 'CONTACTED'].includes(l.status)
        );
      }
      return {
        count: rows.length,
        leads: rows.map((l) => ({
          sno: l.leadNumber,
          name: l.customerName,
          status: l.status,
          source: l.source,
          assignee: l.assignedTo?.name || null,
          followUp: l.followUpDate,
          pulse: l.pulseReasoning,
        })),
      };
    },

    async getFollowUps({ type = 'pending', limit = 20 } = {}) {
      const now = new Date();
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);

      const where = {
        isCompleted: false,
        deletedAt: null,
        lead: { companyId, deletedAt: null },
      };
      if (type === 'today') {
        where.scheduledAt = { gte: start, lte: end };
      } else if (type === 'missed') {
        where.scheduledAt = { lt: start };
      }

      const rows = await prisma.followUp.findMany({
        where,
        take: Math.min(Number(limit) || 20, 50),
        orderBy: { scheduledAt: 'asc' },
        include: {
          lead: { select: { leadNumber: true, customerName: true, status: true, phone: true } },
          employee: { select: { name: true } },
        },
      });
      return {
        count: rows.length,
        followUps: rows.map((f) => ({
          when: f.scheduledAt,
          lead: f.lead?.customerName,
          sno: f.lead?.leadNumber,
          status: f.lead?.status,
          owner: f.employee?.name,
          remarks: f.remarks,
        })),
      };
    },

    async getCalls({ status, limit = 20, days = 7 } = {}) {
      const since = new Date(Date.now() - Math.min(Number(days) || 7, 90) * 86400000);
      const where = {
        companyId,
        deletedAt: null,
        callStartTime: { gte: since },
      };
      if (status) where.callStatus = String(status).toUpperCase();

      const rows = await prisma.callLog.findMany({
        where,
        take: Math.min(Number(limit) || 20, 50),
        orderBy: { callStartTime: 'desc' },
        select: {
          callType: true,
          callStatus: true,
          callStartTime: true,
          durationSeconds: true,
          customerPhone: true,
          summary: true,
          sentimentLabel: true,
          lead: { select: { leadNumber: true, customerName: true } },
          employee: { select: { name: true } },
        },
      });

      return {
        count: rows.length,
        days,
        calls: rows.map((c) => ({
          when: c.callStartTime,
          type: c.callType,
          status: c.callStatus,
          durationSec: c.durationSeconds,
          phone: c.customerPhone,
          lead: c.lead?.customerName || null,
          sno: c.lead?.leadNumber || null,
          agent: c.employee?.name || null,
          summary: c.summary || null,
          sentiment: c.sentimentLabel || null,
        })),
      };
    },

    async getMeetings({ type = 'upcoming', limit = 20 } = {}) {
      const now = new Date();
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);

      const where = { companyId };
      if (type === 'today') {
        where.scheduledAt = { gte: start, lte: end };
      } else if (type === 'past') {
        where.scheduledAt = { lt: now };
      } else {
        where.scheduledAt = { gte: now };
      }

      const rows = await prisma.calendarEvent.findMany({
        where,
        take: Math.min(Number(limit) || 20, 50),
        orderBy: { scheduledAt: type === 'past' ? 'desc' : 'asc' },
        select: {
          title: true,
          type: true,
          scheduledAt: true,
          remarks: true,
          createdBy: { select: { name: true } },
          assignees: { select: { user: { select: { name: true } } } },
        },
      });

      return {
        count: rows.length,
        meetings: rows.map((e) => ({
          title: e.title,
          type: e.type,
          when: e.scheduledAt,
          remarks: e.remarks,
          createdBy: e.createdBy?.name || null,
          assignees: (e.assignees || []).map((a) => a.user?.name).filter(Boolean),
        })),
      };
    },

    async getTeamSnapshot({ limit = 20, search } = {}) {
      const where = { companyId, status: 'ACTIVE' };
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
        ];
      }
      const users = await prisma.user.findMany({
        where,
        take: Math.min(Number(limit) || 20, 50),
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          designation: true,
          presenceStatus: true,
          department: true,
          _count: { select: { assignedLeads: true, followUps: true, callLogs: true } },
          ...(search
            ? {
                assignedLeads: {
                  where: { deletedAt: null },
                  take: 8,
                  orderBy: { updatedAt: 'desc' },
                  select: {
                    leadNumber: true,
                    customerName: true,
                    status: true,
                    phone: true,
                    followUpDate: true,
                  },
                },
              }
            : {}),
        },
      });
      return {
        count: users.length,
        search: search || null,
        team: users.map((u) => ({
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          designation: u.designation,
          presence: u.presenceStatus,
          department: u.department,
          openLeads: u._count.assignedLeads,
          followUps: u._count.followUps,
          calls: u._count.callLogs,
          customers: (u.assignedLeads || []).map((l) => ({
            sno: l.leadNumber,
            name: l.customerName,
            status: l.status,
            phone: l.phone,
            nextFollowUp: l.followUpDate,
          })),
        })),
      };
    },

    /** Full customer card: lead + recent follow-ups + calls + notes. */
    async lookupCustomer({ search, limit = 8 } = {}) {
      const q = String(search || '').trim();
      if (!q) return { count: 0, search: '', customers: [] };

      const leads = await prisma.lead.findMany({
        where: {
          companyId,
          deletedAt: null,
          OR: [
            { customerName: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: Math.min(Number(limit) || 8, 20),
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          leadNumber: true,
          customerName: true,
          phone: true,
          email: true,
          city: true,
          status: true,
          source: true,
          requirement: true,
          remarks: true,
          followUpDate: true,
          assignedTo: { select: { name: true, role: true } },
          followUps: {
            where: { deletedAt: null },
            orderBy: { scheduledAt: 'desc' },
            take: 5,
            select: {
              scheduledAt: true,
              isCompleted: true,
              remarks: true,
              employee: { select: { name: true } },
            },
          },
          callLogs: {
            where: { deletedAt: null },
            orderBy: { callStartTime: 'desc' },
            take: 5,
            select: {
              callType: true,
              callStatus: true,
              callStartTime: true,
              durationSeconds: true,
              summary: true,
            },
          },
          notes: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: { content: true, createdAt: true, author: { select: { name: true } } },
          },
        },
      });

      return {
        count: leads.length,
        search: q,
        customers: leads.map((l) => ({
          sno: l.leadNumber,
          name: l.customerName,
          phone: l.phone,
          email: l.email,
          city: l.city,
          status: l.status,
          source: l.source,
          requirement: l.requirement,
          remarks: l.remarks,
          nextFollowUp: l.followUpDate,
          assignee: l.assignedTo?.name || null,
          followUps: l.followUps.map((f) => ({
            when: f.scheduledAt,
            done: f.isCompleted,
            owner: f.employee?.name,
            remarks: f.remarks,
          })),
          recentCalls: l.callLogs.map((c) => ({
            when: c.callStartTime,
            type: c.callType,
            status: c.callStatus,
            durationSec: c.durationSeconds,
            summary: c.summary,
          })),
          notes: l.notes.map((n) => ({
            when: n.createdAt,
            by: n.author?.name,
            text: n.content,
          })),
        })),
      };
    },

    async getReportSummary() {
      const [totalLeads, converted, newLeads, answered, missed, pendingFu, meetingsUpcoming] =
        await Promise.all([
          prisma.lead.count({ where: { companyId, deletedAt: null } }),
          prisma.lead.count({ where: { companyId, status: 'CONVERTED', deletedAt: null } }),
          prisma.lead.count({
            where: {
              companyId,
              deletedAt: null,
              createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
            },
          }),
          prisma.callLog.count({
            where: { companyId, callStatus: 'ANSWERED', deletedAt: null },
          }),
          prisma.callLog.count({
            where: { companyId, callStatus: 'MISSED', deletedAt: null },
          }),
          prisma.followUp.count({
            where: { isCompleted: false, deletedAt: null, lead: { companyId, deletedAt: null } },
          }),
          prisma.calendarEvent.count({
            where: { companyId, scheduledAt: { gte: new Date() } },
          }),
        ]);
      const conversionRate =
        totalLeads > 0 ? Number(((converted / totalLeads) * 100).toFixed(1)) : 0;
      return {
        totalLeads,
        converted,
        conversionRate,
        newLeads7d: newLeads,
        callsAnswered: answered,
        callsMissed: missed,
        pendingFollowUps: pendingFu,
        upcomingMeetings: meetingsUpcoming,
      };
    },
  };
}

/** Pull a person name from Hinglish/English CRM questions. */
export function extractSearchName(question) {
  const q = String(question || '').trim();
  if (!q) return null;

  const patterns = [
    /([A-Za-z][A-Za-z']{2,30})\s+(?:ke|ka|ki)\s+(?:name|naam)/i,
    /(?:naam|name)\s+(?:hai|ka|ki|ke)?\s*["']?([A-Za-z][A-Za-z .']{1,40})["']?/i,
    /(?:customer|lead|client)\s+(?:named|name|naam)?\s*["']?([A-Za-z][A-Za-z .']{1,40})["']?/i,
    /["']([A-Za-z][A-Za-z .']{1,40})["']\s*(?:naam|name|customer|lead)/i,
    /(?:employee|sales|staff|member)\s+["']?([A-Za-z][A-Za-z .']{1,40})["']?/i,
  ];
  for (const re of patterns) {
    const m = q.match(re);
    if (m?.[1]) {
      const name = m[1]
        .replace(/\b(hai|ya|nahi|kya|koi|the|a|an|customer|lead|leads|employee|name|naam|named|ke|ka|ki)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (name.length >= 2) return name;
    }
  }
  return null;
}

/** Simple tool-calling loop without requiring LangChain agents package. */
export async function runAdvisorWithTools({ companyId, question, history = [], chatFn }) {
  const tools = createAdvisorTools(companyId);
  const lower = String(question || '').toLowerCase();
  const toolsUsed = [];
  const contextBits = [];
  const searchName = extractSearchName(question);

  const wantsPersonLookup =
    Boolean(searchName) ||
    /naam|name ka|name ki|customer hai|lead hai|find customer|search customer|kon hai|kaun hai/.test(
      lower
    );
  const wantsEmployee =
    /employee|sales (?:exec|person|guy)|staff member|presence|telecaller|manager/.test(lower) &&
    !/customer|lead|client/.test(lower);
  const wantsLeads =
    !wantsPersonLookup &&
    /hot lead|how many lead|lead count|pipeline|new lead|kitne lead|\bleads\b|customers count/.test(
      lower
    );
  const wantsFollowUps =
    /follow.?up|overdue|yaad|(?:\baaj\b|\btoday\b).*(?:follow|fu)/.test(lower) ||
    (/\b(aaj|today|kal)\b/.test(lower) && !/call|meeting/.test(lower));
  const wantsCalls = /call|dial|ivr|phone|ring|missed call|answered|call log|kitne missed/.test(
    lower
  );
  const wantsMeetings = /meeting|calendar|schedule|appointment|baithak|meet /.test(lower);
  const wantsTeam = /(?:\bteam\b|all employees|sales team|staff list)/.test(lower);
  const wantsReport =
    /report|conversion|performance|summary|dashboard|overview|kitna convert/.test(lower);

  // Person-first: name search before generic pipeline dump.
  if (wantsPersonLookup && searchName) {
    if (wantsEmployee) {
      toolsUsed.push('getTeamSnapshot');
      contextBits.push(
        JSON.stringify(await tools.getTeamSnapshot({ search: searchName, limit: 20 }))
      );
    } else {
      toolsUsed.push('lookupCustomer');
      contextBits.push(
        JSON.stringify(await tools.lookupCustomer({ search: searchName, limit: 8 }))
      );
      // If question also asks employee/purchase/work of a person, include team hit.
      if (/employee|sales|staff|purchase|assigned|assignee/.test(lower)) {
        toolsUsed.push('getTeamSnapshot');
        contextBits.push(
          JSON.stringify(await tools.getTeamSnapshot({ search: searchName, limit: 10 }))
        );
      }
    }
  }

  if (wantsLeads) {
    toolsUsed.push('queryLeads');
    contextBits.push(
      JSON.stringify(
        await tools.queryLeads({
          hotOnly: /hot/.test(lower),
          status: /converted/.test(lower) ? 'CONVERTED' : undefined,
          search: searchName || undefined,
          limit: 25,
        })
      )
    );
  }
  if (wantsFollowUps) {
    toolsUsed.push('getFollowUps');
    const type = /missed|overdue|late/.test(lower)
      ? 'missed'
      : /today|aaj/.test(lower)
        ? 'today'
        : 'pending';
    contextBits.push(JSON.stringify(await tools.getFollowUps({ type })));
  }
  if (wantsCalls) {
    toolsUsed.push('getCalls');
    const status = /missed/.test(lower)
      ? 'MISSED'
      : /answered|connected/.test(lower)
        ? 'ANSWERED'
        : undefined;
    contextBits.push(JSON.stringify(await tools.getCalls({ status, limit: 25, days: 14 })));
  }
  if (wantsMeetings) {
    toolsUsed.push('getMeetings');
    const type = /today|aaj/.test(lower)
      ? 'today'
      : /past|last|previous/.test(lower)
        ? 'past'
        : 'upcoming';
    contextBits.push(JSON.stringify(await tools.getMeetings({ type, limit: 25 })));
  }
  if (wantsTeam && !searchName) {
    toolsUsed.push('getTeamSnapshot');
    contextBits.push(JSON.stringify(await tools.getTeamSnapshot()));
  }
  if (wantsReport) {
    toolsUsed.push('getReportSummary');
    contextBits.push(JSON.stringify(await tools.getReportSummary()));
  }

  if (!toolsUsed.length) {
    return {
      reply: conversationalDeskReply(question),
      toolsUsed: [],
      mode: 'chat',
    };
  }

  const system = `You are ${AI_ASSISTANT_NAME}, the CRM assistant for ONE workspace only.
Reply in the user's language (Hindi, English, or Hinglish) matching their tone.
Use ONLY the provided JSON context — never invent IDs, counts, or names.
If customers/search results exist, name them with status, assignee, phone, follow-ups.
If count is 0, say clearly that no match was found for that name.
Answer ONLY what was asked. Do not dump unrelated pipeline totals.`;

  const messages = [
    { role: 'system', content: system },
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || ''),
    })),
    {
      role: 'user',
      content: `Question: ${question}\n\nCRM context (tenant-scoped):\n${contextBits.join('\n')}`,
    },
  ];

  const reply = await chatFn(messages);
  return { reply, toolsUsed };
}

function conversationalDeskReply(question) {
  const q = String(question || '').trim();
  if (!q) {
    return 'Main Pex AI hoon. Customer name, employee, calls, follow ups, meetings, assign — kuch bhi poochho.';
  }
  if (/error|bug|hang|lag|issue|problem|kha pr|kahan/.test(q.toLowerCase())) {
    return 'Samajh gaya. Specific CRM error ho to detail batao. Warna customer name, employee, calls, follow ups, meeting, ya assign poochho.';
  }
  return `Samajh gaya: "${q.slice(0, 160)}". Customer / employee name, follow ups, calls, meetings, ya assign clearly poochho — main turant CRM se jawab dunga.`;
}
