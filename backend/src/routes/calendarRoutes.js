import { Router } from 'express';
import {
  listCalendarEvents,
  createCalendarEvent,
  deleteCalendarEvent,
} from '../controllers/calendarController.js';
import { authenticate, managerOrSuperAdmin } from '../middleware/auth.js';
import { requireModuleFeature } from '../middleware/moduleGate.js';

const router = Router();

router.use(authenticate, requireModuleFeature('calendar'));

router.get('/', listCalendarEvents);
router.post('/', managerOrSuperAdmin, createCalendarEvent);
router.delete('/:id', managerOrSuperAdmin, deleteCalendarEvent);

export default router;
