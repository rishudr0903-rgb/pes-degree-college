const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'pes_college_portal_super_secret_key_2026_change_me';

function signToken(user) {
  return jwt.sign(
    {
      id: user._id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      course: user.course,
      year: user.year || '',
      semester: user.semester || '',
      subjects: user.subjects || [],
    },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token && req.query && req.query.token) {
    token = String(req.query.token).trim();
  }
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role.' });
    }
    return next();
  };
}

module.exports = { signToken, authenticateToken, requireRole };
