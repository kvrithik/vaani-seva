/**
 * Vaani Seva – AI Route (Gemini 2.0 Flash)
 * Two endpoints:
 *   POST /api/ai/intent  – understand home-mic speech, return matched service ID
 *   POST /api/ai/ask     – answer a question about a specific service, return plain text
 */

const express = require('express');
const { loadChecklists } = require('./services');

const router = express.Router();

const GEMINI_MODEL = 'gemini-2.0-flash';

function getGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'PASTE_YOUR_KEY_HERE' || key === 'your_gemini_api_key_here') {
    return null;
  }
  return key;
}

function geminiUrl() {
  const key = getGeminiKey();
  if (!key) return null;
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
}

async function callGemini(prompt) {
  const url = geminiUrl();
  if (!url) throw new Error('GEMINI_API_KEY not set');

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 400,
        topP: 0.9
      }
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err.error && err.error.message) || `Gemini ${res.status}`);
  }

  const data = await res.json();
  return (
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    ''
  ).trim();
}

/**
 * POST /api/ai/intent
 * Body: { query: "...", lang: "kn" }
 * Returns: { serviceId: "caste-certificate" | null, reply: "..." }
 *
 * Understands mixed/native-language speech and matches one of the known services.
 */
router.post('/intent', async (req, res) => {
  try {
    const query = String(req.body.query || '').slice(0, 300);
    const lang = String(req.body.lang || 'en');
    if (!query) return res.status(400).json({ error: 'query required' });

    if (!getGeminiKey()) {
      return res.status(200).json({
        serviceId: null,
        keyMissing: true,
        message: 'GEMINI_API_KEY not set'
      });
    }

    const data = loadChecklists();
    const serviceList = data.services.map(s => ({
      id: s.id,
      en: s.title.en,
      hi: s.title.hi,
      kn: s.title.kn,
      ta: s.title.ta
    }));

    const serviceListText = serviceList
      .map(s => `- id="${s.id}": English="${s.en}", Hindi="${s.hi}", Kannada="${s.kn}", Tamil="${s.ta}"`)
      .join('\n');

    const prompt = `You are Vaani Seva, a voice assistant for rural Indian citizens helping them find government document services.

The user spoke this (may be in English, Hindi, Kannada, Tamil, or mixed language):
"${query}"

Available services:
${serviceListText}

Task: Identify which single service the user is asking about.
- Respond ONLY with the service id (like: caste-certificate) if you find a match.
- If the user is not asking about any specific service, respond with: none
- Do NOT explain. Just output the id or "none".`;

    const result = await callGemini(prompt);
    const cleanId = result.replace(/[^a-z0-9-]/g, '').trim();
    const matched = data.services.find(s => s.id === cleanId) || null;

    return res.json({
      serviceId: matched ? matched.id : null,
      raw: result
    });
  } catch (err) {
    console.error('AI intent error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/ai/ask
 * Body: { serviceId: "caste-certificate", question: "...", lang: "kn" }
 * Returns: { answer: "..." }
 *
 * Answers any question about the given service in the user's language.
 */
router.post('/ask', async (req, res) => {
  try {
    const serviceId = String(req.body.serviceId || '');
    const question = String(req.body.question || '').slice(0, 400);
    const lang = String(req.body.lang || 'en');
    if (!question) return res.status(400).json({ error: 'question required' });

    if (!getGeminiKey()) {
      return res.status(200).json({
        answer: '',
        keyMissing: true,
        message: 'GEMINI_API_KEY not set'
      });
    }

    const data = loadChecklists();
    const service = serviceId ? data.services.find(s => s.id === serviceId) : null;

    // Build context from the service data
    let serviceContext = '';
    if (service) {
      const l = ['en', 'hi', 'kn', 'ta'].includes(lang) ? lang : 'en';
      const title = service.title[l] || service.title.en;
      const summary = service.summary[l] || service.summary.en;
      const eligibility = (service.eligibility?.[l] || service.eligibility?.en || []).join('; ');
      const poi = (service.documents?.poi?.[l] || service.documents?.poi?.en || []).join(', ');
      const poa = (service.documents?.poa?.[l] || service.documents?.poa?.en || []).join(', ');
      const dob = (service.documents?.dob?.[l] || service.documents?.dob?.en || []).join(', ');
      const rules = (service.rules?.[l] || service.rules?.en || []).join('; ');
      const sourceNote = service.source?.note?.[l] || service.source?.note?.en || '';

      serviceContext = `
Service: ${title}
Summary: ${summary}
Eligibility: ${eligibility}
Identity proof (POI) documents: ${poi}
Address proof (POA) documents: ${poa}
Date-of-birth proof (DOB) documents: ${dob}
Important rules: ${rules}
Official note: ${sourceNote}`;
    } else {
      // No specific service – general civic help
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

    const prompt = `You are Vaani Seva, a helpful voice assistant for rural Indian citizens applying for government documents.

${serviceContext}

User question: "${question}"

Instructions:
- ${langInstruction}
- Keep the answer under 3 sentences. It will be read aloud.
- Be direct and practical. If the answer is in the service info above, use that.
- If the question is not related to this service or government documents, politely say you can only help with government document services.
- Never ask the user to enter their Aadhaar or PAN number.`;

    const answer = await callGemini(prompt);
    return res.json({ answer });
  } catch (err) {
    console.error('AI ask error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
