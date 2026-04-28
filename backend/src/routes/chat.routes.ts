import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { chatController } from '../controllers/chat.controller';

const router = Router();

router.use(requireAuth);

router.get('/',              asyncHandler(chatController.list));
router.post('/',             asyncHandler(chatController.create));
router.get('/:id',           asyncHandler(chatController.get));
router.patch('/:id',         asyncHandler(chatController.update));
router.delete('/:id',        asyncHandler(chatController.remove));
router.post('/:id/messages', asyncHandler(chatController.appendMessages));

export default router;
