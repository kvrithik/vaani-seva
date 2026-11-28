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

router.post('/', limiter, async (req, res) => {
  const lang = Object.prototype.hasOwnProperty.call(VOICES, req.body.lang) ? req.body.lang : 'en';
  const text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ code: 'missing', error: 'Nothing to read.' });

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
