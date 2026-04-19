import { Router } from 'express';
import { getProfile, login, signup, updateProfile, sendSignupOtp, verifySignupOtp, forgotPasswordOtp, resetPassword } from '../../controllers/auth.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';
import { authorizeRoles } from '../../middleware/authorizeRoles.js';
import { ROLES } from '../../constants/auth.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);

router.post('/send-otp', sendSignupOtp);
router.post('/verify-otp', verifySignupOtp);
router.post('/forgot-password', forgotPasswordOtp);
router.post('/reset-password', resetPassword);


router.get(
  '/profile',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  getProfile
);

router.put(
  '/profile',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  updateProfile
);

router.get(
  '/auth/me',
  authenticateToken,
  authorizeRoles(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN),
  (req, res) => {
    res.json({ user: req.user });
  }
);

router.get('/auth/admin-only', authenticateToken, authorizeRoles(ROLES.ADMIN), (req, res) => {
  res.json({ message: 'Admin access granted.' });
});

export default router;
