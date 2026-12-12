/**
 * Vaani Seva – AI Route (Gemini -> Groq -> Local JSON Fallback)
 * Two endpoints:
 *   POST /api/ai/intent  – understand home-mic speech, return matched service ID
 *   POST /api/ai/ask     – answer a question about a specific service, return plain text
 */

const express = require('express');
const { loadChecklists } = require('./services');
const {
  runWithFallback,
  findLocalService,
  buildLocalAskAnswer
} = require('../services/aiProvider');

const router = express.Router();

function extractServiceFromText(text, services = []) {
  const raw = String(text || '').toLowerCase().trim();
  if (!raw || raw === 'none') return null;

  const cleanId = raw.replace(/[^a-z0-9-]/g, '').trim();
  const exact = services.find(s => s.id === cleanId);
  if (exact) return exact;

  // Fallback: find any valid service id mentioned anywhere in the model response (longest id first)
  const sorted = [...services].sort((a, b) => b.id.length - a.id.length);
  for (const s of sorted) {
    const escaped = s.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9-])${escaped}([^a-z0-9-]|$)`, 'i').test(raw)) {
      return s;
    }
  }
  return null;
}

/**
 * POST /api/ai/intent
 * Body: { query: "...", alternatives?: ["..."], lang: "kn" }
 * Returns: { serviceId: "caste-certificate" | null, raw: "...", provider: "gemini" | "groq" | "local-fallback" }
 */
router.post('/intent', async (req, res) => {
  try {
    const query = String(req.body.query || '').slice(0, 300).trim();
    if (!query) return res.status(400).json({ error: 'query required' });

    const alternatives = Array.isArray(req.body.alternatives)
      ? req.body.alternatives.map(a => String(a || '').slice(0, 300).trim()).filter(Boolean).slice(0, 4)
      : [];

    const data = loadChecklists();
    const serviceListText = data.services
      .map(s => {
        const kws = Array.isArray(s.keywords) ? s.keywords.slice(0, 8).join(', ') : '';
        return `- id="${s.id}": English="${s.title.en}", Hindi="${s.title.hi}", Kannada="${s.title.kn}", Tamil="${s.title.ta}"${kws ? `, Keywords="${kws}"` : ''}`;
      })
      .join('\n');

    const systemPrompt = `You are Vaani Seva, a voice assistant for rural Indian citizens helping them find government document services.

Available services:
${serviceListText}

