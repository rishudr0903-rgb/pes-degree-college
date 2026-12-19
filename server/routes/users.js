const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db/store');
const { semesterToYear } = require('../db/seedData');
const { authenticateToken, requireRole } = require('../middleware/auth');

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
    createdAt: u.createdAt,
  };
}

// GET /api/users
router.get('/', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const { role, course, year, q } = req.query;
    const filter = {};
    if (role) filter.role = String(role).toLowerCase();
    if (req.user.role === 'teacher') {
      filter.role = 'student';
      filter.course = req.user.course;
    } else if (course && course !== 'ALL') {
      filter.course = String(course).toUpperCase();
    }
    if (year && year !== 'ALL') {
      filter.year = String(year);
    }

    let users = await db.users.find(filter, { createdAt: -1 });
    if (q) {
      const term = String(q).toLowerCase();
      users = users.filter(
        (u) =>
          u.username.toLowerCase().includes(term) ||
          u.fullName.toLowerCase().includes(term) ||
          (u.email || '').toLowerCase().includes(term)
      );
    }

    return res.json({ users: users.map(sanitizeUser) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

// POST /api/users
router.post('/', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const {
      username,
      fullName,
      email,
      password,
      role,
      course,
      year,
      semester,
      subjects,
      mobileNumber,
    } = req.body || {};

    const cleanUser = String(username || '').trim();
    const cleanRole = String(role || 'student').trim().toLowerCase();

    if (!cleanUser || !fullName || !password || String(password).length < 6) {
      return res.status(400).json({
        error: 'Username, Full Name, and Password (min 6 chars) are required.',
      });
    }

    if (req.user.role === 'teacher' && cleanRole !== 'student') {
      return res.status(403).json({ error: 'Teachers can only create student accounts.' });
    }
    if (req.user.role === 'principal' && !['student', 'teacher'].includes(cleanRole)) {
      return res.status(403).json({ error: 'Principal can only create student or teacher accounts.' });
    }

    const existing = await db.users.findOne({
      username: { $regex: `^${cleanUser.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (existing) {
      return res.status(409).json({ error: `Username "${cleanUser}" already exists.` });
    }

    const assignedCourse =
      req.user.role === 'teacher'
        ? req.user.course
        : cleanRole === 'principal'
        ? 'ALL DEPARTMENTS'
        : String(course || 'BCA').trim().toUpperCase();

    const assignedSem = cleanRole === 'student' ? String(semester || 'I').trim().toUpperCase() : '';
    const assignedYear =
      cleanRole === 'student' ? (year || semesterToYear(assignedSem)) : '';

    const parsedSubjects = Array.isArray(subjects)
      ? subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
      : String(subjects || '')
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);

    const created = await db.users.create({
      username: cleanUser,
      fullName: String(fullName).trim(),
      email: String(email || '').trim().toLowerCase(),
      passwordHash: bcrypt.hashSync(String(password), 10),
      role: cleanRole,
      course: assignedCourse,
      year: assignedYear,
      semester: assignedSem,
      subjects: parsedSubjects,
      mobileNumber: String(mobileNumber || '').trim(),
      isActive: true,
    });

    return res.status(201).json({
      message: `${cleanRole.toUpperCase()} account "${created.username}" created.`,
      user: sanitizeUser(created),
    });
  } catch (err) {
    console.error('Create user error:', err);
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

// PUT /api/users/:id
router.put('/:id', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const target = await db.users.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    if (req.user.role === 'teacher' && (target.role !== 'student' || target.course !== req.user.course)) {
      return res.status(403).json({ error: 'You can only edit students in your own course.' });
    }

    const { fullName, email, password, course, year, semester, subjects, mobileNumber, isActive } =
      req.body || {};
    const updates = {};
    if (fullName !== undefined) updates.fullName = String(fullName).trim();
    if (email !== undefined) updates.email = String(email).trim().toLowerCase();
    if (mobileNumber !== undefined) updates.mobileNumber = String(mobileNumber).trim();
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    if (course !== undefined && req.user.role !== 'teacher') {
      updates.course = String(course).trim().toUpperCase();
    }
    if (semester !== undefined) {
      updates.semester = String(semester).trim().toUpperCase();
      if (!year) updates.year = semesterToYear(updates.semester);
    }
    if (year !== undefined) updates.year = year;
    if (subjects !== undefined) {
      updates.subjects = Array.isArray(subjects)
        ? subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
        : String(subjects)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
    }
    if (password && String(password).length >= 6) {
      updates.passwordHash = bcrypt.hashSync(String(password), 10);
    }

    const updated = await db.users.updateOne({ _id: req.params.id }, updates);
    return res.json({ message: 'Account updated.', user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update user.' });
  }
});

// DELETE /api/users/:id
router.delete('/:id', authenticateToken, requireRole('admin', 'principal'), async (req, res) => {
  try {
    const target = await db.users.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.role === 'admin') {
      return res.status(403).json({ error: 'Cannot delete admin account.' });
    }
    await db.users.deleteById(req.params.id);
    return res.json({ message: `Deleted account "${target.username}".` });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
});

module.exports = router;
