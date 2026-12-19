import React, { useState } from 'react';
import { GraduationCap, Shield, BookOpen, UserCheck, Mail, KeyRound, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { apiFetch, setToken } from '../api';

const ROLE_CONFIG = {
  student: { label: 'Student', heading: 'Student Login', icon: GraduationCap, showCourse: true, placeholder: 'e.g. U21ME24S0015 or BCOM001' },
  teacher: { label: 'Teachers', heading: 'Teachers Login', icon: BookOpen, showCourse: true, placeholder: 'e.g. teacher01' },
  principal: { label: 'Principal', heading: 'Principal Login', icon: UserCheck, showCourse: false, placeholder: 'e.g. principal001' },
  admin: { label: 'Admin', heading: 'Admin Login', icon: Shield, showCourse: false, placeholder: 'e.g. admin01' },
};

export default function LoginView({ courses, onLoginSuccess, notify }) {
  const [role, setRole] = useState('student');
  const [course, setCourse] = useState(courses[0]?.code || 'BCA');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Forgot password state
  const [forgotMode, setForgotMode] = useState(false);
  const [otpStep, setOtpStep] = useState(1); // 1 = request OTP, 2 = verify & reset
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpInfo, setOtpInfo] = useState(null);

  const cfg = ROLE_CONFIG[role];

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username,
          password,
          role,
          course: cfg.showCourse ? course : undefined,
        }),
      });
      setToken(data.token);
      notify(`Welcome back, ${data.user.fullName}!`, 'success');
      onLoginSuccess(data.user);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestOtp(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch('/auth/forgot-password/request-otp', {
        method: 'POST',
        body: JSON.stringify({ username, role }),
      });
      setOtpInfo(data);
      setOtpStep(2);
      notify(data.message, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch('/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({ username, otp, newPassword }),
      });
      notify(data.message, 'success');
      setForgotMode(false);
      setOtpStep(1);
      setOtp('');
      setNewPassword('');
      setOtpInfo(null);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#0b3c78' }}>
          PES Degree College Portal
        </h1>
        <p style={{ margin: '4px 0 0', color: '#475569', fontSize: 14 }}>
          Empowering Education · Unified Student, Faculty &amp; Administration Portal
        </p>
      </div>

      <div className="login-shell">
        <div className="login-sidebar">
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', opacity: 0.75, padding: '0 6px 6px' }}>
            Select Portal
          </div>
          {Object.entries(ROLE_CONFIG).map(([key, item]) => {
            const Icon = item.icon;
            return (
              <button
                key={key}
                type="button"
                className={`login-role-btn ${role === key ? 'active' : ''}`}
                onClick={() => {
                  setRole(key);
                  setForgotMode(false);
                }}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="login-main">
          {!forgotMode ? (
            <>
              <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{cfg.heading}</h2>
              <p style={{ margin: '0 0 18px', fontSize: 13, color: '#64748b' }}>
                Sign in with your college credentials. No page reloads.
              </p>

              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {cfg.showCourse && (
                  <div className="form-group">
                    <label>Course / Department</label>
                    <select
                      className="form-control"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                    >
                      {courses.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label>{role === 'student' ? 'Username / USN' : 'Username'}</label>
                  <input
                    className="form-control"
                    type="text"
                    placeholder={cfg.placeholder}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      className="form-control"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ paddingRight: 40 }}
                      required
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'flex',
                        padding: 2,
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 4 }}>
                  {loading ? 'Signing in...' : `Login to ${cfg.label} Portal`}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setForgotMode(true);
                      setOtpStep(1);
                    }}
                  >
                    <Mail size={14} /> Forgot Password (Email OTP)
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setForgotMode(false)}
                style={{ marginBottom: 14 }}
              >
                <ArrowLeft size={14} /> Back to Login
              </button>

              <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>
                <KeyRound size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Reset Password via College Email OTP
              </h2>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b' }}>
                OTP is sent automatically from <strong>pesdegreecollege2026@gmail.com</strong> to your registered email.
              </p>

              {otpStep === 1 ? (
                <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-group">
                    <label>Username / USN ({cfg.label})</label>
                    <input
                      className="form-control"
                      type="text"
                      placeholder={cfg.placeholder}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Sending OTP...' : 'Send 6-Digit OTP to Registered Email'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {otpInfo && (
                    <div
                      style={{
                        padding: '10px 12px',
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: 8,
                        fontSize: 13,
                        color: '#1e3a8a',
                      }}
                    >
                      <div>
                        Sent from <strong>{otpInfo.fromEmail}</strong> to <strong>{otpInfo.maskedEmail}</strong>
                      </div>
                      {otpInfo.previewMode && otpInfo.previewOtp && (
                        <div style={{ marginTop: 4 }}>
                          <strong>Local Preview OTP:</strong> <code>{otpInfo.previewOtp}</code> (Set{' '}
                          <code>SMTP_PASS</code> in <code>server/.env</code> for live Gmail delivery)
                        </div>
                      )}
                    </div>
                  )}

                  <div className="form-group">
                    <label>6-Digit OTP</label>
                    <input
                      className="form-control"
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>New Password (min 6 chars)</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        className="form-control"
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder="Enter new password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        style={{ paddingRight: 40 }}
                        required
                      />
                      <button
                        type="button"
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        style={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#64748b',
                          display: 'flex',
                          padding: 2,
                        }}
                      >
                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary" disabled={loading}>
                      {loading ? 'Verifying...' : 'Verify OTP & Update Password'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setOtpStep(1)}
                    >
                      Resend OTP
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
