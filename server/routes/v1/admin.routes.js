import { Router } from 'express';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';
import {
  deleteProductModerationHandler,
  deleteUserHandler,
  getProductsModerationHandler,
  getStatsHandler,
  getStudentsHandler,
  updateUserRoleHandler,
  getUsersHandler,
} from '../../controllers/admin.controller.js';

const router = Router();

router.use(authenticateToken, authorizeRoles(ROLES.ADMIN));

router.get('/users', getUsersHandler);
router.delete('/users/:id', deleteUserHandler);
router.put('/users/:id/role', updateUserRoleHandler);
router.get('/products', getProductsModerationHandler);
router.delete('/products/:id', deleteProductModerationHandler);
router.get('/students', getStudentsHandler);
router.get('/stats', getStatsHandler);

export default router;
