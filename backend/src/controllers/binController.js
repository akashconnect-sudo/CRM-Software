import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listBinItems,
  restoreBatch,
  permanentlyDeleteBatch,
  emptyBin,
} from '../services/binService.js';

export const listBin = asyncHandler(async (req, res) => {
  const { type, search } = req.query;
  const items = await listBinItems({
    companyId: req.companyId,
    itemType: type,
    search,
  });
  res.json({ success: true, data: items });
});

export const restoreBinBatch = asyncHandler(async (req, res) => {
  const { batchId } = req.params;
  const result = await restoreBatch({ companyId: req.companyId, batchId });
  res.json({ success: true, message: 'Restored from Bin', data: result });
});

export const deleteBinBatch = asyncHandler(async (req, res) => {
  const { batchId } = req.params;
  const result = await permanentlyDeleteBatch({ companyId: req.companyId, batchId });
  res.json({ success: true, message: 'Permanently deleted', data: result });
});

export const emptyEntireBin = asyncHandler(async (req, res) => {
  const result = await emptyBin({ companyId: req.companyId });
  res.json({
    success: true,
    message: result.batches
      ? `Emptied Bin (${result.batches} batch${result.batches === 1 ? '' : 'es'})`
      : 'Bin was already empty',
    data: result,
  });
});
