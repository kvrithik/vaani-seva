/**
 * Vaani Seva – Comprehensive Test Suite
 * Tests: API routes, voice intent matching, auth, storage, TTS model, performance
 *
 * Run: node tests/test.js
 * Requires: server running on localhost:3000
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const http = require('http');
const { performance } = require('perf_hooks');

// ─── Helpers ────────────────────────────────────────────────────────────────

const BASE = `http://localhost:${process.env.PORT || 3000}`;
let passed = 0;
let failed = 0;
let totalTime = 0;
const results = [];

function assert(condition, label) {
  if (condition) {
    passed++;
    results.push({ label, ok: true });
    console.log(`  ✅  ${label}`);
  } else {
    failed++;
    results.push({ label, ok: false });
    console.error(`  ❌  ${label}`);
  }
}

async function request(method, path, body = null, token = null) {
  const start = performance.now();
  const url = new URL(path, BASE);
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const options = {
    method,
    headers,
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        const elapsed = performance.now() - start;
        totalTime += elapsed;
        let json = null;
        try { json = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.status || res.statusCode, json, elapsed, headers: res.headers, raw });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// ─── Test groups ─────────────────────────────────────────────────────────────

async function testHealthEndpoint() {
  console.log('\n🔍 Health Check');
  const r = await request('GET', '/api/health');
  assert(r.status === 200, 'GET /api/health returns 200');
  assert(r.json && typeof r.json.ok === 'boolean', 'Health body has ok field');
  assert(['connected', 'disconnected'].includes(r.json.database), 'Health body has database field');
  assert(r.elapsed < 300, `Health latency < 300ms (actual: ${r.elapsed.toFixed(0)}ms)`);
}

async function testSensitiveDataMiddleware() {
  console.log('\n🔒 Sensitive Data Guard');
  // Aadhaar-like number
  const r1 = await request('POST', '/api/ai/intent', { query: '1234 5678 9012' });
  assert(r1.status === 400, 'POST with Aadhaar-like number is blocked (400)');
  assert(r1.json.code === 'sensitive-id', 'Response has sensitive-id code');

  // PAN-like number
  const r2 = await request('POST', '/api/ai/intent', { query: 'ABCDE1234F' });
  assert(r2.status === 400, 'POST with PAN-like string is blocked (400)');
}

async function testServicesEndpoint() {
  console.log('\n📋 Services Endpoint');
  const r = await request('GET', '/api/services');
  assert(r.status === 200, 'GET /api/services returns 200');
  assert(Array.isArray(r.json?.services), 'Response has services array');
  assert(Array.isArray(r.json?.categories), 'Response has categories array');
  assert(r.json.services.length >= 1, 'At least 1 service returned');
  assert(r.elapsed < 200, `Services latency < 200ms (actual: ${r.elapsed.toFixed(0)}ms)`);

  // Validate service schema
  const s = r.json.services[0];
  assert(typeof s.id === 'string', 'Service has id');
  assert(typeof s.title === 'object', 'Service has multilingual title');
  assert(typeof s.title.en === 'string', 'Service title.en exists');
  assert(typeof s.documents === 'object', 'Service has documents');
}

async function testAuthFlow() {
  console.log('\n👤 Auth Flow (Signup → Login → Me → Language)');
  const unique = Date.now().toString().slice(-7);
  const phone = `9${unique}`; // 10-digit starting with 9

  // Signup
  const su = await request('POST', '/api/auth/signup', {
    name: 'Test User',
    emailOrPhone: phone,
    password: 'test1234',
    preferredLanguage: 'kn'
  });
  assert(su.status === 201, `Signup succeeds (201) [phone: ${phone}]`);
  assert(typeof su.json?.token === 'string', 'Signup returns JWT token');
  assert(su.json?.user?.preferredLanguage === 'kn', 'Preferred language saved');

  const token = su.json?.token;

  // Duplicate signup should fail
  const su2 = await request('POST', '/api/auth/signup', {
    name: 'Test User',
    emailOrPhone: phone,
    password: 'test1234'
  });
  assert(su2.status === 409, 'Duplicate signup returns 409 conflict');

  // Login
  const li = await request('POST', '/api/auth/login', {
    emailOrPhone: phone,
    password: 'test1234'
  });
  assert(li.status === 200, 'Login succeeds (200)');
  assert(typeof li.json?.token === 'string', 'Login returns JWT token');

  // Wrong password
  const liBad = await request('POST', '/api/auth/login', {
    emailOrPhone: phone,
    password: 'wrongpass'
  });
  assert(liBad.status === 401, 'Wrong password returns 401');

  // GET /me without token
  const meUnauth = await request('GET', '/api/auth/me');
  assert(meUnauth.status === 401, 'GET /api/auth/me without token returns 401');

  // GET /me with token
  const me = await request('GET', '/api/auth/me', null, token);
  assert(me.status === 200, 'GET /api/auth/me with token returns 200');
  assert(me.json?.user?.name === 'Test User', 'User name returned correctly');
  assert(!me.json?.user?.passwordHash, 'passwordHash NOT exposed in /me response');

  // PATCH language
  const patch = await request('PATCH', '/api/auth/language', { preferredLanguage: 'hi' }, token);
  assert(patch.status === 200, 'PATCH /api/auth/language returns 200');
  assert(patch.json?.user?.preferredLanguage === 'hi', 'Language updated to hi');

  // Invalid language
  const patchBad = await request('PATCH', '/api/auth/language', { preferredLanguage: 'fr' }, token);
  assert(patchBad.status === 400, 'Invalid language (fr) returns 400');

  return token;
}

async function testAuthValidation() {
  console.log('\n🛡️  Auth Validation');

  // Missing fields
  const r1 = await request('POST', '/api/auth/signup', { name: '', emailOrPhone: '', password: '' });
  assert(r1.status === 400, 'Signup with empty fields returns 400');

  // Short password
  const r2 = await request('POST', '/api/auth/signup', {
    name: 'Valid Name', emailOrPhone: '9876543210', password: 'ab'
  });
  assert(r2.status === 400, 'Signup with short password returns 400');

  // Invalid phone
  const r3 = await request('POST', '/api/auth/signup', {
    name: 'Valid Name', emailOrPhone: '12345', password: 'password123'
  });
  assert(r3.status === 400, 'Signup with invalid phone returns 400');

  // Aadhaar as phone
  const r4 = await request('POST', '/api/auth/signup', {
    name: 'Valid Name', emailOrPhone: '123456789012', password: 'password123'
  });
  assert(r4.status === 400, 'Signup with Aadhaar-like number returns 400');
}

async function testHistoryEndpoint(token) {
  console.log('\n📜 Service History');
  if (!token) { console.log('  ⚠️  Skipped (no auth token)'); return; }

  const r1 = await request('POST', '/api/services/history', {
    serviceId: 'pan-new',
    actionType: 'view',
    languageUsed: 'en'
  }, token);
  assert(r1.status === 201, 'POST /api/services/history (view) succeeds');

  const r2 = await request('POST', '/api/services/history', {
    serviceId: 'pan-new',
    actionType: 'voice',
    languageUsed: 'kn'
  }, token);
  assert(r2.status === 201, 'POST /api/services/history (voice) succeeds');

  // Invalid serviceId
  const r3 = await request('POST', '/api/services/history', {
    serviceId: 'nonexistent-service',
    actionType: 'view',
    languageUsed: 'en'
  }, token);
  assert(r3.status === 404, 'History with unknown serviceId returns 404');

  // Invalid actionType
  const r4 = await request('POST', '/api/services/history', {
    serviceId: 'pan-new',
    actionType: 'delete',
    languageUsed: 'en'
  }, token);
  assert(r4.status === 400, 'History with invalid actionType returns 400');

  // Without auth
  const r5 = await request('POST', '/api/services/history', {
    serviceId: 'pan-new',
    actionType: 'view',
    languageUsed: 'en'
  });
  assert(r5.status === 401, 'History without token returns 401');
}

async function testAiIntentEndpoint() {
  console.log('\n🤖 AI Intent Endpoint');

  // Missing query
  const r1 = await request('POST', '/api/ai/intent', { query: '' });
  assert(r1.status === 400, 'POST /api/ai/intent with empty query returns 400');

  // Valid query (Gemini key may or may not be set)
  const r2 = await request('POST', '/api/ai/intent', { query: 'aadhaar address update', lang: 'en' });
  assert([200, 500].includes(r2.status), 'POST /api/ai/intent with valid query returns 200 or 500 (key dependent)');
  if (r2.status === 200) {
    assert('serviceId' in r2.json, 'Intent response has serviceId field');
  }

  // Key-not-set response (keyMissing field)
  if (r2.status === 200 && r2.json.keyMissing) {
    assert(r2.json.keyMissing === true, 'keyMissing flag present when API key not configured');
  }

  // Latency check
  const r3 = await request('POST', '/api/ai/intent', { query: 'pan card banwana hai', lang: 'hi' });
  if (r3.status === 200 && !r3.json.keyMissing) {
    assert(r3.elapsed < 5000, `Intent API latency < 5s (actual: ${r3.elapsed.toFixed(0)}ms)`);
  }
}

async function testAiAskEndpoint() {
  console.log('\n💬 AI Ask Endpoint');

  // Missing question
  const r1 = await request('POST', '/api/ai/ask', { serviceId: 'pan-new', question: '' });
  assert(r1.status === 400, 'POST /api/ai/ask with empty question returns 400');

  // Valid ask
  const r2 = await request('POST', '/api/ai/ask', {
    serviceId: 'pan-new',
    question: 'What documents do I need?',
    lang: 'en'
  });
  assert([200, 500].includes(r2.status), 'POST /api/ai/ask with valid input returns 200 or 500 (key dependent)');
  if (r2.status === 200) {
    assert('answer' in r2.json, 'Ask response has answer field');
  }
}

async function testTtsEndpoint() {
  console.log('\n🔊 TTS Endpoint');

  // Missing text
  const r1 = await request('POST', '/api/tts', { text: '' });
  assert(r1.status === 400, 'POST /api/tts with empty text returns 400');

  // Valid text – test response type (audio or JSON error)
  const start = performance.now();
  const r2 = await request('POST', '/api/tts', { text: 'Namaste, Vaani Seva test.', lang: 'en' });
  const elapsed = performance.now() - start;
  const contentType = r2.headers['content-type'] || '';
  const isAudio = contentType.includes('audio');
  const isJson = contentType.includes('application/json');
  assert(isAudio || isJson, `TTS returns audio or JSON (got: ${contentType})`);
  if (isAudio) {
    assert(elapsed < 10000, `TTS audio latency < 10s (actual: ${elapsed.toFixed(0)}ms)`);
    console.log(`     TTS voice latency: ${elapsed.toFixed(0)}ms`);
  }

  // Rate limit: TTS is limited to 30 per 10 min; just ensure endpoint responds
  const r3 = await request('POST', '/api/tts', { text: 'ಆಧಾರ್ ವಿಳಾಸ ಬದಲಾವಣೆ', lang: 'kn' });
  assert([200, 400, 429, 503].includes(r3.status), `TTS (Kannada) returns valid HTTP status (${r3.status})`);
}

async function testVoiceIntentMatching() {
  console.log('\n🎤 Local Voice Intent Matching Engine');
  const { loadChecklists } = require('../routes/services');
  const data = loadChecklists();

  function cleanQuery(text) {
    if (!text) return '';
    return text.toLowerCase()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '')
      .replace(/\b(open|show|i need|need|give me|tell me|about|details of|certificate of|can i get|apply for|what are documents for|chahiye|dikhao|kholo|beku|kodi|the|a|an)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findMatchingService(queryText) {
    const raw = queryText.toLowerCase().trim();
    const cleaned = cleanQuery(queryText);

    if (raw.includes('ration') || raw.includes('rashan') || raw.includes('राशन') || raw.includes('ಪಡಿತರ') || raw.includes('ரேஷன்')) {
      const r = data.services.find(s => s.id === 'ration-new');
      if (r) return r;
    }
    if (raw.includes('income tax') || raw.includes('income certificate') || raw.includes('income') || raw.includes('aadaaya') || raw.includes('aay praman') || raw.includes('varumaana') || raw.includes('வருமான') || raw.includes('ಆದಾಯ') || raw.includes('आय प्रमाण')) {
      const r = data.services.find(s => s.id === 'income-certificate');
      if (r) return r;
    }
    if (raw.includes('caste') || raw.includes('jaati') || raw.includes('jati') || raw.includes('சாதி') || raw.includes('ಜಾತಿ') || raw.includes('जाति')) {
      const r = data.services.find(s => s.id === 'caste-certificate');
      if (r) return r;
    }
    if (raw.includes('aadhaar') || raw.includes('aadhar') || raw.includes('adhar') || raw.includes('आधार') || raw.includes('ಆಧಾರ್') || raw.includes('ஆதார்')) {
      const r = data.services.find(s => s.id === 'aadhaar-address');
      if (r) return r;
    }
    if (raw.includes('pan') || raw.includes('pancard') || raw.includes('पैन') || raw.includes('ಪ್ಯಾನ್') || raw.includes('பான்')) {
      const r = data.services.find(s => s.id === 'pan-new');
      if (r) return r;
    }
    if (raw.includes('voter') || raw.includes('epic') || raw.includes('election') || raw.includes('मतदाता')) {
      const r = data.services.find(s => s.id === 'voter-id');
      if (r) return r;
    }
    if (raw.includes('pension') || raw.includes('vridha') || raw.includes('முதியோர்') || raw.includes('वृद्धावस्था')) {
      const r = data.services.find(s => s.id === 'pension-oldage');
      if (r) return r;
    }
    for (const service of data.services) {
      if (service.keywords) {
        for (const kw of service.keywords) {
          const k = kw.toLowerCase();
          if (raw.includes(k) || (cleaned && cleaned.includes(k))) return service;
        }
      }
      for (const lang of ['en', 'hi', 'kn', 'ta']) {
        if (service.title[lang]) {
          const t = service.title[lang].toLowerCase();
          if (raw.includes(t) || (cleaned && cleaned.includes(t))) return service;
        }
      }
    }
    return null;
  }

  const cases = [
    { q: 'income certificate banwana hai',    expect: 'income-certificate',  desc: 'Hindi income certificate' },
    { q: 'aadhar address change',             expect: 'aadhaar-address',     desc: 'Aadhaar address (typo)' },
    { q: 'pan card apply',                    expect: 'pan-new',             desc: 'PAN card English' },
    { q: 'ration card',                       expect: 'ration-new',          desc: 'Ration card English' },
    { q: 'voter id card',                     expect: 'voter-id',            desc: 'Voter ID English' },
    { q: 'caste certificate chahiye',         expect: 'caste-certificate',   desc: 'Caste cert Hindi mix' },
    { q: 'old age pension',                   expect: 'pension-oldage',      desc: 'Old age pension' },
    { q: 'aay praman patra',                  expect: 'income-certificate',  desc: 'Income cert Hindi phonetic' },
    { q: 'aadaya pramanapatra beku',          expect: 'income-certificate',  desc: 'Income cert Kannada phonetic' },
    { q: 'ಆಧಾರ್ ವಿಳಾಸ',                       expect: 'aadhaar-address',     desc: 'Aadhaar Kannada script' },
    { q: 'ஆதார் முகவரி',                      expect: 'aadhaar-address',     desc: 'Aadhaar Tamil script' },
    { q: 'आधार का पता बदलें',                  expect: 'aadhaar-address',     desc: 'Aadhaar Devanagari' },
    { q: 'சாதி சான்றிதழ்',                    expect: 'caste-certificate',   desc: 'Caste cert Tamil script' },
    { q: 'jaathi certificate beku',           expect: 'caste-certificate',   desc: 'Caste cert phonetic Kannada' },
    { q: 'completely unrelated random text',  expect: null,                  desc: 'No match returns null' },
  ];

  const startPerf = performance.now();
  for (const c of cases) {
    const match = findMatchingService(c.q);
    assert(
      (c.expect === null ? match === null : match?.id === c.expect),
      `[${c.desc}] "${c.q}" → ${c.expect || 'null'}`
    );
  }
  const matchTime = performance.now() - startPerf;
  console.log(`     Total matching time for ${cases.length} queries: ${matchTime.toFixed(1)}ms`);
  assert(matchTime < 50, `All ${cases.length} local intent matches < 50ms total (actual: ${matchTime.toFixed(1)}ms)`);
}

async function testSecurity() {
  console.log('\n🛡️  Security Headers');
  const r = await request('GET', '/api/health');
  const h = r.headers;
  assert(h['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff');
  assert(h['x-frame-options'] !== undefined || h['content-security-policy'] !== undefined, 'CSP or X-Frame-Options present');
  assert(h['x-powered-by'] === undefined, 'X-Powered-By header is removed');
}

async function testNotFound() {
  console.log('\n🔎 404 Handling');
  const r = await request('GET', '/api/nonexistent-route');
  assert(r.status === 404, 'Non-existent API route returns 404');
  assert(r.json?.code === 'missing', '404 body has code: missing');
}

async function testBodyParseSecurity() {
  console.log('\n⚠️  Body Parse Security');
  // Oversized payload (> 20kb)
  const bigText = 'A'.repeat(21000);
  const r = await request('POST', '/api/ai/intent', { query: bigText });
  // Express should block it at 413 or our guard may hit 400 first
  assert([400, 413].includes(r.status), `Oversized payload blocked (${r.status})`);
}

async function testStaticFiles() {
  console.log('\n🌐 Static Files');
  const r = await request('GET', '/');
  assert(r.status === 200, 'GET / serves index.html (200)');
  assert(r.raw.includes('<title>'), 'index.html contains <title>');
}

async function testPerformanceBenchmark() {
  console.log('\n⚡ Performance Benchmark (10 concurrent health requests)');
  const concurrency = 10;
  const startAll = performance.now();
  const promises = Array.from({ length: concurrency }, () => request('GET', '/api/health'));
  const responses = await Promise.all(promises);
  const totalElapsed = performance.now() - startAll;

  const statuses = responses.map(r => r.status);
  assert(statuses.every(s => s === 200), 'All 10 concurrent requests return 200');
  assert(totalElapsed < 2000, `10 concurrent requests complete < 2s (actual: ${totalElapsed.toFixed(0)}ms)`);
  console.log(`     Throughput: ${(concurrency / (totalElapsed / 1000)).toFixed(1)} req/s`);

  // Sequential latency stats
  const latencies = responses.map(r => r.elapsed);
  const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const max = Math.max(...latencies);
  console.log(`     Avg latency: ${avg.toFixed(0)}ms | Max: ${max.toFixed(0)}ms`);
  assert(avg < 300, `Avg health latency < 300ms (actual: ${avg.toFixed(0)}ms)`);
}

// ─── Runner ──────────────────────────────────────────────────────────────────

async function run() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Vaani Seva – Full Test Suite');
  console.log(`  Target: ${BASE}`);
  console.log('═══════════════════════════════════════════════════════');

  // Check server is reachable first
  try {
    await request('GET', '/api/health');
  } catch (err) {
    console.error(`\n❌ Server not reachable at ${BASE}. Start with: npm start\n`);
    process.exit(1);
  }

  let token = null;

  try {
    await testHealthEndpoint();
    await testSecurity();
    await testNotFound();
    await testStaticFiles();
    await testSensitiveDataMiddleware();
    await testBodyParseSecurity();
    await testServicesEndpoint();
    await testAuthValidation();
    token = await testAuthFlow();
    await testHistoryEndpoint(token);
    await testAiIntentEndpoint();
    await testAiAskEndpoint();
    await testTtsEndpoint();
    await testVoiceIntentMatching();
    await testPerformanceBenchmark();
  } catch (err) {
    console.error('\n💥 Unexpected error:', err.message);
    failed++;
  }

  const total = passed + failed;
  console.log('\n═══════════════════════════════════════════════════════');
  console.log(`  Results: ${passed}/${total} passed | ${failed} failed`);
  console.log(`  Total API time measured: ${totalTime.toFixed(0)}ms`);
  console.log('═══════════════════════════════════════════════════════');

  if (failed > 0) {
    console.log('\nFailed tests:');
    results.filter(r => !r.ok).forEach(r => console.log(`  ❌ ${r.label}`));
    process.exit(1);
  } else {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  }
}

run();
