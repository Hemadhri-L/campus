import { Router } from 'express';
import {
  createSubjectHandler,
  getSubjectsHandler,
  updateSubjectTeacherHandler,
} from '../../controllers/subjects.controller.js';
import { getTeacherSubjectsHandler } from '../../controllers/attendance.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.use(authenticateToken);

router.get('/teacher/mine', authorizeRoles(ROLES.TEACHER, ROLES.ADMIN), getTeacherSubjectsHandler);
router.get('/', authorizeRoles(ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT), getSubjectsHandler);
router.post('/', authorizeRoles(ROLES.ADMIN), createSubjectHandler);
router.put('/:id/teacher', authorizeRoles(ROLES.ADMIN), updateSubjectTeacherHandler);

export default router;
