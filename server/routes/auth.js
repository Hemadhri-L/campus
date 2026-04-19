import { Router } from 'express';
import { signup, login, getProfile, updateProfile, sendSignupOtp, verifySignupOtp, forgotPasswordOtp, resetPassword } from '../controllers/auth.controller.js';
import { authenticateToken as authenticate } from '../middleware/authenticateToken.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);

router.post('/send-otp', sendSignupOtp);
router.post('/verify-otp', verifySignupOtp);
router.post('/forgot-password', forgotPasswordOtp);
router.post('/reset-password', resetPassword);

router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, updateProfile);

export default router;
