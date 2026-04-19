import { Router } from 'express';
import {
  broadcastNotificationHandler,
  createNotificationHandler,
  getNotificationsHandler,
  markAllReadHandler,
  markAsReadHandler,
} from '../../controllers/notifications.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.get(
  '/',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  getNotificationsHandler
);

router.put(
  '/read-all',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  markAllReadHandler
);

router.put(
  '/:id/read',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  markAsReadHandler
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles(ROLES.ADMIN),
  createNotificationHandler
);

router.post(
  '/broadcast',
  authenticateToken,
  authorizeRoles(ROLES.ADMIN),
  broadcastNotificationHandler
);

export default router;
