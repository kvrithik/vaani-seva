/**
 * Vaani Seva – AI Provider Fallback Chain
 * Order: Gemini (Primary, 10s timeout) -> Groq (Secondary, 10s timeout) -> Local JSON (Tertiary)
 */

'use strict';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_TIMEOUT_MS = 10000;

const PLACEHOLDER_KEYS = new Set([
  'PASTE_YOUR_KEY_HERE',
  'your_gemini_api_key_here',
  'your_groq_api_key_here'
]);

function getApiKey(envName) {
  const key = (process.env[envName] || '').trim();
  if (!key || PLACEHOLDER_KEYS.has(key)) {
    return null;
  }
  return key;
}

function getGeminiModel() {
  return (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
}

function getGroqModel() {
  return (process.env.GROQ_MODEL || '').trim() || DEFAULT_GROQ_MODEL;
}

function sanitizeErrorMessage(message) {
  return String(message || '').replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
}

async function extractHttpErrorMessage(res, providerName) {
  const rawText = typeof res.text === 'function'
    ? await res.text().catch(() => '')
    : '';
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      const msg = parsed?.error?.message || parsed?.message || rawText;
      return sanitizeErrorMessage(msg);
    } catch (_) {
      return sanitizeErrorMessage(rawText.slice(0, 300));
    }
  }
  if (typeof res.json === 'function') {
    const parsed = await res.json().catch(() => ({}));
    if (parsed?.error?.message || parsed?.message) {
      return sanitizeErrorMessage(parsed?.error?.message || parsed?.message);
    }
  }
  return `${providerName} HTTP ${res.status}`;
}

async function fetchWithTimeout(url, options, timeoutMs, fetchImpl) {
  const fetchFn = fetchImpl || globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new Error('fetch is not available in this runtime');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const timeoutErr = new Error(`Request timed out after ${timeoutMs}ms`);
      timeoutErr.code = 'timeout';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini({
  systemPrompt,
  userPrompt,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  temperature = 0.3,
  maxOutputTokens = 400,
  fetchImpl
}) {
  const key = getApiKey('GEMINI_API_KEY');
  if (!key) {
    const err = new Error('GEMINI_API_KEY not set');
    err.code = 'missing-key';
    throw err;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${getGeminiModel()}:generateContent?key=${key}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature,
      maxOutputTokens,
      topP: 0.9
    }
  };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    },
    timeoutMs,
    fetchImpl
  );

  if (!res.ok) {
    const msg = await extractHttpErrorMessage(res, 'Gemini');
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }
  return text;
}

async function callGroq({
  systemPrompt,
  userPrompt,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  temperature = 0.3,
  maxOutputTokens = 400,
  fetchImpl
}) {
  const key = getApiKey('GROQ_API_KEY');
  if (!key) {
    const err = new Error('GROQ_API_KEY not set');
    err.code = 'missing-key';
    throw err;
  }

  const messages = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: userPrompt });

  const res = await fetchWithTimeout(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify({
        model: getGroqModel(),
        messages,
        temperature,
        max_tokens: maxOutputTokens
      })
    },
    timeoutMs,
    fetchImpl
  );

  if (!res.ok) {
    const msg = await extractHttpErrorMessage(res, 'Groq');
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const text = (data?.choices?.[0]?.message?.content || '').trim();
  if (!text) {
    throw new Error('Groq returned an empty response');
  }
  return text;
}

/**
 * Execute prompt through Gemini -> Groq -> Local JSON fallback chain.
 */
async function runWithFallback({
  systemPrompt,
  userPrompt,
  localFallbackFn,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  temperature = 0.3,
  maxOutputTokens = 400,
  fetchImpl
}) {
  try {
    const text = await callGemini({
      systemPrompt,
      userPrompt,
      timeoutMs,
      temperature,
      maxOutputTokens,
      fetchImpl
    });
    console.log('[AI] Provider answered: gemini');
    return { text, provider: 'gemini' };
  } catch (geminiErr) {
    const detail = geminiErr.status ? `${geminiErr.status} - ${geminiErr.message}` : (geminiErr.code || geminiErr.message);
    console.warn(`[AI] Gemini unavailable (${detail}); trying Groq fallback.`);
  }

  try {
    const text = await callGroq({
      systemPrompt,
      userPrompt,
      timeoutMs,
      temperature,
      maxOutputTokens,
      fetchImpl
    });
    console.log('[AI] Provider answered: groq');
    return { text, provider: 'groq' };
  } catch (groqErr) {
    const detail = groqErr.status ? `${groqErr.status} - ${groqErr.message}` : (groqErr.code || groqErr.message);
    console.warn(`[AI] Groq unavailable (${detail}); using local-fallback.`);
  }

  const localText = typeof localFallbackFn === 'function' ? localFallbackFn() : '';
  console.log('[AI] Provider answered: local-fallback');
  return { text: localText, provider: 'local-fallback' };
}

