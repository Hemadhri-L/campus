import { Router } from 'express';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import {
  getConversationUsersHandler,
  getMessagesHandler,
  sendMessageHandler,
  deleteConversationHandler,
} from '../../controllers/messages.controller.js';

const router = Router();

router.use(authenticateToken);

router.get('/users', getConversationUsersHandler);
router.get('/', getMessagesHandler);
router.post('/', sendMessageHandler);
router.delete('/:user_id', deleteConversationHandler); // ← NEW

export default router;