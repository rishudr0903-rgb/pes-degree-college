const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { db } = require('../db/store');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = process.env.VERCEL
  ? path.join('/tmp', 'pes_portal_uploads', 'materials')
  : path.join(__dirname, '..', 'uploads', 'materials');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max per file
});

// GET /api/materials
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { course, semester, subject, q } = req.query;

    if (req.user.role === 'student') {
      // Fetch fresh student record so course, semester, and subjects are always accurate
      const student = await db.users.findById(req.user.id);
      const stuCourse = (student?.course || req.user.course || 'BCA').toUpperCase();
      const reqSem = String(semester || '').trim().toUpperCase();
      const stuSem = (reqSem && reqSem !== 'ALL' ? reqSem : student?.semester || 'I').toUpperCase();
      const stuSubjects = Array.isArray(student?.subjects)
        ? student.subjects.map((s) => s.toUpperCase())
        : [];

      let materials = await db.studyMaterials.find({ course: stuCourse }, { createdAt: -1 });
      if (reqSem !== 'ALL') {
        materials = materials.filter((m) => m.semester === stuSem);
      }
      if (subject && subject !== 'ALL') {
        materials = materials.filter((m) => String(m.subject || '').toUpperCase() === String(subject).toUpperCase());
      }
      if (q) {
        const term = String(q).toLowerCase();
        materials = materials.filter(
          (m) =>
            m.title.toLowerCase().includes(term) ||
            m.subject.toLowerCase().includes(term) ||
            (m.description || '').toLowerCase().includes(term)
        );
      }

      // Strip heavy fileData from list response
      const safeMaterials = materials.map(({ fileData, ...rest }) => rest);

      return res.json({
        materials: safeMaterials,
        studentContext: {
          course: stuCourse,
          semester: student?.semester || 'I',
          subjects: stuSubjects,
        },
      });
    }

    // Teacher, Principal, Admin
    const filter = {};
    if (req.user.role === 'teacher') {
      filter.course = req.user.course.toUpperCase();
    } else if (course && course !== 'ALL') {
      filter.course = String(course).toUpperCase();
    }
    if (semester && semester !== 'ALL') {
      filter.semester = String(semester).toUpperCase();
    }
    if (subject && subject !== 'ALL') {
      filter.subject = String(subject).toUpperCase();
    }

    let materials = await db.studyMaterials.find(filter, { createdAt: -1 });
    if (q) {
      const term = String(q).toLowerCase();
      materials = materials.filter(
        (m) =>
          m.title.toLowerCase().includes(term) ||
          m.subject.toLowerCase().includes(term) ||
          m.originalName.toLowerCase().includes(term)
      );
    }

    const safeMaterials = materials.map(({ fileData, ...rest }) => rest);
    return res.json({ materials: safeMaterials });
  } catch (err) {
    console.error('Load materials error:', err);
    return res.status(500).json({ error: 'Failed to load study materials.' });
  }
});

// POST /api/materials (Teachers, Principal, Admin)
router.post(
  '/',
  authenticateToken,
  requireRole('teacher', 'principal', 'admin'),
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a file (PDF, Image, DOC, PPT, etc.) to upload.' });
      }

      const { title, description, course, semester, subject } = req.body || {};
      const cleanTitle = String(title || req.file.originalname).trim();
      const cleanSubject = String(subject || '').trim().toUpperCase();
      const cleanSemester = String(semester || 'I').trim().toUpperCase();
      const cleanCourse =
        req.user.role === 'teacher'
          ? req.user.course.toUpperCase()
          : String(course || 'BCA').trim().toUpperCase();

      if (!cleanTitle || !cleanSubject) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Title and Subject are required.' });
      }

      const fileData =
        req.file.size <= 12 * 1024 * 1024
          ? fs.readFileSync(req.file.path).toString('base64')
          : '';

      const material = await db.studyMaterials.create({
        title: cleanTitle,
        description: String(description || '').trim(),
        course: cleanCourse,
        semester: cleanSemester,
        subject: cleanSubject,
        fileName: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        fileData,
        uploadedBy: req.user.username,
        uploadedByName: req.user.fullName,
        uploadedByRole: req.user.role,
      });

      const { fileData: _ignored, ...safeMaterial } = material;
      return res.status(201).json({
        message: `"${cleanTitle}" uploaded for ${cleanCourse} Sem ${cleanSemester} (${cleanSubject}).`,
        material: safeMaterial,
      });
    } catch (err) {
      console.error('Upload material error:', err);
      return res.status(500).json({ error: 'Failed to upload study material.' });
    }
  }
);

