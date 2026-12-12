/**
 * Fast synchronous Pex AI advisor — no background worker required for chat.
 */
import { randomUUID } from 'crypto';
import prisma from '../config/db.js';
import { runAdvisorWithTools } from './tools.js';
import { chatCompletions, isAiInferenceReady } from './inferenceClient.js';
import { langchainConfigured } from './langchain.js';
import { AI_ASSISTANT_NAME } from '../constants/ai.js';

function titleFromQuestion(question) {
  const t = String(question || '').trim().replace(/\s+/g, ' ');
  if (!t) return 'New chat';
  return t.length > 48 ? `${t.slice(0, 48)}…` : t;
}

function formatCustomerCard(c) {
  const bits = [
    `${c.name || 'Customer'}${c.sno ? ` (S.No ${c.sno})` : ''}`,
    c.status ? `status: ${c.status}` : null,
    c.phone ? `phone: ${c.phone}` : null,
    c.assignee ? `assignee: ${c.assignee}` : null,
    c.nextFollowUp ? `next FU: ${new Date(c.nextFollowUp).toLocaleString('en-IN')}` : null,
  ].filter(Boolean);
  const fu = (c.followUps || []).slice(0, 2);
  if (fu.length) {
    bits.push(
      `follow-ups: ${fu
        .map(
          (f) =>
            `${f.done ? 'done' : 'pending'} ${f.when ? new Date(f.when).toLocaleDateString('en-IN') : ''}${f.owner ? ` (${f.owner})` : ''}`
        )
        .join('; ')}`
    );
  }
  const calls = (c.recentCalls || []).slice(0, 2);
  if (calls.length) {
    bits.push(
      `recent calls: ${calls
        .map((x) => `${x.status || x.type || 'call'}${x.when ? ` ${new Date(x.when).toLocaleDateString('en-IN')}` : ''}`)
        .join('; ')}`
    );
  }
  return bits.join(' · ');
}

