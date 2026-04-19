import { Router } from 'express';
import authRoutes from './auth.routes.js';
import subjectsRoutes from './subjects.routes.js';
import enrollmentsRoutes from './enrollments.routes.js';
import attendanceRoutes from './attendance.routes.js';
import productsRoutes from './products.routes.js';
import messagesRoutes from './messages.routes.js';
import friendsRoutes from './friends.routes.js';
import usersRoutes from './users.routes.js';
import notificationsRoutes from './notifications.routes.js';
import adminRoutes from './admin.routes.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import {
  getFriendsHandler,
  respondFriendRequestHandler,
  sendFriendRequestHandler,
} from '../../controllers/friends.controller.js';

const router = Router();

router.use('/', authRoutes);
router.use('/subjects', subjectsRoutes);
router.use('/enrollments', enrollmentsRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/products', productsRoutes);
router.use('/messages', messagesRoutes);
router.use('/friends', friendsRoutes);
router.use('/users', usersRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/admin', adminRoutes);

export default router;
