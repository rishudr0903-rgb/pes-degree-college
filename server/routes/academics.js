const express = require('express');
const { db } = require('../db/store');
const { semesterToYear } = require('../db/seedData');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

function computeGrade(scored, maxMarks) {
  if (maxMarks <= 0) return 'N/A';
  const pct = (scored / maxMarks) * 100;
  if (pct >= 90) return 'O';
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 50) return 'B';
  if (pct >= 40) return 'C';
  return 'F';
}

// GET /api/academics
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { course, semester, q } = req.query;
    const filter = {};

    if (req.user.role === 'student') {
      filter.studentUsername = req.user.username.toUpperCase();
    } else if (req.user.role === 'teacher') {
      filter.course = req.user.course.toUpperCase();
    } else if (course && course !== 'ALL') {
      filter.course = String(course).toUpperCase();
    }

    if (semester && semester !== 'ALL') {
      filter.semester = String(semester).toUpperCase();
    }

    let records = await db.academics.find(filter, { updatedAt: -1 });
    if (q) {
      const term = String(q).toLowerCase();
      records = records.filter(
        (r) =>
          r.studentUsername.toLowerCase().includes(term) ||
          r.subjectName.toLowerCase().includes(term) ||
          (r.subjectCode || '').toLowerCase().includes(term)
      );
    }

    return res.json({ records });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load academic records.' });
  }
});

// POST /api/academics
router.post('/', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const {
      studentUsername,
      course,
      semester,
      subjectCode,
      subjectName,
      seMarks,
      iaMarks,
      maxMarks,
      minMarks,
      classesAttended,
      totalClasses,
    } = req.body || {};

    const cleanUsn = String(studentUsername || '').trim().toUpperCase();
    const cleanSub = String(subjectName || '').trim().toUpperCase();
    const cleanSem = String(semester || 'I').trim().toUpperCase();

    if (!cleanUsn || !cleanSub) {
      return res.status(400).json({ error: 'Student USN and Subject Name are required.' });
    }

    const se = Number(seMarks) || 0;
    const ia = Number(iaMarks) || 0;
    const total = se + ia;
    const maxM = Number(maxMarks) || 100;
    const minM = Number(minMarks) || 40;
    const attended = Number(classesAttended) || 0;
    const held = Number(totalClasses) || 0;
    const attPct = held > 0 ? Number(((attended / held) * 100).toFixed(2)) : 0;

    const assignedCourse =
      req.user.role === 'teacher'
        ? req.user.course.toUpperCase()
        : String(course || 'BCA').trim().toUpperCase();

    const record = await db.academics.create({
      studentUsername: cleanUsn,
      course: assignedCourse,
      year: semesterToYear(cleanSem),
      semester: cleanSem,
      subjectCode: String(subjectCode || '').trim().toUpperCase(),
      subjectName: cleanSub,
      seMarks: se,
      iaMarks: ia,
      marksObtained: total,
      maxMarks: maxM,
      minMarks: minM,
      grade: computeGrade(total, maxM),
      resultStatus: total >= minM ? 'Pass' : 'Fail',
      classesAttended: attended,
      totalClasses: held,
      attendancePct: attPct,
      updatedBy: req.user.username,
    });

    return res.status(201).json({ message: 'Academic record saved.', record });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save academic record.' });
  }
});

// PUT /api/academics/:id
router.put('/:id', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const existing = await db.academics.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found.' });

    const se = req.body.seMarks !== undefined ? Number(req.body.seMarks) : existing.seMarks;
    const ia = req.body.iaMarks !== undefined ? Number(req.body.iaMarks) : existing.iaMarks;
    const total = se + ia;
    const maxM = req.body.maxMarks !== undefined ? Number(req.body.maxMarks) : existing.maxMarks;
    const minM = req.body.minMarks !== undefined ? Number(req.body.minMarks) : existing.minMarks;
    const attended =
      req.body.classesAttended !== undefined ? Number(req.body.classesAttended) : existing.classesAttended;
    const held = req.body.totalClasses !== undefined ? Number(req.body.totalClasses) : existing.totalClasses;
    const sem = req.body.semester ? String(req.body.semester).toUpperCase() : existing.semester;

    const updated = await db.academics.updateOne(
      { _id: req.params.id },
      {
        semester: sem,
        year: semesterToYear(sem),
        subjectCode: req.body.subjectCode !== undefined ? String(req.body.subjectCode).toUpperCase() : existing.subjectCode,
        subjectName: req.body.subjectName !== undefined ? String(req.body.subjectName).toUpperCase() : existing.subjectName,
        seMarks: se,
        iaMarks: ia,
        marksObtained: total,
        maxMarks: maxM,
        minMarks: minM,
        grade: computeGrade(total, maxM),
        resultStatus: total >= minM ? 'Pass' : 'Fail',
        classesAttended: attended,
        totalClasses: held,
        attendancePct: held > 0 ? Number(((attended / held) * 100).toFixed(2)) : 0,
        updatedBy: req.user.username,
      }
    );

    return res.json({ message: 'Academic record updated.', record: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update academic record.' });
  }
});

// DELETE /api/academics/:id
router.delete('/:id', authenticateToken, requireRole('admin', 'principal', 'teacher'), async (req, res) => {
  try {
    const removed = await db.academics.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Record not found.' });
    return res.json({ message: 'Academic record deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete record.' });
  }
});

module.exports = router;
