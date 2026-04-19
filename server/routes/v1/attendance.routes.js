import { Router } from 'express';
import {
  getStudentAttendanceCalendarHandler,
  getSubjectStudentsForAttendanceHandler,
  getSubjectAttendanceCalendarHandler,
  getStudentAttendanceHandler,
  getStudentAttendanceSummaryHandler,
  markAttendanceHandler,
} from '../../controllers/attendance.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.use(authenticateToken);

router.get(
  '/subject/:subjectId/students',
  authorizeRoles(ROLES.TEACHER, ROLES.ADMIN),
  getSubjectStudentsForAttendanceHandler
);
router.get(
  '/subject/:subjectId/calendar',
  authorizeRoles(ROLES.TEACHER, ROLES.ADMIN),
  getSubjectAttendanceCalendarHandler
);
router.post('/mark', authorizeRoles(ROLES.TEACHER, ROLES.ADMIN), markAttendanceHandler);
router.get('/summary', getStudentAttendanceSummaryHandler);
router.get('/student/:id/calendar', getStudentAttendanceCalendarHandler);
router.get('/student/:id', getStudentAttendanceHandler);

export default router;
