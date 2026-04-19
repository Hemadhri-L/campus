import { Router } from 'express';
import { getUserProfileHandler, searchUsersHandler } from '../../controllers/users.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.get(
  '/',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  searchUsersHandler
);

router.get(
  '/:id',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  getUserProfileHandler
);

export default router;
