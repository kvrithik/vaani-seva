const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const storage = require('../models/storage');

const router = express.Router();
const LANGS = ['en', 'hi', 'kn', 'ta', 'mixed'];

function secret() {
  return process.env.JWT_SECRET || 'dev-only-change-me';
}

function dbReady() {
  const mongoose = require('mongoose');
  return mongoose.connection.readyState === 1;
}

function normalizeAccount(raw) {
  const compact = String(raw || '').trim().replace(/[\s-]/g, '');
  const local = compact.startsWith('+91') ? compact.slice(3) : compact;
  if (/^\d{12}$/.test(local) || /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(local)) {
    return { ok: false, code: 'sensitive-id' };
  }
  if (/^[6-9]\d{9}$/.test(local)) return { ok: true, value: local };
  const email = String(raw || '').trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120) {
    return { ok: true, value: email };
  }
  return { ok: false, code: 'invalid-account' };
}

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, secret(), { expiresIn: '30d' });
}

function publicUser(user) {
  const searchHistory = [...(user.searchHistory || [])]
    .reverse()
    .slice(0, 25)
    .map((item) => ({
      serviceId: item.serviceId,
      serviceTitle: item.serviceTitle,
      actionType: item.actionType,
      languageUsed: item.languageUsed,
      searchedAt: item.searchedAt
    }));
  return {
    id: user.id || user._id,
    name: user.name,
    emailOrPhone: user.emailOrPhone,
    preferredLanguage: user.preferredLanguage || 'mixed',
    avatarUrl: user.avatarUrl || '',
    searchHistory
  };
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return res.status(401).json({ code: 'auth', error: 'Please sign in.' });
  try {
    const payload = jwt.verify(token, secret());
    const user = await storage.findUserById(payload.sub);
    if (!user) return res.status(401).json({ code: 'auth', error: 'Please sign in again.' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ code: 'auth', error: 'Please sign in again.' });
  }
}

router.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
    const password = String(req.body.password || '');
    const preferredLanguage = LANGS.includes(req.body.preferredLanguage) ? req.body.preferredLanguage : 'mixed';
    if (!name || !String(req.body.emailOrPhone || '').trim() || !password) {
      return res.status(400).json({
        code: 'missing',
        error: 'Please fill in your name, email or mobile, and password.'
      });
    }
    if (!/^[\p{L}. '\u2019-]{2,60}$/u.test(name)) {
      return res.status(400).json({ code: 'invalid-name', error: 'Enter your name using letters only.' });
    }
    const account = normalizeAccount(req.body.emailOrPhone);
    if (!account.ok) {
      return res.status(400).json({
        code: account.code,
        error: account.code === 'sensitive-id'
          ? 'Use your email or 10-digit mobile. Do not enter Aadhaar or PAN.'
          : 'Enter a valid email or 10-digit mobile number.'
      });
    }
    if (password.length < 6 || password.length > 72) {
      return res.status(400).json({ code: 'weak-password', error: 'Use a password of at least 6 characters.' });
    }
    const existing = await storage.findUserByAccount(account.value);
    if (existing) {
      return res.status(409).json({
        code: 'exists',
        error: 'An account with this email or mobile already exists. Sign in instead.'
      });
    }
    const user = await storage.createUser({
      name,
      emailOrPhone: account.value,
      passwordHash: await bcrypt.hash(password, 10),
      preferredLanguage
    });
    return res.status(201).json({ token: signToken(user.id || user._id), user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const account = normalizeAccount(req.body.emailOrPhone);
    const password = String(req.body.password || '');
    if (!account.ok || !password) {
      return res.status(401).json({ code: 'bad-login', error: 'That account or password does not match.' });
    }
    const user = await storage.findUserByAccount(account.value);
    const match = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !match) {
      return res.status(401).json({ code: 'bad-login', error: 'That account or password does not match.' });
    }
    return res.json({ token: signToken(user.id || user._id), user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/language', requireAuth, async (req, res, next) => {
  try {
    const preferredLanguage = req.body.preferredLanguage;
    if (!LANGS.includes(preferredLanguage)) {
      return res.status(400).json({
        code: 'invalid-language',
        error: 'Choose Kannada, Tamil, Hindi, English, or mixed.'
      });
    }
    req.user.preferredLanguage = preferredLanguage;
    await req.user.save();
    return res.json({ user: publicUser(req.user) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const hasName = Object.prototype.hasOwnProperty.call(req.body || {}, 'name');
    const hasAvatar = Object.prototype.hasOwnProperty.call(req.body || {}, 'avatarUrl');

    if (!hasName && !hasAvatar) {
      return res.status(400).json({
        code: 'missing',
        error: 'Provide a display name or avatar to update.'
      });
    }

    if (hasName) {
      const cleanName = String(req.body.name || '').trim().replace(/\s+/g, ' ');
      if (!cleanName || cleanName.length > 40) {
        return res.status(400).json({
          code: 'invalid-name',
          error: 'Display name must be between 1 and 40 characters.'
        });
      }
      req.user.name = cleanName;
    }

    if (hasAvatar) {
      const avatar = req.body.avatarUrl;
      if (avatar === '' || avatar === null) {
        req.user.avatarUrl = '';
      } else if (
        typeof avatar === 'string' &&
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar) &&
        avatar.length <= 100000
      ) {
        req.user.avatarUrl = avatar;
      } else {
        return res.status(400).json({
          code: 'invalid-avatar',
          error: 'Invalid profile photo format or size.'
        });
      }
    }

    await req.user.save();
    return res.json({ user: publicUser(req.user) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/history/:id', requireAuth, async (req, res, next) => {
  try {
    const targetId = decodeURIComponent(req.params.id || '');
    const targetTs = req.query.searchedAt ? String(req.query.searchedAt) : '';
    const history = Array.isArray(req.user.searchHistory) ? req.user.searchHistory : [];

    if (targetTs) {
      const targetMs = new Date(targetTs).getTime();
      let removed = false;
      req.user.searchHistory = history.filter((item) => {
        if (!removed && item.serviceId === targetId) {
          const itemMs = new Date(item.searchedAt).getTime();
          if (
            (!Number.isNaN(targetMs) && itemMs === targetMs) ||
            String(item.searchedAt) === targetTs
          ) {
            removed = true;
            return false;
          }
        }
        return true;
      });
    } else {
      req.user.searchHistory = history.filter((item) => item.serviceId !== targetId);
    }

    req.user.markModified('searchHistory');
    await req.user.save();
    const updated = publicUser(req.user);
    return res.json({ user: updated, searchHistory: updated.searchHistory });
  } catch (err) {
    return next(err);
  }
});

router.delete('/history', requireAuth, async (req, res, next) => {
  try {
    req.user.searchHistory = [];
    req.user.markModified('searchHistory');
    await req.user.save();
    const updated = publicUser(req.user);
    return res.json({ user: updated, searchHistory: [] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.requireAuth = requireAuth;
module.exports.LANGS = LANGS;