/** Deterministic reply from tool JSON when no LLM is available. */
function replyFromToolContext(question, contextText) {
  try {
    const chunks = String(contextText || '')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('{') || s.startsWith('['));
    const parsed = chunks
      .map((c) => {
        try {
          return JSON.parse(c);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    const q = String(question || '').toLowerCase();

    for (const block of parsed) {
      if (Array.isArray(block.customers)) {
        const n = block.count ?? block.customers.length;
        const label = block.search || 'is naam';
        if (!n) return `"${label}" naam ka koi customer CRM me nahi mila.`;
        const cards = block.customers.slice(0, 3).map(formatCustomerCard);
        if (n === 1) return `Haan — ${cards[0]}`;
        return `Haan, ${n} match mile:\n• ${cards.join('\n• ')}`;
      }
      if (Array.isArray(block.team) && block.search) {
        const n = block.count ?? block.team.length;
        if (!n) return `"${block.search}" naam ka koi employee nahi mila.`;
        const lines = block.team.slice(0, 5).map((u) => {
          const parts = [
            u.name,
            u.role,
            u.designation,
            u.openLeads != null ? `${u.openLeads} open leads` : null,
            u.followUps != null ? `${u.followUps} follow-ups` : null,
            u.calls != null ? `${u.calls} calls` : null,
          ].filter(Boolean);
          let line = parts.join(' · ');
          const cust = (u.customers || []).slice(0, 4);
          if (cust.length) {
            line +=
              '\n  customers: ' +
              cust
                .map((c) => `${c.name}${c.status ? ` (${c.status})` : ''}`)
                .join(', ');
          }
          return line;
        });
        return `Employee:\n${lines.join('\n')}`;
      }
    }

    for (const block of parsed) {
      if (block.calls != null && /call|missed|answered/.test(q)) {
        const n = block.count ?? block.calls?.length ?? 0;
        if (/missed/.test(q)) {
          return `Last ${block.days || 14} days me ${n} missed call${n === 1 ? '' : 's'} dikh rahe hain.`;
        }
        return `Last ${block.days || 14} days me ${n} call${n === 1 ? '' : 's'} mile.`;
      }
      if (block.followUps != null && /follow|overdue|yaad/.test(q)) {
        const n = block.count ?? block.followUps?.length ?? 0;
        return `Abhi ${n} follow up${n === 1 ? '' : 's'} pending hain.`;
      }
      if (block.meetings != null && /meeting|calendar|baithak/.test(q)) {
        const n = block.count ?? block.meetings?.length ?? 0;
        return `Calendar pe ${n} meeting${n === 1 ? '' : 's'} hain.`;
      }
      if (
        (block.callsMissed != null || block.totalLeads != null) &&
        /report|summary|pipeline|overview|dashboard|conversion/.test(q)
      ) {
        return [
          `Leads: ${block.totalLeads ?? 0}`,
          `Converted: ${block.converted ?? 0} (${block.conversionRate ?? 0}%)`,
          `Missed calls: ${block.callsMissed ?? 0}`,
          `Pending follow ups: ${block.pendingFollowUps ?? 0}`,
          `Upcoming meetings: ${block.upcomingMeetings ?? 0}`,
        ].join('\n');
      }
      if (block.leads != null && /lead|pipeline|kitne/.test(q) && !/customer.*hai|naam|name/.test(q)) {
        const n = block.count ?? block.leads?.length ?? 0;
        return `Pipeline me ${n} lead${n === 1 ? '' : 's'} dikh rahe hain.`;
      }
      if (Array.isArray(block.team) && /team|employee|staff/.test(q)) {
        const n = block.count ?? block.team.length;
        return `Active team: ${n} member${n === 1 ? '' : 's'}.`;
      }
    }
  } catch {
    /* fall through */
  }
  return `Samajh gaya. Customer/employee name, calls, follow ups, meetings, ya report clearly poochho.`;
}

export async function runAdvisorChat({ companyId, question, history = [] }) {
  const chatFn = async (messages) => {
    // Prefer fast local answer; only hit remote model briefly if configured.
    if (isAiInferenceReady() || langchainConfigured()) {
      try {
        const data = await chatCompletions({
          messages,
          temperature: 0.2,
          maxTokens: 400,
          timeoutMs: 2500,
        });
        const text = data?.choices?.[0]?.message?.content;
        if (text?.trim()) return text.trim();
      } catch {
        /* local fallback */
      }
    }
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    return replyFromToolContext(question, lastUser);
  };

  return runAdvisorWithTools({
    companyId,
    question,
    history,
    chatFn,
  });
}

export async function persistAdvisorTurn({
  companyId,
  userId,
  conversationId,
  question,
  reply,
  toolsUsed = [],
}) {
  let conversation;
  if (conversationId) {
    conversation = await prisma.aiConversation.findFirst({
      where: { id: conversationId, companyId, userId },
    });
  }
  if (!conversation) {
    conversation = await prisma.aiConversation.create({
      data: {
        id: randomUUID(),
        companyId,
        userId,
        title: titleFromQuestion(question),
      },
    });
  } else {
    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: {
        title: conversation.title || titleFromQuestion(question),
        updatedAt: new Date(),
      },
    });
  }

  const userMsg = await prisma.aiMessage.create({
    data: {
      id: randomUUID(),
      conversationId: conversation.id,
      companyId,
      role: 'USER',
      content: question,
    },
  });
  const assistantMsg = await prisma.aiMessage.create({
    data: {
      id: randomUUID(),
      conversationId: conversation.id,
      companyId,
      role: 'ASSISTANT',
      content: reply,
      ...(toolsUsed?.length ? { toolCalls: { toolsUsed } } : {}),
      model: AI_ASSISTANT_NAME,
    },
  });

  return {
    conversationId: conversation.id,
    title: conversation.title || titleFromQuestion(question),
    userMessageId: userMsg.id,
    assistantMessageId: assistantMsg.id,
  };
}

export async function listConversations(companyId, userId, { limit = 30 } = {}) {
  return prisma.aiConversation.findMany({
    where: { companyId, userId },
    orderBy: { updatedAt: 'desc' },
    take: Math.min(Number(limit) || 30, 50),
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });
}

export async function getConversation(companyId, userId, conversationId) {
  const conversation = await prisma.aiConversation.findFirst({
    where: { id: conversationId, companyId, userId },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          role: true,
          content: true,
          createdAt: true,
        },
      },
    },
  });
  return conversation;
}
