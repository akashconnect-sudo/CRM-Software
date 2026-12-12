import { asyncHandler } from '../utils/asyncHandler.js';
import { enqueueAiJob, getAiJob, listAiJobs } from '../ai/jobService.js';
import { canAccessAI } from '../utils/moduleAccess.js';
import { isAiInferenceReady } from '../ai/inferenceClient.js';
import { getAiProviderName, isAiProviderReady } from '../ai/provider.js';
import { getAiQuotaSnapshot, checkAiQuota, consumeAiCredits } from '../ai/quota.js';
import {
  runAdvisorChat,
  persistAdvisorTurn,
  listConversations,
  getConversation,
} from '../ai/advisorService.js';
import { AI_ASSISTANT_NAME, AI_CRM_SCOPE } from '../constants/ai.js';
import { env } from '../config/env.js';

export const getAiStatus = asyncHandler(async (req, res) => {
  const company = req.user.company;
  const entitled = canAccessAI(company);
  const quota = await getAiQuotaSnapshot(req.companyId);
  res.json({
    success: true,
    data: {
      name: env.aiAssistantName || AI_ASSISTANT_NAME,
      enabled: entitled,
      aiEntitled: entitled,
      inferenceConfigured: isAiInferenceReady(),
      provider: getAiProviderName(),
      providerReady: isAiProviderReady(),
      modules: company?.subscription?.modules || req.user.modules,
      billingCycleMonths:
        company?.subscription?.billingCycleMonths || req.user.billingCycleMonths || 3,
      quota,
      scope: AI_CRM_SCOPE,
      unlockPath: '/settings?unlock=ai#plan-pex-ai',
      requirements: {
        modules: ['AI'],
        legacyGrandfather: { modules: ['LEADS', 'IVR'], billingCycleMonths: [6, 12] },
      },
    },
  });
});

export const askAdvisor = asyncHandler(async (req, res) => {
  const { question, history, conversationId, attachment, pendingLeads, assigneeIds } = req.body;
  if (!question?.trim() && !attachment?.rows?.length && !pendingLeads?.length) {
    return res.status(400).json({ success: false, message: 'question is required' });
  }

  const quota = await checkAiQuota(req.companyId);
  if (!quota.ok && quota.reason === 'AI_QUOTA_EXCEEDED') {
    return res.status(429).json({
      success: false,
      message: 'Pex AI monthly limit reached. Try again after reset.',
      code: 'AI_QUOTA_EXCEEDED',
    });
  }

  const q = String(question || 'File attached').slice(0, 4000);
  const hist = Array.isArray(history) ? history.slice(-8) : [];
  const role = req.user?.role;

  const {
    previewLeadAttachment,
    importLeadsForAssignees,
    scheduleMeetingAndNotify,
    parseMeetingIntent,
  } = await import('../ai/aiActionService.js');

  let out = { reply: '', toolsUsed: [], pendingLeads: null, mode: 'sync' };

  // 1) New lead file attached → preview + ask who to assign
  const attachRows = attachment?.rows || attachment?.leads;
  if (Array.isArray(attachRows) && attachRows.length) {
    const preview = await previewLeadAttachment({
      companyId: req.companyId,
      rows: attachRows,
    });
    out = {
      reply: preview.reply,
      toolsUsed: ['previewLeadAttachment'],
      pendingLeads: preview.leads,
      sales: preview.sales,
      mode: 'assign_prompt',
    };
  }
  // 2) User answered with assignee names for pending leads
  else if (Array.isArray(pendingLeads) && pendingLeads.length) {
    const assigned = await importLeadsForAssignees({
      companyId: req.companyId,
      rows: pendingLeads,
      assigneeText: q,
      assigneeIds,
      assignedBy: { id: req.user.id, name: req.user.name, role },
    });
    out = {
      reply: assigned.reply,
      toolsUsed: ['importLeadsForAssignees'],
      pendingLeads: assigned.ok ? null : pendingLeads,
      mode: assigned.ok ? 'assigned' : 'assign_prompt',
    };
  }
  // 3) Super Admin / Manager meeting → calendar + email team
  else if (
    (role === 'SUPER_ADMIN' || role === 'MANAGER') &&
    /meeting|baithak|schedule/.test(q.toLowerCase())
  ) {
    const intent = parseMeetingIntent(q);
    if (intent && !intent.scheduledAt) {
      out = {
        reply:
          'Meeting schedule karne ke liye day + time batao (jaise: kal 4pm Zoom). Platform optional hai.',
        toolsUsed: ['parseMeetingIntent'],
        mode: 'meeting_prompt',
      };
    } else if (intent?.scheduledAt) {
      const meeting = await scheduleMeetingAndNotify({
        companyId: req.companyId,
        createdById: req.user.id,
        createdByName: req.user.name,
        title: intent.title,
        scheduledAt: intent.scheduledAt,
        platform: intent.platform,
        remarks: intent.remarks,
        assignAll: true,
      });
      out = {
        reply: meeting.reply,
        toolsUsed: ['scheduleMeetingAndNotify'],
        mode: meeting.ok ? 'meeting' : 'meeting_prompt',
      };
    } else {
      out = await runAdvisorChat({ companyId: req.companyId, question: q, history: hist });
    }
  } else {
    out = await runAdvisorChat({ companyId: req.companyId, question: q, history: hist });
  }

  let saved = null;
  try {
    saved = await persistAdvisorTurn({
      companyId: req.companyId,
      userId: req.user.id,
      conversationId: conversationId || null,
      question: q,
      reply: out.reply,
      toolsUsed: out.toolsUsed,
    });
    await consumeAiCredits(req.companyId, 1);
  } catch {
    /* history tables may be missing until migrate — still return reply */
  }

  res.json({
    success: true,
    data: {
      reply: out.reply,
      toolsUsed: out.toolsUsed || [],
      conversationId: saved?.conversationId || conversationId || null,
      pendingLeads: out.pendingLeads || null,
      sales: out.sales || null,
      mode: out.mode || 'sync',
    },
  });
});

