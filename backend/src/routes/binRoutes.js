import { Router } from 'express';
import {
  listBin,
  restoreBinBatch,
  deleteBinBatch,
  emptyEntireBin,
} from '../controllers/binController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireModuleFeature } from '../middleware/moduleGate.js';

const router = Router();

router.use(authenticate, requireModuleFeature('leads'));
router.use(authorize('SUPER_ADMIN', 'MANAGER'));

router.get('/', listBin);
router.post('/empty', emptyEntireBin);
router.post('/:batchId/restore', restoreBinBatch);
router.delete('/:batchId', deleteBinBatch);

export default router;
