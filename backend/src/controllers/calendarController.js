import { randomUUID } from 'crypto';
import prisma from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../services/notificationService.js';

const EVENT_TYPES = new Set(['MEETING', 'DEADLINE', 'TASK', 'REMINDER']);

function typeLabel(type) {
  if (type === 'DEADLINE') return 'Deadline';
  if (type === 'TASK') return 'Task';
  if (type === 'REMINDER') return 'Reminder';
  return 'Meeting';
}

function parseMonthRange(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!y || !m || m < 1 || m > 12) {
    const now = new Date();
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }
  return {
    start: new Date(y, m - 1, 1),
    end: new Date(y, m, 1),
  };
}

function serializeEvent(event) {
  return {
    id: event.id,
    title: event.title,
    type: event.type,
    scheduledAt: event.scheduledAt,
    remarks: event.remarks || '',
    createdAt: event.createdAt,
    createdBy: event.createdBy
      ? { id: event.createdBy.id, name: event.createdBy.name }
      : null,
    assignees: (event.assignees || []).map((a) => ({
      id: a.user.id,
      name: a.user.name,
      email: a.user.email,
      role: a.user.role,
    })),
  };
}

/** List calendar events for a month. Sales see only assigned; managers see company. */
export const listCalendarEvents = asyncHandler(async (req, res) => {
  const { start, end } = parseMonthRange(req.query.year, req.query.month);
  const isManager = req.user.role === 'SUPER_ADMIN' || req.user.role === 'MANAGER';

  const where = {
    companyId: req.companyId,
    scheduledAt: { gte: start, lt: end },
    ...(isManager
      ? {}
      : {
          assignees: { some: { userId: req.user.id } },
        }),
  };

  const events = await prisma.calendarEvent.findMany({
    where,
    include: {
      createdBy: { select: { id: true, name: true } },
      assignees: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  res.json({ success: true, data: events.map(serializeEvent) });
});

/** Create meeting / deadline / task for all or selected employees (manager+). */
export const createCalendarEvent = asyncHandler(async (req, res) => {
  const { title, type, scheduledAt, remarks, assigneeIds, assignAll } = req.body || {};
  const trimmedTitle = String(title || '').trim();
  if (!trimmedTitle) {
    return res.status(400).json({ success: false, message: 'Title is required' });
  }
  if (!scheduledAt) {
    return res.status(400).json({ success: false, message: 'Date / time is required' });
  }
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime())) {
    return res.status(400).json({ success: false, message: 'Invalid date' });
  }

  const eventType = EVENT_TYPES.has(String(type || '').toUpperCase())
    ? String(type).toUpperCase()
    : 'MEETING';

  let recipientIds = [];
  if (assignAll) {
    const all = await prisma.user.findMany({
      where: {
        companyId: req.companyId,
        status: 'ACTIVE',
        role: { in: ['SALES_EMPLOYEE', 'MANAGER'] },
      },
      select: { id: true },
    });
    recipientIds = all.map((u) => u.id);
  } else if (Array.isArray(assigneeIds) && assigneeIds.length) {
    const unique = [...new Set(assigneeIds.filter(Boolean))];
    const valid = await prisma.user.findMany({
      where: {
        companyId: req.companyId,
        status: 'ACTIVE',
        id: { in: unique },
        role: { in: ['SALES_EMPLOYEE', 'MANAGER', 'SUPER_ADMIN'] },
      },
      select: { id: true },
    });
    recipientIds = valid.map((u) => u.id);
  }

  if (!recipientIds.length) {
    return res.status(400).json({
      success: false,
      message: 'Pick at least one employee, or assign to all',
    });
  }

  const eventId = randomUUID();
  const event = await prisma.calendarEvent.create({
    data: {
      id: eventId,
      companyId: req.companyId,
      createdById: req.user.id,
      title: trimmedTitle,
      type: eventType,
      scheduledAt: when,
      remarks: remarks ? String(remarks).trim().slice(0, 2000) : null,
      assignees: {
        create: recipientIds.map((userId) => ({ id: randomUUID(), userId })),
      },
    },
    include: {
      createdBy: { select: { id: true, name: true } },
      assignees: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
    },
  });

  const whenLabel = when.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const remarkBit = event.remarks ? ` Remark: ${event.remarks}` : '';
  const notifTitle = `${typeLabel(eventType)}: ${trimmedTitle}`;
  const notifMessage = `${typeLabel(eventType)} on ${whenLabel} · from ${req.user.name || 'Manager'}.${remarkBit}`;

  await Promise.all(
    recipientIds.map((userId) =>
      createNotification({
        userId,
        type: 'CALENDAR_EVENT',
        title: notifTitle,
        message: notifMessage.slice(0, 500),
      }).catch(() => null)
    )
  );

  res.status(201).json({
    success: true,
    message: `Assigned to ${recipientIds.length} teammate(s) with notifications`,
    data: serializeEvent(event),
  });
});

export const deleteCalendarEvent = asyncHandler(async (req, res) => {
  const event = await prisma.calendarEvent.findFirst({
    where: { id: req.params.id, companyId: req.companyId },
    select: { id: true, createdById: true },
  });
  if (!event) {
    return res.status(404).json({ success: false, message: 'Event not found' });
  }
  await prisma.calendarEvent.delete({ where: { id: event.id } });
  res.json({ success: true, message: 'Event removed' });
});
