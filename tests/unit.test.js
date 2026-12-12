/**
 * Vaani Seva – Unit Tests (no server required)
 * Tests: local intent matching, auth validation, storage layer, sensitive guard
 *
 * Run: node tests/unit.test.js
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const { performance } = require('perf_hooks');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    passed++;
    console.log(`  ✅  ${label}`);
  } else {
    failed++;
    console.error(`  ❌  ${label}`);
  }
}

// ─── Load modules ─────────────────────────────────────────────────────────────

const { loadChecklists } = require('../routes/services');
const storage = require('../models/storage');

// ─── Sensitive number guard (copied from server.js) ──────────────────────────

function hasSensitiveNumber(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value || '');
  // Normalize hyphens/spaces before checking for Aadhaar-like 12-digit number
  const normalized = text.replace(/[-\s]/g, '');
  return (/\d{12}/.test(normalized) && /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(text))
    || /[A-Za-z]{5}\d{4}[A-Za-z]/.test(text);
}

// ─── Auth helpers (copied from routes/auth.js) ───────────────────────────────

const LANGS = ['en', 'hi', 'kn', 'ta', 'mixed'];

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

// ─── Local intent matcher (from app.js) ──────────────────────────────────────

const { cleanQuery, findLocalService } = require('../services/aiProvider');
const findMatchingService = findLocalService;

// ─── TESTS ───────────────────────────────────────────────────────────────────

async function testDataIntegrity() {
  console.log('\n📋 Data Integrity – checklists.json');
  const data = loadChecklists();

  assert(typeof data === 'object', 'loadChecklists returns object');
  assert(Array.isArray(data.services), 'services is array');
  assert(Array.isArray(data.categories), 'categories is array');
  assert(data.services.length >= 7, `At least 7 services (got ${data.services.length})`);
  assert(data.categories.length >= 3, `At least 3 categories (got ${data.categories.length})`);

  for (const s of data.services) {
    assert(typeof s.id === 'string' && s.id.length > 0, `Service "${s.id}" has id`);
    assert(s.title && typeof s.title.en === 'string', `Service "${s.id}" has title.en`);
    assert(s.summary && typeof s.summary.en === 'string', `Service "${s.id}" has summary.en`);
    assert(s.documents && typeof s.documents === 'object', `Service "${s.id}" has documents`);
    assert(['identity-tax', 'food-welfare', 'civic'].includes(s.category), `Service "${s.id}" category is valid`);
  }

  // Check all 4 required services exist
  const ids = data.services.map(s => s.id);
  for (const required of ['pan-new', 'aadhaar-address', 'ration-new', 'voter-id']) {
    assert(ids.includes(required), `Required service "${required}" exists`);
  }
}

function testSensitiveGuard() {
  console.log('\n🔒 Sensitive Data Guard');
  assert(hasSensitiveNumber('1234 5678 9012'), 'Detects Aadhaar (spaced)');
  assert(hasSensitiveNumber('123456789012'), 'Detects Aadhaar (no spaces)');
  assert(hasSensitiveNumber('1234-5678-9012'), 'Detects Aadhaar (hyphenated)');
  assert(hasSensitiveNumber('ABCDE1234F'), 'Detects PAN number');
  assert(hasSensitiveNumber('abcde1234z'), 'Detects PAN lowercase');
  assert(!hasSensitiveNumber('pan card apply'), 'Normal text not flagged');
  assert(!hasSensitiveNumber('income certificate'), 'Normal text not flagged');
  assert(!hasSensitiveNumber('9876543210'), 'Phone number not flagged');
  assert(!hasSensitiveNumber('12345'), 'Short number not flagged');
}

function testAccountNormalization() {
  console.log('\n📱 Account Normalization (Auth)');

  // Valid phone
  const r1 = normalizeAccount('9876543210');
  assert(r1.ok && r1.value === '9876543210', 'Valid 10-digit phone normalizes');

  // Phone with +91 prefix
  const r2 = normalizeAccount('+919876543210');
  assert(r2.ok && r2.value === '9876543210', '+91 prefix stripped correctly');

  // Valid email
  const r3 = normalizeAccount('user@example.com');
  assert(r3.ok && r3.value === 'user@example.com', 'Valid email normalizes');

  // Aadhaar blocked
  const r4 = normalizeAccount('123456789012');
  assert(!r4.ok && r4.code === 'sensitive-id', 'Aadhaar-like number blocked');

  // PAN blocked
  const r5 = normalizeAccount('ABCDE1234F');
  assert(!r5.ok && r5.code === 'sensitive-id', 'PAN-like string blocked');

  // Invalid
  const r6 = normalizeAccount('12345');
  assert(!r6.ok, 'Short invalid number rejected');

  // Phone starting with invalid digit
  const r7 = normalizeAccount('1234567890');
  assert(!r7.ok, 'Phone not starting with 6-9 rejected');

  // Mobile with spaces
  const r8 = normalizeAccount('98765 43210');
  assert(r8.ok && r8.value === '9876543210', 'Mobile with spaces normalized');
}

function testLangValidation() {
  console.log('\n🌐 Language Validation');
  for (const l of LANGS) {
    assert(LANGS.includes(l), `Lang "${l}" is valid`);
  }
  assert(!LANGS.includes('fr'), 'French not in LANGS');
  assert(!LANGS.includes('de'), 'German not in LANGS');
  assert(!LANGS.includes(''), 'Empty string not in LANGS');
}

function testIntentMatching() {
  console.log('\n🎤 Voice Intent Matching Engine');
  const data = loadChecklists();
  const { services } = data;

  const cases = [
    // English
    { q: 'income certificate', expect: 'income-certificate', desc: 'Income cert EN' },
    { q: 'pan card apply', expect: 'pan-new', desc: 'PAN card EN' },
    { q: 'ration card', expect: 'ration-new', desc: 'Ration card EN' },
    { q: 'voter id card', expect: 'voter-id', desc: 'Voter ID EN' },
    { q: 'caste certificate', expect: 'caste-certificate', desc: 'Caste cert EN' },
    { q: 'old age pension', expect: 'pension-oldage', desc: 'Old age pension EN' },
    { q: 'aadhar address change', expect: 'aadhaar-address', desc: 'Aadhaar address (typo)' },

    // Hindi phonetic
    { q: 'aay praman patra', expect: 'income-certificate', desc: 'Income cert Hindi phonetic' },
    { q: 'jaati praman patra', expect: 'caste-certificate', desc: 'Caste cert Hindi phonetic' },
    { q: 'matdata pehchan patra', expect: 'voter-id', desc: 'Voter ID Hindi' },

    // Kannada script
    { q: 'ಆಧಾರ್ ವಿಳಾಸ ಬದಲಾವಣೆ', expect: 'aadhaar-address', desc: 'Aadhaar Kannada script' },
    { q: 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', expect: 'caste-certificate', desc: 'Caste cert Kannada script' },
    { q: 'aadaya pramanapatra beku', expect: 'income-certificate', desc: 'Income cert Kannada phonetic' },

    // Tamil script
    { q: 'ஆதார் முகவரி', expect: 'aadhaar-address', desc: 'Aadhaar Tamil script' },
    { q: 'சாதி சான்றிதழ்', expect: 'caste-certificate', desc: 'Caste cert Tamil script' },

    // Mixed / common speech errors & regression cases (must not hijack to PAN/Aadhaar)
    { q: 'jaathi certificate beku', expect: 'caste-certificate', desc: 'Caste cert phonetic (jaathi)' },
    { q: 'open the income tax', expect: 'income-certificate', desc: 'Income via "open" prefix filter' },
    { q: 'i need an income tax certificate', expect: 'income-certificate', desc: 'Income cert with filler words' },
    { q: 'driving license', expect: 'driving-licence', desc: 'Driving license (US spelling)' },
    { q: 'new passport', expect: 'passport', desc: 'Passport (not hijacked by "new")' },
    { q: 'aadhaar mobile number update', expect: 'aadhaar-mobile', desc: 'Aadhaar mobile sub-service' },
    { q: 'aadhaar name change', expect: 'aadhaar-demographic', desc: 'Aadhaar demographic sub-service' },
    { q: 'pan card correction', expect: 'pan-correction', desc: 'PAN correction sub-service' },
    { q: 'add member to ration card', expect: 'ration-member', desc: 'Ration add member sub-service' },
    { q: 'வருமான சான்றிதழ்', expect: 'income-certificate', desc: 'Tamil income cert (not caste)' },
    { q: 'வாக்காளர் அட்டை', expect: 'voter-id', desc: 'Tamil voter card (not ration)' },

    // Browser ASR transliterations & homophones across hi-IN / kn-IN / ta-IN / en-IN
    { q: 'इनकम सर्टिफिकेट', expect: 'income-certificate', desc: 'Hindi ASR transliteration (income)' },
    { q: 'कास्ट सर्टिफिकेट', expect: 'caste-certificate', desc: 'Hindi ASR transliteration (caste)' },
    { q: 'पेन कार्ड', expect: 'pan-new', desc: 'Hindi ASR homophone (pen/pan card)' },
    { q: 'ಇನ್ಕಮ್ ಸರ್ಟಿಫಿಕೇಟ್', expect: 'income-certificate', desc: 'Kannada ASR transliteration (income)' },
    { q: 'ಕಾಸ್ಟ್ ಸರ್ಟಿಫಿಕೇಟ್', expect: 'caste-certificate', desc: 'Kannada ASR transliteration (caste)' },
    { q: 'இன்கம் சர்டிபிகேட்', expect: 'income-certificate', desc: 'Tamil ASR transliteration (income)' },
    { q: 'காஸ்ட் சர்டிபிகேட்', expect: 'caste-certificate', desc: 'Tamil ASR transliteration (caste)' },
    { q: 'pen card', expect: 'pan-new', desc: 'English ASR homophone (pen card)' },
    { q: 'other card', expect: 'aadhaar-address', desc: 'English ASR homophone (other card)' },
    { q: 'water id', expect: 'voter-id', desc: 'English ASR homophone (water id)' },
    { q: 'cast certificate', expect: 'caste-certificate', desc: 'English ASR homophone (cast certificate)' },

    // Ambiguous / generic / unrelated queries should return null (so AI intent can handle)
    { q: 'panchayat document', expect: null, desc: 'Substring "pan" in panchayat does not match pan-new' },
    { q: 'new card', expect: null, desc: 'Generic "new card" does not hijack to pan-new' },
    { q: 'update number', expect: null, desc: 'Generic "update number" does not hijack to aadhaar' },
    { q: 'completely unrelated random text xyz', expect: null, desc: 'No match returns null' },
    { q: '', expect: null, desc: 'Empty query returns null' },
  ];

  const startPerf = performance.now();
  for (const c of cases) {
    const match = findMatchingService(c.q, services);
    assert(
      c.expect === null ? match === null : match?.id === c.expect,
      `[${c.desc}] "${c.q.slice(0, 40)}" → ${c.expect || 'null'}`
    );
  }
  const elapsed = performance.now() - startPerf;
  console.log(`\n     ⚡ ${cases.length} intent queries resolved in ${elapsed.toFixed(1)}ms`);
  assert(elapsed < 50, `All ${cases.length} local intent matches < 50ms (actual: ${elapsed.toFixed(1)}ms)`);

  // AI intent response extraction helper
  const { extractServiceFromText } = require('../routes/ai');
  assert(extractServiceFromText('caste-certificate', services)?.id === 'caste-certificate', 'extractServiceFromText matches exact ID');
  assert(extractServiceFromText('The matching service is: `pan-new`.', services)?.id === 'pan-new', 'extractServiceFromText extracts ID from noisy LLM reply');
  assert(extractServiceFromText('none', services) === null, 'extractServiceFromText returns null for none');
}

async function testStorageLayer() {
  console.log('\n💾 Storage Layer (Local JSON)');

  const fs = require('fs');
  const path = require('path');
  const localDbPath = path.join(__dirname, '..', 'data', 'local_users.json');
  const originalContent = fs.existsSync(localDbPath) ? fs.readFileSync(localDbPath, 'utf8') : null;

  try {
    const unique = `test_${Date.now()}`;
    const phone = `87${unique.slice(-8)}`;

    // createUser
    const user = await storage.createUser({
      name: 'Unit Test User',
      emailOrPhone: phone,
      passwordHash: '$2a$10$placeholder',
      preferredLanguage: 'kn'
    });
    assert(typeof user.id === 'string', 'createUser returns user with id');
    assert(user.emailOrPhone === phone, 'createUser stores emailOrPhone');
    assert(user.preferredLanguage === 'kn', 'createUser stores preferredLanguage');

    // findUserByAccount
    const found = await storage.findUserByAccount(phone);
    assert(found !== null, 'findUserByAccount finds the created user');
    assert(found.name === 'Unit Test User', 'findUserByAccount returns correct name');

    // findUserById
    const byId = await storage.findUserById(user.id);
    assert(byId !== null, 'findUserById finds the created user');
    assert(byId.emailOrPhone === phone, 'findUserById returns correct data');

    // save (update)
    found.preferredLanguage = 'ta';
    found.searchHistory = [{ serviceId: 'pan-new', serviceTitle: 'PAN Card', actionType: 'view', languageUsed: 'en', searchedAt: new Date() }];
    await found.save();
    const refetch = await storage.findUserByAccount(phone);
    assert(refetch.preferredLanguage === 'ta', 'save() updates preferredLanguage');

    // Not found cases
    const notFound = await storage.findUserByAccount('00000000000');
    assert(notFound === null, 'findUserByAccount returns null for unknown user');

    const notFoundById = await storage.findUserById('nonexistent-id-999');
    assert(notFoundById === null, 'findUserById returns null for unknown id');
  } finally {
    if (originalContent !== null) {
      fs.writeFileSync(localDbPath, originalContent, 'utf8');
    }
  }
}

function testXmlEscape() {
  console.log('\n🔐 XML Escape (TTS Safety)');
  function escapeXml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  assert(escapeXml('<script>') === '&lt;script&gt;', 'Escapes < and >');
  assert(escapeXml('R&B') === 'R&amp;B', 'Escapes &');
  assert(escapeXml('"hello"') === '&quot;hello&quot;', 'Escapes double quotes');
  assert(escapeXml("it's") === "it&apos;s", 'Escapes single quotes');
  assert(escapeXml('normal text') === 'normal text', 'Normal text unchanged');
}

function testQueryCleaning() {
  console.log('\n🧹 Query Cleaning');
  assert(cleanQuery('') === '', 'Empty string cleaned');
  assert(!cleanQuery('open the aadhaar').includes('open'), '"open" filler removed');
  assert(!cleanQuery('i need pan card').includes('i need'), '"i need" filler removed');
  assert(!cleanQuery('show me voter id').includes('show'), '"show me" filler removed');
  assert(!cleanQuery('beku jaati praman patra').includes('beku'), '"beku" filler removed');
  assert(cleanQuery('aadhaar address update').includes('aadhaar'), 'Service keyword preserved');
}

async function testAiFallbackChain() {
  console.log('\n🤖 AI Provider Fallback Chain (Gemini -> Groq -> Local JSON)');
  const { runWithFallback, findLocalService, buildLocalAskAnswer } = require('../services/aiProvider');
  const data = loadChecklists();

  const origGemini = process.env.GEMINI_API_KEY;
  const origGeminiModel = process.env.GEMINI_MODEL;
  const origGroq = process.env.GROQ_API_KEY;
  const origGroqModel = process.env.GROQ_MODEL;

  try {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    delete process.env.GEMINI_MODEL;
    process.env.GROQ_API_KEY = 'test-groq-key';
    delete process.env.GROQ_MODEL;

    // 1. Gemini succeeds
    const resGemini = await runWithFallback({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      localFallbackFn: () => 'local',
      fetchImpl: async (url) => {
        assert(
          url.includes('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'),
          'Primary calls Gemini v1beta gemini-3.5-flash-lite endpoint'
        );
        return {
          ok: true,
          status: 200,
          json: async () => ({ candidates: [{ content: { parts: [{ text: 'pan-new' }] } }] })
        };
      }
    });
    assert(resGemini.provider === 'gemini' && resGemini.text === 'pan-new', 'Gemini success returns provider=gemini');

    // 2. Gemini 429 -> Groq succeeds with exact same system + user prompt
    let groqAuthHeader = '';
    let groqMessages = null;
    let groqModel = '';
    const resGroq = await runWithFallback({
      systemPrompt: 'system-prompt-text',
      userPrompt: 'user-prompt-text',
      localFallbackFn: () => 'local',
      fetchImpl: async (url, opts) => {
        if (url.includes('generativelanguage.googleapis.com')) {
          return { ok: false, status: 429, json: async () => ({ error: { message: 'Rate limited' } }) };
        }
        assert(url === 'https://api.groq.com/openai/v1/chat/completions', 'Fallback calls Groq chat completions');
        groqAuthHeader = opts.headers.Authorization;
        const parsed = JSON.parse(opts.body);
        groqMessages = parsed.messages;
        groqModel = parsed.model;
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'Groq answer' } }] })
        };
      }
    });
    assert(resGroq.provider === 'groq' && resGroq.text === 'Groq answer', 'Gemini 429 fails over to Groq');
    assert(groqAuthHeader === 'Bearer test-groq-key', 'Groq uses Bearer GROQ_API_KEY');
    assert(groqModel === 'openai/gpt-oss-120b', 'Groq defaults to openai/gpt-oss-120b');
    assert(
      Array.isArray(groqMessages) &&
      groqMessages[0].role === 'system' && groqMessages[0].content === 'system-prompt-text' &&
      groqMessages[1].role === 'user' && groqMessages[1].content === 'user-prompt-text',
      'Groq receives exact system + user prompt'
    );

    // 3. Both Gemini and Groq fail -> Local JSON fallback
    const panService = data.services.find(s => s.id === 'pan-new');
    const resLocal = await runWithFallback({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      localFallbackFn: () => buildLocalAskAnswer({
        service: panService,
        question: 'What is the fee?',
        lang: 'en',
        services: data.services
      }),
      fetchImpl: async () => ({
        ok: false,
        status: 503,
        json: async () => ({ error: { message: 'Service unavailable' } })
      })
    });
    assert(resLocal.provider === 'local-fallback', 'Both APIs failing falls back to local-fallback');
    assert(resLocal.text.includes('₹107'), 'Local fallback returns exact official fee from checklists.json');

    // 4. Local intent & multilingual answer check
    const matched = findLocalService('pan card apply', data.services);
    assert(matched && matched.id === 'pan-new', 'findLocalService matches pan-new');
    const hiAnswer = buildLocalAskAnswer({ service: panService, question: 'शुल्क कितना है?', lang: 'hi', services: data.services });
    assert(hiAnswer.includes('₹107'), 'Local fallback supports Hindi fee query');
  } finally {
    if (origGemini === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = origGemini;
    if (origGeminiModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = origGeminiModel;
    if (origGroq === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = origGroq;
    if (origGroqModel === undefined) delete process.env.GROQ_MODEL; else process.env.GROQ_MODEL = origGroqModel;
  }
}

// ─── 10. Nearby Centers Helpers ──────────────────────────────────────────────
function testNearbyCentersHelpers() {
  console.log('\n📍 Nearby Centers Helpers (Haversine, Nominatim, Overpass)');
  const {
    haversineKm,
    formatNominatimAddress,
    extractNearestCenters,
    classifyCenter
  } = require('../routes/centers');

  const distZero = haversineKm(13.0827, 80.2707, 13.0827, 80.2707);
  assert(distZero === 0, 'Haversine distance to same point is 0');

  const distApprox = haversineKm(13.0827, 80.2707, 13.0850, 80.2101);
  assert(distApprox > 5 && distApprox < 8, `Haversine distance Chennai Central to Anna Nagar is ~6.5km (got ${distApprox.toFixed(2)})`);

  const addr = formatNominatimAddress({
    address: { suburb: 'Anna Nagar', city: 'Chennai', state: 'Tamil Nadu', postcode: '600040' }
  });
  assert(addr === 'Anna Nagar, Chennai, Tamil Nadu, 600040', 'Nominatim address formatted concisely');

  assert(classifyCenter({ name: 'Sri Balaji e-Seva CSC' }) === 'Citizen Service Center (CSC)', 'Classifies CSC centers');
  assert(classifyCenter({ amenity: 'internet_cafe', name: 'Net Zone' }) === 'Cyber Cafe / Internet', 'Classifies internet cafes');
  assert(classifyCenter({ shop: 'copyshop', name: 'Fast Xerox' }) === 'Print & Xerox Center', 'Classifies print/xerox shops');

  const sampleElements = [
    { type: 'node', id: 1, lat: 13.1000, lon: 80.2707, tags: { name: 'Far Cyber', amenity: 'internet_cafe' } },
    { type: 'node', id: 2, lat: 13.0830, lon: 80.2710, tags: { name: 'Nearest CSC', amenity: 'internet_cafe' } },
    { type: 'way', id: 3, center: { lat: 13.0860, lon: 80.2720 }, tags: { name: 'Mid Print Shop', shop: 'copyshop' } },
    { type: 'node', id: 4, lat: 13.0900, lon: 80.2750, tags: { name: 'Third Computer Center', shop: 'computer' } }
  ];
  const top3 = extractNearestCenters(sampleElements, 13.0827, 80.2707, 3);
  assert(top3.length === 3, 'extractNearestCenters returns top 3 results');
  assert(top3[0].name === 'Nearest CSC', 'Results are sorted closest first');
  assert(top3[1].name === 'Mid Print Shop', 'Supports Overpass way center coordinates');
  assert(
    top3[0].directionsUrl === 'https://www.google.com/maps/dir/?api=1&destination=13.083,80.271',
    'Generates Google Maps directions URL'
  );
}

// ─── Runner ──────────────────────────────────────────────────────────────────

async function run() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Vaani Seva – Unit Test Suite (No Server Required)');
  console.log('═══════════════════════════════════════════════════════');

  try {
    await testDataIntegrity();
    testSensitiveGuard();
    testAccountNormalization();
    testLangValidation();
    testIntentMatching();
    await testStorageLayer();
    testXmlEscape();
    testQueryCleaning();
    await testAiFallbackChain();
    testNearbyCentersHelpers();
  } catch (err) {
    console.error('\n💥 Unexpected error:', err.message, err.stack);
    failed++;
  }

  const total = passed + failed;
  console.log('\n═══════════════════════════════════════════════════════');
  console.log(`  Results: ${passed}/${total} passed | ${failed} failed`);
  console.log('═══════════════════════════════════════════════════════');

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('\n🎉 All unit tests passed!');
    process.exit(0);
  }
}

run();
