import { Router } from 'express';
import {
  getTeams,
  postTeam,
  postTeamMember,
  deleteTeamMember,
  putAssignmentTeam,
  postAssignWaiting,
} from '../controllers/teamController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('SUPER_ADMIN', 'MANAGER'));

router.get('/', getTeams);
router.post('/', postTeam);
router.post('/assign-waiting', postAssignWaiting);
router.put('/assignment-team', putAssignmentTeam);
router.post('/:teamId/members', postTeamMember);
router.delete('/:teamId/members/:userId', deleteTeamMember);

export default router;
