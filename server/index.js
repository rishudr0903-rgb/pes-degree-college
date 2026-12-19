require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { initDatabase, getDbMode, getDbError } = require('./db/store');

const authRoutes = require('./routes/auth');
const courseRoutes = require('./routes/courses');
const userRoutes = require('./routes/users');
const academicRoutes = require('./routes/academics');
const feeRoutes = require('./routes/fees');
const materialRoutes = require('./routes/materials');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Security & Performance Middleware (tuned for 2000+ concurrent users on campus Wi-Fi)
app.use(
  helmet({
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: false,
  })
);
app.use(compression());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? [process.env.CLIENT_ORIGIN, 'http://localhost:5173'] : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// High-capacity rate limiter (supports 2000+ students sharing campus IP)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Ensure DB is initialized (especially in Vercel serverless mode)
app.use(async (req, res, next) => {
  try {
    await initDatabase();
    next();
  } catch (err) {
    next(err);
  }
});

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'PES College Portal API',
    dbMode: getDbMode(),
    dbError: getDbError() || undefined,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/users', userRoutes);
app.use('/api/academics', academicRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/materials', materialRoutes);

// Serve built React SPA in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API endpoint not found.' });
    }
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler so unexpected errors never crash the server
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

if (require.main === module) {
  initDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`PES College Portal Server running on http://localhost:${PORT} [${getDbMode()}]`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = app;
