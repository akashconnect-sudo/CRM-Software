import { Router } from 'express';
import {
  getOrgSettings,
  updateOrgSettings,
  resetOrgSettings,
  uploadOrgLogo,
} from '../controllers/organizationSettingsController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getOrgSettings);
router.put('/', authorize('SUPER_ADMIN'), updateOrgSettings);
router.post('/logo', authorize('SUPER_ADMIN'), uploadOrgLogo);
router.post('/reset', authorize('SUPER_ADMIN'), resetOrgSettings);

export default router;
