const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const authRoutes       = require('./routes/auth.routes');
const taskRoutes       = require('./routes/task.routes');
const userRoutes       = require('./routes/user.routes');
const attachmentRoutes = require('./routes/attachment.routes');
const subtaskRoutes    = require('./routes/subtask.routes');
const aiRoutes         = require('./routes/ai.routes');
const skillRoutes      = require('./routes/skill.routes');
const focusRoutes      = require('./routes/focus.routes');
const financeRoutes    = require('./routes/finance.routes');
const habitRoutes      = require('./routes/habit.routes');
const gymRoutes        = require('./routes/gym.routes');
const cognitiveRoutes  = require('./routes/cognitive.routes');
const routineRoutes    = require('./routes/routine.routes');
const trainingRoutes   = require('./routes/training.routes');
const englishRoutes    = require('./routes/english.routes');
const { errorHandler } = require('./middlewares/error.middleware');

const app = express();

// Don't advertise the framework on a public URL
app.disable('x-powered-by');

// CORS — allowed origins
// • Any http://localhost:* port is allowed (Vite dev server can use 5173, 5174, 5175, …)
// • Explicit production domains are whitelisted by exact match
// • CLIENT_URL may hold several comma-separated origins (production + preview)
const PRODUCTION_ORIGINS = [
  'https://action-psi-opal.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
];

// Exact host match: a prefix check would also accept http://localhost.evil.com
const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header = server-to-server / curl / Postman — allow
      if (!origin) return callback(null, true);

      if (LOCALHOST_ORIGIN.test(origin)) return callback(null, true);
      if (PRODUCTION_ORIGINS.includes(origin)) return callback(null, true);

      // Deny without throwing: the request gets no CORS headers instead of a
      // misleading 500 from the error handler, and the log names the origin.
      console.warn(`[CORS] blocked origin: ${origin}`);
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'TaskFlow API is running 🚀' });
});

// API Routes
app.use('/api/auth',  authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/user',  userRoutes);
app.use('/api',       attachmentRoutes);
app.use('/api',       subtaskRoutes);
app.use('/api/ai',    aiRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/focus',   focusRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/habits',  habitRoutes);
app.use('/api/gym',       gymRoutes);
app.use('/api/cognitive', cognitiveRoutes);
app.use('/api/routine',   routineRoutes);
app.use('/api/training',  trainingRoutes);
app.use('/api/english',   englishRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found.` });
});

// Centralized error handler (must be last)
app.use(errorHandler);

module.exports = app;
