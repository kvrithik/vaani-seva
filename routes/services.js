const express = require('express');
const fs = require('fs');
const path = require('path');
const { requireAuth, LANGS } = require('./auth');

const router = express.Router();
const dataPath = path.join(__dirname, '..', 'data', 'checklists.json');
let cache = null;

function loadChecklists() {
  if (!cache) {
    const parsed = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    if (!Array.isArray(parsed.services) || !Array.isArray(parsed.categories)) {
      throw new Error('checklists.json is missing services or categories');
    }
    cache = parsed;
  }
  return cache;
}

router.get('/', (req, res) => {
  res.json(loadChecklists());
});

router.post('/history', requireAuth, async (req, res, next) => {
  try {
    const serviceId = String(req.body.serviceId || '');
    const actionType = String(req.body.actionType || '');
    const languageUsed = LANGS.includes(req.body.languageUsed) ? req.body.languageUsed : 'en';
    if (!['view', 'voice', 'search'].includes(actionType)) {
      return res.status(400).json({ code: 'invalid', error: 'Unknown action.' });
    }
    const service = loadChecklists().services.find((item) => item.id === serviceId);
    if (!service) return res.status(404).json({ code: 'missing', error: 'Unknown service.' });
    const titleLang = languageUsed === 'mixed' ? 'en' : languageUsed;
    req.user.searchHistory.push({
      serviceId: service.id,
      serviceTitle: service.title[titleLang] || service.title.en,
      actionType,
      languageUsed,
      searchedAt: new Date()
    });
    if (req.user.searchHistory.length > 25) {
      req.user.searchHistory = req.user.searchHistory.slice(-25);
      req.user.markModified('searchHistory');
    }
    await req.user.save();
    return res.status(201).json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.loadChecklists = loadChecklists;
