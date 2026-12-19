const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db } = require('../db/store');
const { signToken, authenticateToken } = require('../middleware/auth');
const { sendOtpEmail, maskEmail, COLLEGE_EMAIL } = require('../utils/mailer');

const router = express.Router();

function sanitizeUser(u) {
  return {
    id: u._id,
    username: u.username,
    fullName: u.fullName,
    email: u.email || '',
    role: u.role,
    course: u.course || 'BCA',
    year: u.year || '',
    semester: u.semester || '',
    subjects: Array.isArray(u.subjects) ? u.subjects : [],
    mobileNumber: u.mobileNumber || '',
    isActive: u.isActive !== false,
  };
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password, role, course } = req.body || {};
    const cleanUser = String(username || '').trim();
    const cleanRole = String(role || 'student').trim().toLowerCase();

    if (!cleanUser || !password) {
      return res.status(400).json({ error: 'Please enter both Username and Password.' });
    }

    const userRow = await db.users.findOne({
      username: { $regex: `^${cleanUser.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });

    if (!userRow || !bcrypt.compareSync(String(password), userRow.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    if (userRow.isActive === false) {
      return res.status(403).json({ error: 'This account has been deactivated. Contact Admin.' });
    }

    if (userRow.role !== cleanRole) {
      return res.status(403).json({ error: `Account role does not match "${cleanRole}".` });
    }

    // For student/teacher, verify course if specified, or use their assigned course
    const selectedCourse = String(course || '').trim().toUpperCase();
    if (
      (cleanRole === 'student' || cleanRole === 'teacher') &&
      selectedCourse &&
      userRow.course &&
      userRow.course.toUpperCase() !== 'ALL DEPARTMENTS' &&
      userRow.course.toUpperCase() !== selectedCourse
    ) {
      return res.status(403).json({
        error: `This account belongs to ${userRow.course}, not ${selectedCourse}.`,
      });
    }

    const token = signToken(userRow);
    return res.json({
      token,
      user: sanitizeUser(userRow),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Server error during login.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userRow = await db.users.findById(req.user.id);
    if (!userRow) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: sanitizeUser(userRow) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// POST /api/auth/forgot-password/request-otp
router.post('/forgot-password/request-otp', async (req, res) => {
  try {
    const { username, role } = req.body || {};
    const cleanUser = String(username || '').trim();
    const cleanRole = String(role || 'student').trim().toLowerCase();

    if (!cleanUser) {
      return res.status(400).json({ error: 'Please enter your Username / USN.' });
    }

    const userRow = await db.users.findOne({
      username: { $regex: `^${cleanUser.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });

    if (!userRow || userRow.role !== cleanRole) {
      return res.status(404).json({ error: `No ${cleanRole} account found with that username.` });
    }

    const registeredEmail = String(userRow.email || '').trim();
    if (!registeredEmail || !registeredEmail.includes('@')) {
      return res.status(400).json({
        error: 'No registered email found for this account. Please ask Admin/Teacher to update your college email.',
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = bcrypt.hashSync(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Remove old unused OTPs for this user
    await db.otpTokens.deleteMany({ username: userRow.username });
    await db.otpTokens.create({
      username: userRow.username,
      email: registeredEmail,
      otpHash,
      expiresAt,
      used: false,
    });

    const mailResult = await sendOtpEmail({
      toEmail: registeredEmail,
      studentName: userRow.fullName,
      username: userRow.username,
      otp,
    });

    return res.json({
      message: mailResult.sent
        ? `6-digit OTP sent from ${COLLEGE_EMAIL} to ${maskEmail(registeredEmail)}.`
        : `OTP generated from ${COLLEGE_EMAIL} for ${maskEmail(registeredEmail)} (Demo/Local mode).`,
      maskedEmail: maskEmail(registeredEmail),
      fromEmail: COLLEGE_EMAIL,
      previewMode: mailResult.previewMode,
      previewOtp: mailResult.previewMode ? otp : undefined,
    });
  } catch (err) {
    console.error('OTP request error:', err);
    if (err && (err.code === 'EAUTH' || String(err.message).includes('535'))) {
      const passLen = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim().length;
      return res.status(500).json({
        error: `Gmail rejected login for ${COLLEGE_EMAIL} (SMTP_PASS length=${passLen}). Update SMTP_PASS in Vercel Environment Variables to the 16-letter App Password and Redeploy.`,
      });
    }
    return res.status(500).json({
      error: `Failed to send OTP email: ${err?.message || 'Check SMTP settings.'}`,
    });
  }
});

// POST /api/auth/forgot-password/reset
router.post('/forgot-password/reset', async (req, res) => {
  try {
    const { username, otp, newPassword } = req.body || {};
    const cleanUser = String(username || '').trim();
    const cleanOtp = String(otp || '').trim();

    if (!cleanUser || !cleanOtp || !newPassword) {
      return res.status(400).json({ error: 'Username, OTP, and New Password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const userRow = await db.users.findOne({
      username: { $regex: `^${cleanUser.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (!userRow) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const tokenRow = await db.otpTokens.findOne({ username: userRow.username, used: false });
    if (!tokenRow) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    }
    if (new Date(tokenRow.expiresAt).getTime() < Date.now()) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }
    if (!bcrypt.compareSync(cleanOtp, tokenRow.otpHash)) {
      return res.status(400).json({ error: 'Invalid OTP. Please check your email and try again.' });
    }

    await db.users.updateOne(
      { _id: userRow._id },
      { passwordHash: bcrypt.hashSync(String(newPassword), 10) }
    );
    await db.otpTokens.updateOne({ _id: tokenRow._id }, { used: true });

    return res.json({ message: 'Password reset successful! You can now log in with your new password.' });
  } catch (err) {
    console.error('Password reset error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

module.exports = router;
