import { Router } from 'express';
import {
  createEnrollmentHandler,
  deleteEnrollmentHandler,
  getEnrollmentsHandler,
} from '../../controllers/enrollments.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.use(authenticateToken, authorizeRoles(ROLES.ADMIN));

router.get('/', getEnrollmentsHandler);
router.post('/', createEnrollmentHandler);
router.delete('/:id', deleteEnrollmentHandler);

export default router;
