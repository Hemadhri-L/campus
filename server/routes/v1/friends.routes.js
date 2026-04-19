import { Router } from 'express';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import {
  getFriendsHandler,
  respondFriendRequestHandler,
  sendFriendRequestHandler,
} from '../../controllers/friends.controller.js';

const router = Router();

router.use(authenticateToken);

router.get('/', getFriendsHandler);
router.post('/request', sendFriendRequestHandler);
router.post('/accept', respondFriendRequestHandler);

export default router;
