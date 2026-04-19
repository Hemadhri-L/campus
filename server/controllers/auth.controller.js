import bcrypt from 'bcryptjs';
import db from '../config/db.js';
import {
  createUser,
  findUserByEmail,
  getUserById,
  signAccessToken,
  updateUser,
  verifyUserPassword,
} from '../services/auth.service.js';
import {
  validateSignupInput,
  validateLoginInput,
  validateUpdateProfileInput,
} from '../validators/auth.validator.js';
import { sendOtpEmail } from '../services/email.service.js';

// TEMPORARY IN-MEMORY STORE FOR OTPs
// Maps email -> { otp: string, expiresAt: number, attempts: number, verified: boolean }
export const otpStore = new Map();

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
}

export async function sendSignupOtp(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    // Check if user already exists
    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const otp = generateOTP();
    otpStore.set(email, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
      attempts: 0,
      verified: false
    });

    await sendOtpEmail(email, otp);

    res.json({ message: 'OTP sent successfully.' });
  } catch (error) {
    console.error('Send OTP Error:', error);
    res.status(500).json({ error: 'Failed to send OTP.' });
  }
}

export async function verifySignupOtp(req, res) {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required.' });

    const record = otpStore.get(email);
    if (!record) return res.status(400).json({ error: 'No OTP found for this email. Please request a new one.' });

    if (Date.now() > record.expiresAt) {
      otpStore.delete(email);
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    if (record.attempts >= 5) {
      otpStore.delete(email);
      return res.status(400).json({ error: 'Too many failed attempts. Please request a new OTP.' });
    }

    if (record.otp !== otp) {
      record.attempts += 1;
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    // Success
    record.verified = true;
    res.json({ message: 'Email verified successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Verification failed.' });
  }
}

export async function signup(req, res) {
  try {
    const { isValid, errors, value } = validateSignupInput(req.body);
    if (!isValid) {
      return res.status(400).json({ errors });
    }

    // Verify OTP state
    const record = otpStore.get(value.email);
    if (!record || !record.verified) {
      return res.status(403).json({ error: 'Email not verified. Please complete OTP verification first.' });
    }

    // Verify hasn't expired since verification
    if (Date.now() > record.expiresAt) {
      otpStore.delete(value.email);
      return res.status(400).json({ error: 'Verification expired. Please start again.' });
    }

    value.role = 'student';

    const existingUser = await findUserByEmail(value.email);
    if (existingUser) {
      return res.status(409).json({ error: 'Email already exists.' });
    }

    // createUser service currently inserts 'is_email_verified' based on default TRUE we added via ALTER.
    const user = await createUser({ ...value });
    otpStore.delete(value.email);

    const token = signAccessToken(user);

    return res.status(201).json({
      message: 'Signup successful.',
      token,
      user,
    });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ error: 'Failed to sign up.' });
  }
}

export async function login(req, res) {
  try {
    const { isValid, errors, value } = validateLoginInput(req.body);
    if (!isValid) {
      return res.status(400).json({ errors });
    }

    const user = await verifyUserPassword(value.email, value.password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Reject if unverified
    const fullUser = await findUserByEmail(value.email); 
    if (fullUser && fullUser.is_email_verified === 0) {
      return res.status(403).json({ error: 'Please verify your email before logging in.' });
    }

    const token = signAccessToken(user);

    return res.status(200).json({
      message: 'Login successful.',
      token,
      user,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Failed to login.' });
  }
}

export async function forgotPasswordOtp(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const existing = await findUserByEmail(email);
    if (!existing) {
      return res.status(404).json({ error: 'No account found with this email.' });
    }

    const otp = generateOTP();
    otpStore.set(email, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      verified: false
    });

    await sendOtpEmail(email, otp);

    res.json({ message: 'OTP sent to your email.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to request password reset.' });
  }
}

export async function resetPassword(req, res) {
  try {
    const { email, otp, password } = req.body;
    if (!email || !otp || !password) return res.status(400).json({ error: 'Email, OTP, and new password are required.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const record = otpStore.get(email);
    if (!record) return res.status(400).json({ error: 'No OTP found or expired.' });

    if (Date.now() > record.expiresAt) {
      otpStore.delete(email);
      return res.status(400).json({ error: 'OTP has expired.' });
    }

    if (record.attempts >= 5) {
      otpStore.delete(email);
      return res.status(400).json({ error: 'Too many failed attempts.' });
    }

    if (record.otp !== otp) {
      record.attempts += 1;
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    // Success - change password in DB
    const existing = await findUserByEmail(email);
    if (existing) {
      const hashedPassword = await bcrypt.hash(password, 10);
      await db.query('UPDATE users SET password = ? WHERE email = ?', [hashedPassword, email]);
    }
    
    otpStore.delete(email);

    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset password.' });
  }
}

export async function getProfile(req, res) {
  try {
    const user = await getUserById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch profile.' });
  }
}

export async function updateProfile(req, res) {
  try {
    const { isValid, errors, value } = validateUpdateProfileInput(req.body);
    if (!isValid) return res.status(400).json({ errors });

    const updatedUser = await updateUser(req.user.id, value);
    return res.json({ message: 'Profile updated successfully.', user: updatedUser });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
}