Task: Identify which single service the user is asking about.
- The speech transcript comes from browser voice recognition and may contain phonetic spellings, Hindi/Kannada/Tamil transliterations of English words (like "इनकम सर्टिफिकेट", "ಇನ್ಕಮ್", "காஸ்ட்"), or minor speech recognition errors (like "pen card" for "pan card", "other card" for "aadhaar card", "water id" for "voter id").
- Respond ONLY with the exact service id (for example: caste-certificate) if you find a match.
- If the user is not asking about any specific service, respond with: none
- Do NOT explain. Just output the id or "none".`;

    const altNote = alternatives.length > 0
      ? `\nAlternative speech recognition hypotheses: ${alternatives.map(a => `"${a}"`).join(', ')}`
      : '';
    const userPrompt = `The user spoke this (may be in English, Hindi, Kannada, Tamil, or mixed language):\n"${query}"${altNote}`;

    const findAcrossCandidates = () => {
      for (const candidate of [query, ...alternatives]) {
        const localMatch = findLocalService(candidate, data.services);
        if (localMatch) return localMatch;
      }
      return null;
    };

    const result = await runWithFallback({
      systemPrompt,
      userPrompt,
      temperature: 0,
      localFallbackFn: () => {
        const localMatch = findAcrossCandidates();
        return localMatch ? localMatch.id : 'none';
      }
    });

    let matched = extractServiceFromText(result.text, data.services);
    if (!matched) {
      matched = findAcrossCandidates();
    }

    return res.json({
      serviceId: matched ? matched.id : null,
      raw: result.text,
      provider: result.provider
    });
  } catch (err) {
    console.error('AI intent error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/ai/ask
 * Body: { serviceId: "caste-certificate", question: "...", lang: "kn" }
 * Returns: { answer: "...", provider: "gemini" | "groq" | "local-fallback" }
 */
router.post('/ask', async (req, res) => {
  try {
    const serviceId = String(req.body.serviceId || '');
    const question = String(req.body.question || '').slice(0, 400).trim();
    const lang = String(req.body.lang || 'en');
    if (!question) return res.status(400).json({ error: 'question required' });

    const data = loadChecklists();
    const service = serviceId ? data.services.find(s => s.id === serviceId) : null;

    let serviceContext = '';
    if (service) {
      const l = ['en', 'hi', 'kn', 'ta'].includes(lang) ? lang : 'en';
      const title = service.title[l] || service.title.en;
      const summary = service.summary[l] || service.summary.en;
      const fee = service.officialFee?.[l] || service.officialFee?.en || '';
      const time = service.processingTime?.[l] || service.processingTime?.en || '';
      const mode = service.applicationMode?.[l] || service.applicationMode?.en || '';
      const eligibility = (service.eligibility?.[l] || service.eligibility?.en || []).join('; ');
      const poi = (service.documents?.poi?.[l] || service.documents?.poi?.en || []).join(', ');
      const poa = (service.documents?.poa?.[l] || service.documents?.poa?.en || []).join(', ');
      const dob = (service.documents?.dob?.[l] || service.documents?.dob?.en || []).join(', ');
      const rules = (service.govtInstructions?.[l] || service.govtInstructions?.en || service.rules?.[l] || service.rules?.en || []).join('; ');
      const sourceNote = service.officialSource?.authorityName?.[l] || service.source?.note?.[l] || service.source?.note?.en || '';

      serviceContext = `
Service: ${title}
Summary: ${summary}
Official Fee: ${fee}
Processing Time: ${time}
Application Mode: ${mode}
Eligibility: ${eligibility}
Identity proof (POI) documents: ${poi}
Address proof (POA) documents: ${poa}
Date-of-birth proof (DOB) documents: ${dob}
Important rules: ${rules}
Official authority: ${sourceNote}`;
    } else {
      const allTitles = data.services.map(s => s.title.en).join(', ');
      serviceContext = `Vaani Seva helps with these services: ${allTitles}`;
    }

    const langInstruction = {
      kn: 'Reply in simple Kannada (ಕನ್ನಡ). Use everyday village-level words, not formal.',
      ta: 'Reply in simple Tamil (தமிழ்). Use everyday words a rural person would understand.',
      hi: 'Hindi mein jawab do. Seedhe, aasaan shabd use karo jaise gaon mein baat karte hain.',
      mixed: 'Reply in simple Hindi mixed with English if needed. Keep it very short and clear.',
      en: 'Reply in simple English. Short sentences. Avoid jargon.'
    }[lang] || 'Reply in simple English.';

    const systemPrompt = `You are Vaani Seva, a helpful voice assistant for rural Indian citizens applying for government documents.

${serviceContext}

Instructions:
- ${langInstruction}
- Keep the answer under 3 sentences. It will be read aloud.
- Be direct and practical. If the answer is in the service info above, use that.
- If the question is not related to this service or government documents, politely say you can only help with government document services.
- Never ask the user to enter their Aadhaar or PAN number.`;

    const userPrompt = `User question: "${question}"`;

    const result = await runWithFallback({
      systemPrompt,
      userPrompt,
      localFallbackFn: () => buildLocalAskAnswer({
        service,
        question,
        lang,
        services: data.services
      })
    });

    return res.json({
      answer: result.text,
      provider: result.provider
    });
  } catch (err) {
    console.error('AI ask error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

router.extractServiceFromText = extractServiceFromText;
module.exports = router;
