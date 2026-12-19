const express = require('express');
const { db } = require('../db/store');
const { semesterToYear } = require('../db/seedData');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();
const YEARS = ['1st Year', '2nd Year', '3rd Year'];

// GET /api/fees
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'student') {
      const usn = req.user.username.toUpperCase();
      const record = await db.feeRecords.findOne({ studentUsername: usn });
      const payments = await db.feePayments.find({ studentUsername: usn }, { recordedAt: -1 });
      return res.json({ record, payments });
    }

    if (req.user.role !== 'admin' && req.user.role !== 'principal') {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const { year, course, q } = req.query;
    const allRecords = await db.feeRecords.find({}, { updatedAt: -1 });
    const allPayments = await db.feePayments.find({}, { recordedAt: -1 });

    // Compute year-wise summary across all records
    const yearSummary = {};
    for (const yr of YEARS) {
      const yrRecs = allRecords.filter((r) => (r.year || '1st Year') === yr);
      const yrPays = allPayments.filter((p) => (p.year || '1st Year') === yr);
      const totalFee = yrRecs.reduce((acc, r) => acc + Number(r.totalFee || 0), 0);
      const paidFee = yrRecs.reduce((acc, r) => acc + Number(r.paidFee || 0), 0);
      yearSummary[yr] = {
        year: yr,
        studentCount: yrRecs.length,
        paymentCount: yrPays.length,
        totalFee,
        paidFee,
        pendingFee: Math.max(0, totalFee - paidFee),
      };
    }

    const applyFilter = (list, isPayment) =>
      list.filter((item) => {
        if (year && year !== 'ALL' && (item.year || '1st Year') !== year) return false;
        if (course && course !== 'ALL' && item.course !== String(course).toUpperCase()) return false;
        if (q) {
          const term = String(q).toLowerCase();
          const matchUsn = String(item.studentUsername || '').toLowerCase().includes(term);
          const matchName = String(item.studentName || '').toLowerCase().includes(term);
          const matchRcpt = isPayment && String(item.receiptNo || '').toLowerCase().includes(term);
          if (!matchUsn && !matchName && !matchRcpt) return false;
        }
        return true;
      });

    return res.json({
      records: applyFilter(allRecords, false),
      payments: applyFilter(allPayments, true),
      yearSummary,
    });
  } catch (err) {
    console.error('Load fees error:', err);
    return res.status(500).json({ error: 'Failed to load fee records.' });
  }
});

// POST /api/fees (Admin or Principal: record or update fee + create ledger receipt)
router.post('/', authenticateToken, requireRole('admin', 'principal'), async (req, res) => {
  try {
    const { studentUsername, totalFee, paidFee, year, paymentMode, remarks } = req.body || {};
    const cleanUsn = String(studentUsername || '').trim().toUpperCase();
    const total = Number(totalFee);
    const paid = Number(paidFee);

    if (!cleanUsn || isNaN(total) || total < 0 || isNaN(paid) || paid < 0 || paid > total) {
      return res.status(400).json({
        error: 'Enter valid Student USN, Total Fee (>= 0), and Paid Fee (0 to Total Fee).',
      });
    }

    const student = await db.users.findOne({
      username: { $regex: `^${cleanUsn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      role: 'student',
    });

    if (!student) {
      return res.status(404).json({ error: `Student "${cleanUsn}" not found.` });
    }

    const resolvedYear = YEARS.includes(year)
      ? year
      : student.year || semesterToYear(student.semester || 'I');

    const existingFee = await db.feeRecords.findOne({ studentUsername: student.username.toUpperCase() });
    const previousPaid = existingFee ? Number(existingFee.paidFee || 0) : 0;
    const amountChange = paid - previousPaid;
    const balanceAfter = Math.max(0, total - paid);

    const record = await db.feeRecords.upsertOne(
      { studentUsername: student.username.toUpperCase() },
      {
        studentUsername: student.username.toUpperCase(),
        course: student.course || 'BCA',
        year: resolvedYear,
        totalFee: total,
        paidFee: paid,
        updatedBy: req.user.username,
      }
    );

    const now = new Date();
    const stamp = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    const suffix = student.username.slice(-4).toUpperCase();
    const receiptNo = `RCPT-${stamp}-${suffix}`;

    const payment = await db.feePayments.create({
      receiptNo,
      studentUsername: student.username.toUpperCase(),
      studentName: student.fullName,
      course: student.course || 'BCA',
      year: resolvedYear,
      totalFee: total,
      previousPaid,
      newPaid: paid,
      amountChange,
      balanceAfter,
      paymentMode: paymentMode || 'UPI',
      remarks: String(remarks || '').trim(),
      recordedBy: req.user.username,
      recordedAt: now.toISOString(),
    });

    return res.status(201).json({
      message: `Fee saved for ${student.username} (${resolvedYear}). Receipt: ${receiptNo}`,
      record,
      payment,
    });
  } catch (err) {
    console.error('Save fee error:', err);
    return res.status(500).json({ error: 'Failed to save fee record.' });
  }
});

// DELETE /api/fees/history/:id (Admin only)
router.delete('/history/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const removed = await db.feePayments.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Payment history entry not found.' });
    return res.json({ message: `Deleted receipt ${removed.receiptNo}.` });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete history entry.' });
  }
});

module.exports = router;