export const listAiConversations = asyncHandler(async (req, res) => {
  const rows = await listConversations(req.companyId, req.user.id, { limit: req.query.limit });
  res.json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      title: r.title || 'Chat',
      updatedAt: r.updatedAt,
      createdAt: r.createdAt,
      messageCount: r._count?.messages || 0,
    })),
  });
});

export const getAiConversation = asyncHandler(async (req, res) => {
  const conversation = await getConversation(req.companyId, req.user.id, req.params.id);
  if (!conversation) {
    return res.status(404).json({ success: false, message: 'Conversation not found' });
  }
  res.json({
    success: true,
    data: {
      id: conversation.id,
      title: conversation.title,
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role === 'ASSISTANT' ? 'assistant' : m.role === 'USER' ? 'user' : 'system',
        content: m.content,
        createdAt: m.createdAt,
      })),
    },
  });
});

export const suggestFollowUp = asyncHandler(async (req, res) => {
  const leadId = req.params.leadId || req.body.leadId;
  if (!leadId) {
    return res.status(400).json({ success: false, message: 'leadId is required' });
  }
  const job = await enqueueAiJob({
    companyId: req.companyId,
    type: 'FOLLOWUP_DRAFT',
    leadId,
    payload: { leadId },
    requestedBy: req.user.id,
    dedupePending: false,
  });
  res.status(202).json({ success: true, data: { jobId: job.id, status: job.status } });
});

export const requestPulseReasoning = asyncHandler(async (req, res) => {
  const { leadId } = req.params;
  const job = await enqueueAiJob({
    companyId: req.companyId,
    type: 'PULSE_REASONING',
    leadId,
    payload: { leadId },
    requestedBy: req.user.id,
  });
  res.status(202).json({ success: true, data: { jobId: job.id, status: job.status } });
});

export const getJob = asyncHandler(async (req, res) => {
  const job = await getAiJob(req.companyId, req.params.jobId);
  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found' });
  }
  res.json({ success: true, data: job });
});

export const listJobs = asyncHandler(async (req, res) => {
  const jobs = await listAiJobs(req.companyId, {
    limit: req.query.limit,
    type: req.query.type,
  });
  res.json({ success: true, data: jobs });
});
