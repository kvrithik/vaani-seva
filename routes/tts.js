const express = require('express');
const rateLimit = require('express-rate-limit');

const router = express.Router();

const VOICES = {
  en: 'en-IN-NeerjaNeural',
  hi: 'hi-IN-SwaraNeural',
  kn: 'kn-IN-SapnaNeural',
  ta: 'ta-IN-PallaviNeural',
  mixed: 'en-IN-NeerjaNeural'
};

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
});

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'PASTE_YOUR_KEY_HERE' || key === 'your_gemini_api_key_here') {
    return null;
  }
  return key;
}

async function tryGeminiTts(text) {
  const key = getGeminiKey();
  if (!key) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent?key=${key}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text,
            speech_metadata: {
              style: 'Warm, clear, unhurried, helpful tone for rural citizens.'
            }
          }]
        }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Kore'
              }
            }
          }
        }
      })
    });

    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const inlineData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inlineData || !inlineData.data) return null;

    return {
      mimeType: inlineData.mimeType || 'audio/wav',
      buffer: Buffer.from(inlineData.data, 'base64')
    };
  } finally {
    clearTimeout(timer);
  }
}

router.post('/', limiter, async (req, res) => {
  const lang = Object.prototype.hasOwnProperty.call(VOICES, req.body.lang) ? req.body.lang : 'en';
  const text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ code: 'missing', error: 'Nothing to read.' });

  // 1. Try Gemini 3.8 Flash-Lite TTS (Kore voice) when GEMINI_API_KEY is configured
  try {
    const geminiAudio = await tryGeminiTts(text);
    if (geminiAudio) {
      res.setHeader('Content-Type', geminiAudio.mimeType);
      res.setHeader('Cache-Control', 'no-store');
      return res.send(geminiAudio.buffer);
    }
  } catch (err) {
    // Fall through to Edge TTS / browser speechSynthesis
  }

  // 2. Fallback to Edge TTS (no API key required)
  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
    const tts = new MsEdgeTTS();
    await tts.setMetadata(VOICES[lang], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const result = await Promise.resolve(tts.toStream(escapeXml(text), { rate: 0.9 }));
    if (!result || !result.audioStream) throw new Error('No audio stream');
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    result.audioStream.on('error', () => {
      if (!res.headersSent) {
        res.status(503).json({ code: 'tts', error: 'Voice fallback is unavailable.' });
      } else {
        res.end();
      }
    });
    result.audioStream.pipe(res);
  } catch (err) {
    console.error('TTS fallback failed');
    if (!res.headersSent) {
      res.status(503).json({ code: 'tts', error: 'Voice fallback is unavailable.' });
    }
  }
});

module.exports = router;