function cleanQuery(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '')
    .replace(/\b(open|show|i need|need|give me|tell me|about|details of|certificate of|can i get|apply for|what are documents for|chahiye|dikhao|kholo|beku|kodi|the|a|an)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const DIRECT_MATCH_RULES = [
  { id: 'ration-new', terms: ['ration', 'rashan', 'राशन', 'ಪಡಿತರ'] },
  { id: 'income-certificate', terms: ['income', 'aadaaya', 'aay praman', 'varumaana', 'வருமான', 'ಆದಾಯ', 'आय प्रमाण'] },
  { id: 'caste-certificate', terms: ['caste', 'jaati', 'jati', 'சாதி', 'ಜಾತಿ', 'जाति'] },
  { id: 'aadhaar-address', terms: ['aadhaar', 'aadhar', 'adhar', 'आधार', 'ಆಧಾರ್', 'ஆதார்'] },
  { id: 'pan-new', terms: ['pan', 'pancard', 'पैन', 'ಪ್ಯಾನ್', 'பான்'] },
  { id: 'voter-id', terms: ['voter', 'epic', 'election', 'मतदाता'] },
  { id: 'pension-oldage', terms: ['pension', 'vridha', 'முதியோர்', 'वृद्धावस्था'] }
];

/**
 * Local keyword/title matching across all 4 supported languages.
 */
function findLocalService(queryText, services = []) {
  const raw = String(queryText || '').toLowerCase().trim();
  if (!raw) return null;
  const cleaned = cleanQuery(raw);

  // Check exact keyword & localized title matches first (more specific than broad rules)
  for (const service of services) {
    if (Array.isArray(service.keywords)) {
      for (const kw of service.keywords) {
        const k = kw.toLowerCase();
        if (raw.includes(k) || (cleaned && cleaned.includes(k))) return service;
      }
    }
    for (const lang of ['en', 'hi', 'kn', 'ta']) {
      if (service.title?.[lang]) {
        const t = service.title[lang].toLowerCase();
        if (raw.includes(t) || (cleaned && cleaned.includes(t))) return service;
      }
    }
  }

  for (const rule of DIRECT_MATCH_RULES) {
    if (rule.terms.some((term) => raw.includes(term))) {
      const match = services.find((s) => s.id === rule.id);
      if (match) return match;
    }
  }

  const tokens = (cleaned || raw).split(/\s+/).filter((w) => w.length >= 3);
  for (const service of services) {
    for (const token of tokens) {
      if (Array.isArray(service.keywords) && service.keywords.some((k) => k.toLowerCase().includes(token) || token.includes(k.toLowerCase()))) {
        return service;
      }
      for (const lang of ['en', 'hi', 'kn', 'ta']) {
        if (service.title?.[lang] && service.title[lang].toLowerCase().includes(token)) {
          return service;
        }
      }
    }
  }
  return null;
}

const LOCAL_ASK_LABELS = {
  en: {
    fee: (t, fee, time) => `${t}: Official fee is ${fee}. Processing time is ${time}.`,
    mode: (t, mode, url) => `${t}: Application mode is ${mode}.${url ? ` Official portal: ${url}` : ''}`,
    noDocs: (t, reason, fee, time) => `${t}: ${reason} Fee: ${fee}. Timeline: ${time}.`,
    docs: (t, docs, fee, time) => `${t} required proofs: ${docs}. Fee: ${fee}. Timeline: ${time}.`,
    overview: (t, fee, time, mode) => `${t} — Fee: ${fee}. Timeline: ${time}. Mode: ${mode}.`,
    noService: (titles) => `Vaani Seva can help with document checklists, fees, and timelines for: ${titles}.`
  },
  hi: {
    fee: (t, fee, time) => `${t}: आधिकारिक शुल्क ${fee} है। समय सीमा: ${time}।`,
    mode: (t, mode, url) => `${t}: आवेदन का तरीका ${mode} है।${url ? ` आधिकारिक पोर्टल: ${url}` : ''}`,
    noDocs: (t, reason, fee, time) => `${t}: ${reason} शुल्क: ${fee}। समय: ${time}।`,
    docs: (t, docs, fee, time) => `${t} के लिए आवश्यक दस्तावेज़: ${docs}। शुल्क: ${fee}। समय: ${time}।`,
    overview: (t, fee, time, mode) => `${t} — शुल्क: ${fee}। समय: ${time}। तरीका: ${mode}।`,
    noService: (titles) => `वाणी सेवा इन सेवाओं के दस्तावेज़, शुल्क और समय की जानकारी दे सकता है: ${titles}।`
  },
  kn: {
    fee: (t, fee, time) => `${t}: ಅಧಿಕೃತ ಶುಲ್ಕ ${fee}. ಪ್ರಕ್ರಿಯೆ ಸಮಯ: ${time}.`,
    mode: (t, mode, url) => `${t}: ಅರ್ಜಿ ವಿಧಾನ ${mode}.${url ? ` ಅಧಿಕೃತ ಜಾಲತಾಣ: ${url}` : ''}`,
    noDocs: (t, reason, fee, time) => `${t}: ${reason} ಶುಲ್ಕ: ${fee}. ಸಮಯ: ${time}.`,
    docs: (t, docs, fee, time) => `${t} ಅಗತ್ಯ ದಾಖಲೆಗಳು: ${docs}. ಶುಲ್ಕ: ${fee}. ಸಮಯ: ${time}.`,
    overview: (t, fee, time, mode) => `${t} — ಶುಲ್ಕ: ${fee}. ಸಮಯ: ${time}. ವಿಧಾನ: ${mode}.`,
    noService: (titles) => `ವಾಣಿ ಸೇವಾ ಈ ಸೇವೆಗಳ ದಾಖಲೆಗಳು, ಶುಲ್ಕ ಮತ್ತು ಸಮಯದ ಮಾಹಿತಿಯನ್ನು ನೀಡುತ್ತದೆ: ${titles}.`
  },
  ta: {
    fee: (t, fee, time) => `${t}: அதிகாரப்பூர்வ கட்டணம் ${fee}. செயலாக்க காலம்: ${time}.`,
    mode: (t, mode, url) => `${t}: விண்ணப்பிக்கும் முறை ${mode}.${url ? ` அதிகாரப்பூர்வ தளம்: ${url}` : ''}`,
    noDocs: (t, reason, fee, time) => `${t}: ${reason} கட்டணம்: ${fee}. காலம்: ${time}.`,
    docs: (t, docs, fee, time) => `${t} தேவையான ஆவணங்கள்: ${docs}. கட்டணம்: ${fee}. காலம்: ${time}.`,
    overview: (t, fee, time, mode) => `${t} — கட்டணம்: ${fee}. காலம்: ${time}. முறை: ${mode}.`,
    noService: (titles) => `வாணி சேவா இந்த சேவைகளின் ஆவணங்கள், கட்டணம் மற்றும் கால அளவை வழங்குகிறது: ${titles}.`
  }
};

function buildLocalAskAnswer({ service, question, lang, services = [] }) {
  const l = ['en', 'hi', 'kn', 'ta'].includes(lang) ? lang : (lang === 'mixed' ? 'hi' : 'en');
  const labels = LOCAL_ASK_LABELS[l] || LOCAL_ASK_LABELS.en;
  const target = service || findLocalService(question, services);

  if (!target) {
    const titles = services.slice(0, 6).map((s) => s.title?.[l] || s.title?.en).filter(Boolean).join(', ');
    return labels.noService(titles);
  }

  const title = target.title?.[l] || target.title?.en || '';
  const fee = target.officialFee?.[l] || target.officialFee?.en || '';
  const time = target.processingTime?.[l] || target.processingTime?.en || '';
  const mode = target.applicationMode?.[l] || target.applicationMode?.en || '';
  const portalUrl = target.officialSource?.portalUrl || '';
  const q = String(question || '').toLowerCase();

  if (/(fee|cost|charge|price|rupee|rs|₹|पैस|शुल्क|ಖರ್ಚು|ಶುಲ್ಕ|கட்டண)/.test(q)) {
    return labels.fee(title, fee, time);
  }
  if (/(how|where|apply|online|offline|portal|website|mode|कहाँ|कैसे|आवेदन|ಎಲ್ಲಿ|ಹೇಗೆ|எங்கே|எப்படி)/.test(q)) {
    return labels.mode(title, mode, portalUrl);
  }
  if (target.noDocumentsRequired) {
    const reason = target.noDocReason?.[l] || target.noDocReason?.en || '';
    return labels.noDocs(title, reason, fee, time);
  }
  if (/(doc|proof|paper|id|address|dob|birth|दस्तावेज़|कागज|ದಾಖಲೆ|ஆவண)/.test(q)) {
    const poi = (target.documents?.poi?.[l] || target.documents?.poi?.en || []).slice(0, 1);
    const poa = (target.documents?.poa?.[l] || target.documents?.poa?.en || []).slice(0, 1);
    const dob = (target.documents?.dob?.[l] || target.documents?.dob?.en || []).slice(0, 1);
    const docs = [...poi, ...poa, ...dob].filter(Boolean).join('; ');
    return labels.docs(title, docs, fee, time);
  }

  return labels.overview(title, fee, time, mode);
}

module.exports = {
  getApiKey,
  getGroqModel,
  callGemini,
  callGroq,
  runWithFallback,
  findLocalService,
  buildLocalAskAnswer
};
