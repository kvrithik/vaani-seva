const checklists = require('./data/checklists.json');
console.log('Total services:', checklists.services.length);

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

  if (raw.includes('income tax') || raw.includes('income certificate') || raw.includes('tax certificate') || raw.includes('aadaaya') || raw.includes('aadhaya') || raw.includes('aay praman') || raw.includes('varumaana')) {
    const inc = checklists.services.find(s => s.id === 'income-certificate');
    if (inc) return inc;
  }

  for (const service of checklists.services) {
    if (service.keywords) {
      for (const kw of service.keywords) {
        const k = kw.toLowerCase();
        if (raw.includes(k) || (cleaned && cleaned.includes(k))) {
          return service;
        }
      }
    }
    for (const lang of ['en', 'hi', 'kn', 'ta']) {
      if (service.title[lang]) {
        const t = service.title[lang].toLowerCase();
        if (raw.includes(t) || (cleaned && cleaned.includes(t))) {
          return service;
        }
      }
    }
  }

  const tokens = (cleaned || raw).split(/\s+/).filter(w => w.length >= 3);
  for (const service of checklists.services) {
    for (const token of tokens) {
      if (service.keywords && service.keywords.some(k => k.toLowerCase().includes(token) || token.includes(k.toLowerCase()))) {
        return service;
      }
      for (const lang of ['en', 'hi', 'kn', 'ta']) {
        if (service.title[lang] && service.title[lang].toLowerCase().includes(token)) {
          return service;
        }
      }
    }
  }

  return null;
}

const testQueries = [
  'open the income tax',
  'I need an income tax certificate',
  'income certificate',
  'income tax',
  'aadhar address change',
  'pan card apply',
  'ration card',
  'voter id',
  'caste certificate',
  'old age pension',
  'aay praman patra',
  'aadaya pramanapatra beku'
];

testQueries.forEach(q => {
  const m = findMatchingService(q);
  console.log(`Query: "${q}" => Matched: ${m ? m.id + ' (' + m.title.en + ')' : 'NONE'}`);
});
