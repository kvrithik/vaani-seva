require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const serviceRoutes = require('./routes/services');
const ttsRoutes = require('./routes/tts');
const aiRoutes = require('./routes/ai');
const centersRoutes = require('./routes/centers');
const { loadChecklists } = require('./routes/services');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      styleSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'https://generativelanguage.googleapis.com'],
      mediaSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: null
    }
  }
}));

app.use(express.json({ limit: '120kb' }));

function hasSensitiveNumber(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value || '');
  // Normalize hyphens/spaces before checking for Aadhaar-like 12-digit number
  const normalized = text.replace(/[-\s]/g, '');
  return /\d{12}/.test(normalized) && /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(text)
    || /[A-Za-z]{5}\d{4}[A-Za-z]/.test(text);
}

app.use('/api', (req, res, next) => {
  if (req.body && Object.keys(req.body).length) {
    // Exclude valid image Data URLs from numeric pattern scanning so base64 bytes do not trigger false positives
    const bodyToScan = typeof req.body.avatarUrl === 'string' && req.body.avatarUrl.startsWith('data:image/')
      ? { ...req.body, avatarUrl: undefined }
      : req.body;
    if (hasSensitiveNumber(bodyToScan)) {
      return res.status(400).json({
        code: 'sensitive-id',
        error: 'Do not enter an Aadhaar number or PAN. Say only the service name.'
      });
    }
  }
  return next();
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/signup', authLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/tts', ttsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/centers', centersRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ code: 'missing', error: 'Not found' });
});

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: 0 }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'invalid', error: 'Could not read that request.' });
  }
  console.error('Request failed');
  return res.status(500).json({ code: 'generic', error: 'Something went wrong. Please try again.' });
});

try {
  loadChecklists();
} catch (err) {
  console.error('Could not read data/checklists.json');
  process.exit(1);
}

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vaani_seva';
const net = require('net');

(function checkMongo() {
  const socket = new net.Socket();
  socket.setTimeout(600);
  const fallback = () => {
    socket.destroy();
    console.log('MongoDB is not running locally. Using resilient local JSON storage for user accounts & history.');
  };
  socket.on('connect', () => {
    socket.destroy();
    mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 }).then(() => {
      console.log('MongoDB connected successfully.');
    }).catch(fallback);
  });
  socket.on('timeout', fallback);
  socket.on('error', fallback);
  try {
    socket.connect(27017, '127.0.0.1');
  } catch (e) {
    fallback();
  }
})();

app.listen(PORT, () => {
  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET is not set. Using a development secret. Set one in .env before sharing this app.');
  }
  console.log('Vaani Seva listening on http://localhost:' + PORT);
});
