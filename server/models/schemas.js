const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, index: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, sparse: true, index: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['student', 'teacher', 'admin', 'principal'],
      required: true,
      index: true,
    },
    course: { type: String, default: 'BCA', trim: true, uppercase: true, index: true },
    year: { type: String, enum: ['1st Year', '2nd Year', '3rd Year', ''], default: '1st Year' },
    semester: { type: String, default: 'I', trim: true, uppercase: true },
    subjects: [{ type: String, trim: true }],
    mobileNumber: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, course: 1, year: 1 });

const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, trim: true },
    durationYears: { type: Number, default: 3 },
    semesters: { type: [String], default: ['I', 'II', 'III', 'IV', 'V', 'VI'] },
    defaultFee: { type: Number, default: 50000 },
    subjects: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const academicRecordSchema = new mongoose.Schema(
  {
    studentUsername: { type: String, required: true, trim: true, uppercase: true, index: true },
    course: { type: String, required: true, trim: true, uppercase: true, index: true },
    year: { type: String, enum: ['1st Year', '2nd Year', '3rd Year'], default: '1st Year' },
    semester: { type: String, required: true, trim: true, uppercase: true, index: true },
    subjectCode: { type: String, default: '', trim: true, uppercase: true },
    subjectName: { type: String, required: true, trim: true },
    seMarks: { type: Number, default: 0 },
    iaMarks: { type: Number, default: 0 },
    marksObtained: { type: Number, default: 0 },
    maxMarks: { type: Number, default: 100 },
    minMarks: { type: Number, default: 40 },
    grade: { type: String, default: 'C' },
    resultStatus: { type: String, enum: ['Pass', 'Fail'], default: 'Pass' },
    classesAttended: { type: Number, default: 0 },
    totalClasses: { type: Number, default: 0 },
    attendancePct: { type: Number, default: 0 },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

academicRecordSchema.index({ studentUsername: 1, semester: 1 });

const feeRecordSchema = new mongoose.Schema(
  {
    studentUsername: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    course: { type: String, required: true, trim: true, uppercase: true, index: true },
    year: { type: String, enum: ['1st Year', '2nd Year', '3rd Year'], default: '1st Year', index: true },
    totalFee: { type: Number, default: 0 },
    paidFee: { type: Number, default: 0 },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const feePaymentSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    studentUsername: { type: String, required: true, trim: true, uppercase: true, index: true },
    studentName: { type: String, default: '' },
    course: { type: String, required: true, trim: true, uppercase: true, index: true },
    year: { type: String, enum: ['1st Year', '2nd Year', '3rd Year'], default: '1st Year', index: true },
    totalFee: { type: Number, default: 0 },
    previousPaid: { type: Number, default: 0 },
    newPaid: { type: Number, default: 0 },
    amountChange: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },
    paymentMode: { type: String, default: 'UPI' },
    remarks: { type: String, default: '' },
    recordedBy: { type: String, default: '' },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const studyMaterialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    course: { type: String, required: true, trim: true, uppercase: true, index: true },
    semester: { type: String, required: true, trim: true, uppercase: true, index: true },
    subject: { type: String, required: true, trim: true, index: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    fileData: { type: String, default: '' },
    uploadedBy: { type: String, required: true },
    uploadedByName: { type: String, default: '' },
    uploadedByRole: { type: String, enum: ['teacher', 'principal', 'admin'], required: true },
  },
  { timestamps: true }
);

studyMaterialSchema.index({ course: 1, semester: 1, subject: 1 });

const otpTokenSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    used: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = {
  User: mongoose.model('User', userSchema),
  Course: mongoose.model('Course', courseSchema),
  AcademicRecord: mongoose.model('AcademicRecord', academicRecordSchema),
  FeeRecord: mongoose.model('FeeRecord', feeRecordSchema),
  FeePayment: mongoose.model('FeePayment', feePaymentSchema),
  StudyMaterial: mongoose.model('StudyMaterial', studyMaterialSchema),
  OtpToken: mongoose.model('OtpToken', otpTokenSchema),
};
