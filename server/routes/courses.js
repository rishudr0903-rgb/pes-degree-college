const express = require('express');
const { db } = require('../db/store');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/courses (public so login/register/all portals stay in sync)
router.get('/', async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const courses = await db.courses.find(filter, { code: 1 });
    return res.json({ courses });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load courses.' });
  }
});

// POST /api/courses (Admin only)
router.post('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { code, name, durationYears, semesters, defaultFee, subjects } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(name || '').trim();

    if (!cleanCode || !cleanName) {
      return res.status(400).json({ error: 'Course Code and Course Full Name are required.' });
    }

    const existing = await db.courses.findOne({ code: cleanCode });
    if (existing) {
      return res.status(409).json({ error: `Course "${cleanCode}" already exists.` });
    }

    const parsedSubjects = Array.isArray(subjects)
      ? subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
      : String(subjects || '')
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);

    const parsedSemesters = Array.isArray(semesters) && semesters.length > 0
      ? semesters
      : ['I', 'II', 'III', 'IV', 'V', 'VI'];

    const course = await db.courses.create({
      code: cleanCode,
      name: cleanName,
      durationYears: Number(durationYears) || 3,
      semesters: parsedSemesters,
      defaultFee: Number(defaultFee) || 50000,
      subjects: parsedSubjects,
      isActive: true,
    });

    return res.status(201).json({
      message: `Course "${cleanCode}" added and synced across the entire portal!`,
      course,
    });
  } catch (err) {
    console.error('Add course error:', err);
    return res.status(500).json({ error: 'Failed to add course.' });
  }
});

// PUT /api/courses/:id (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { name, durationYears, defaultFee, subjects, isActive } = req.body || {};
    const updates = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (durationYears !== undefined) updates.durationYears = Number(durationYears) || 3;
    if (defaultFee !== undefined) updates.defaultFee = Number(defaultFee) || 0;
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    if (subjects !== undefined) {
      updates.subjects = Array.isArray(subjects)
        ? subjects.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
        : String(subjects)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
    }

    const updated = await db.courses.updateOne({ _id: req.params.id }, updates);
    if (!updated) return res.status(404).json({ error: 'Course not found.' });
    return res.json({ message: 'Course updated.', course: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update course.' });
  }
});

// DELETE /api/courses/:id (Admin only)
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const removed = await db.courses.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Course not found.' });
    return res.json({ message: `Course "${removed.code}" deleted.` });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete course.' });
  }
});

module.exports = router;
