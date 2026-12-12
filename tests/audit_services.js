/**
 * Vaani Seva - Service Audit Checklist Verification
 */
'use strict';

const { loadChecklists } = require('../routes/services');
const data = loadChecklists();
const langs = ['en', 'hi', 'kn', 'ta'];

console.log('===========================================================');
console.log('  Vaani Seva – 100% Service Schema & Content Audit Checklist');
console.log('===========================================================\n');

let allPassed = true;

data.services.forEach((s, i) => {
  let ok = true;
  const missing = [];
  langs.forEach(l => {
    if (!s.officialFee?.[l]) { ok = false; missing.find(m => m === 'fee') || missing.push('fee'); }
    if (!s.processingTime?.[l]) { ok = false; missing.push('processingTime'); }
    if (!s.applicationMode?.[l]) { ok = false; missing.push('applicationMode'); }
    if (!s.govtInstructions?.[l]) { ok = false; missing.push('govtInstructions'); }
    if (!s.officialSource?.authorityName?.[l]) { ok = false; missing.push('authorityName'); }
    if (!s.noDocumentsRequired) {
      if (!s.documents?.poi?.[l]) { ok = false; missing.push('poi'); }
      if (!s.documents?.poa?.[l]) { ok = false; missing.push('poa'); }
      if (!s.documents?.dob?.[l]) { ok = false; missing.push('dob'); }
    } else {
      if (!s.noDocReason?.[l]) { ok = false; missing.push('noDocReason'); }
    }
  });

  if (!ok) allPassed = false;

  console.log(`${ok ? '  ✅ ' : '  ❌ '} ${i + 1}. Service ID: "${s.id}" (${s.title.en})`);
     console.log(     `     • Fee: ${s.officialFee?.en}`);
     console.log(     `     • Timeline: ${s.processingTime?.en}`);
     console.log(     `     • Mode: ${s.applicationMode?.en}`);
     console.log(     `     • No Documents Required: ${Boolean(s.noDocumentsRequired)}`);
     console.log(     `     • Authority: ${s.officialSource?.authorityName?.en}`);
     if (!ok) console.log(`     ⚠️ Missing fields in: ${Array.from(new Set(missing)).join(', ')}`);
     console.log('');
});

console.log('===========================================================');
console.log(`  Total Services Audited: ${data.services.length}`);
console.log(`  Status: ${allPassed ? '🎉 ALL SERVICES FULLY COMPLIANT (100% PASS)' : '❌ AUDIT FAILED'}`);
console.log('===========================================================\n');

if (!allPassed) process.exit(1);