// GET /api/materials/:id/download
router.get('/:id/download', authenticateToken, async (req, res) => {
  try {
    const material = await db.studyMaterials.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Study material not found.' });

    // Security check: if student, verify it matches their course
    if (req.user.role === 'student') {
      const student = await db.users.findById(req.user.id);
      const stuCourse = (student?.course || req.user.course || '').toUpperCase();
      if (material.course !== stuCourse) {
        return res.status(403).json({ error: 'You can only download materials for your enrolled course.' });
      }
    }

    const filePath = path.join(UPLOAD_DIR, material.fileName);
    if (fs.existsSync(filePath)) {
      if (req.query.inline === 'true') {
        res.setHeader('Content-Type', material.mimeType || 'application/octet-stream');
        res.setHeader('Content-Disposition', `inline; filename="${material.originalName}"`);
        return res.sendFile(filePath);
      }
      return res.download(filePath, material.originalName);
    }

    if (material.fileData) {
      const buf = Buffer.from(material.fileData, 'base64');
      res.setHeader('Content-Type', material.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `${req.query.inline === 'true' ? 'inline' : 'attachment'}; filename="${material.originalName}"`
      );
      return res.send(buf);
    }

    return res.status(404).json({ error: 'File no longer exists on server.' });
  } catch (err) {
    return res.status(500).json({ error: 'Download failed.' });
  }
});

// PUT /api/materials/:id (Edit material title, description, course, semester, subject)
router.put('/:id', authenticateToken, requireRole('teacher', 'principal', 'admin'), async (req, res) => {
  try {
    const material = await db.studyMaterials.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Study material not found.' });

    if (req.user.role === 'teacher' && material.uploadedBy !== req.user.username) {
      return res.status(403).json({ error: 'Teachers can only edit their own uploaded files.' });
    }

    const { title, description, course, semester, subject } = req.body || {};
    const updates = {};
    if (title !== undefined && String(title).trim()) updates.title = String(title).trim();
    if (description !== undefined) updates.description = String(description).trim();
    if (semester !== undefined && String(semester).trim()) updates.semester = String(semester).trim().toUpperCase();
    if (subject !== undefined && String(subject).trim()) updates.subject = String(subject).trim().toUpperCase();
    if (course !== undefined && req.user.role !== 'teacher' && String(course).trim()) {
      updates.course = String(course).trim().toUpperCase();
    }

    const updated = await db.studyMaterials.updateOne({ _id: req.params.id }, updates);
    return res.json({ message: `Updated "${updated.title}".`, material: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update study material.' });
  }
});

// DELETE /api/materials/:id
router.delete('/:id', authenticateToken, requireRole('teacher', 'principal', 'admin'), async (req, res) => {
  try {
    const material = await db.studyMaterials.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Study material not found.' });

    if (req.user.role === 'teacher' && material.uploadedBy !== req.user.username) {
      return res.status(403).json({ error: 'Teachers can only delete their own uploaded files.' });
    }

    const filePath = path.join(UPLOAD_DIR, material.fileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await db.studyMaterials.deleteById(req.params.id);
    return res.json({ message: `Deleted "${material.title}".` });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete study material.' });
  }
});

module.exports = router;
