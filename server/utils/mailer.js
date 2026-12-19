const nodemailer = require('nodemailer');

const COLLEGE_EMAIL = (process.env.COLLEGE_EMAIL || 'pesdegreecollege2026@gmail.com').trim();

async function sendOtpEmail({ toEmail, studentName, username, otp }) {
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();

  if (!smtpPass) {
    console.log(`[OTP-DEV-MODE] From: ${COLLEGE_EMAIL} -> To: ${toEmail} | User: ${username} | OTP: ${otp}`);
    return {
      sent: false,
      previewMode: true,
      from: COLLEGE_EMAIL,
      message: `SMTP_PASS not set in server/.env yet. Preview OTP generated for ${toEmail}.`,
    };
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: COLLEGE_EMAIL,
      pass: smtpPass,
    },
  });

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #0b3c78, #1e40af); color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">PES Degree College Portal</h2>
        <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Password Reset Verification</p>
      </div>
      <div style="padding: 24px; color: #0f172a; background: #ffffff;">
        <p style="margin-top: 0;">Hello <strong>${studentName || username}</strong> (${username}),</p>
        <p>We received a request to reset your PES College Portal password. Use the 6-digit OTP below to complete your password reset:</p>
        <div style="margin: 20px 0; text-align: center; background: #f1f5f9; border: 1px dashed #94a3b8; border-radius: 10px; padding: 16px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #0b3c78;">${otp}</span>
        </div>
        <p style="font-size: 13px; color: #475569;">This OTP is valid for <strong>10 minutes</strong>. Do not share this code with anyone.</p>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">Sent automatically by PES Degree College (${COLLEGE_EMAIL})</p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"PES Degree College" <${COLLEGE_EMAIL}>`,
    to: toEmail,
    subject: `PES College Portal — Password Reset OTP (${otp})`,
    html,
  });

  return {
    sent: true,
    previewMode: false,
    from: COLLEGE_EMAIL,
    message: `OTP sent from ${COLLEGE_EMAIL} to your registered email.`,
  };
}

function maskEmail(email) {
  const parts = String(email || '').split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(3, local.length - 2))}@${domain}`;
}

module.exports = { sendOtpEmail, maskEmail, COLLEGE_EMAIL };
