/**
 * Vaani Seva - Voice-First Civic Document Reference Assistant
 * Frontend Application Logic
 */

(function () {
  'use strict';

  // Application State
  const state = {
    token: localStorage.getItem('vaani_token') || '',
    user: null,
    activeLang: localStorage.getItem('vaani_lang') || 'mixed',
    servicesData: null,
    activeService: null,
    isListening: false,
    activeAudio: null,
    recognition: null
  };



  // Language display mapping & SpeechRecognition locales
  const LANG_CONFIG = {
    mixed: { label: 'Mixed / Everyday', code: 'hi-IN', voiceLang: 'mixed', fallbackSpeech: 'hi-IN' },
    kn: { label: 'ಕನ್ನಡ (Kannada)', code: 'kn-IN', voiceLang: 'kn', fallbackSpeech: 'kn-IN' },
    ta: { label: 'தமிழ் (Tamil)', code: 'ta-IN', voiceLang: 'ta', fallbackSpeech: 'ta-IN' },
    hi: { label: 'हिन्दी (Hindi)', code: 'hi-IN', voiceLang: 'hi', fallbackSpeech: 'hi-IN' },
    en: { label: 'English', code: 'en-IN', voiceLang: 'en', fallbackSpeech: 'en-IN' }
  };



  // DOM Elements
  const el = {
  // Auth & Setup
  authSection: document.getElementById('authSection'),
  appSection: document.getElementById('appSection'),
  authForm: document.getElementById('authForm'),
  authAlert: document.getElementById('authAlert'),
  authTitle: document.getElementById('authTitle'),
  tabLogin: document.getElementById('tabLogin'),
  tabSignup: document.getElementById('tabSignup'),
  groupName: document.getElementById('groupName'),
  groupSignupLang: document.getElementById('groupSignupLang'),
  inputName: document.getElementById('inputName'),
  inputAccount: document.getElementById('inputAccount'),
  inputPassword: document.getElementById('inputPassword'),
  selectSignupLang: document.getElementById('selectSignupLang'),
  btnAuthSubmit: document.getElementById('btnAuthSubmit'),

  // Home UI
  btnReadWelcome: document.getElementById('btnReadWelcome'),
  lblHearGuide: document.getElementById('lblHearGuide'),
  bottomNav: document.getElementById('bottomNav'),
  navItems: document.querySelectorAll('.bottom-nav-item'),
  views: document.querySelectorAll('.app-view'),
  langPills: document.querySelectorAll('.lang-pill'),
  lblActiveLang: document.getElementById('lblActiveLang'),
  voiceStatusBadge: document.getElementById('voiceStatusBadge'),
  voicePromptHelp: document.getElementById('voicePromptHelp'),
  btnMainMic: document.getElementById('btnMainMic'),
  micIcon: document.getElementById('micIcon'),
  transcriptBox: document.getElementById('transcriptBox'),
  transcriptText: document.getElementById('transcriptText'),
  retryPrompt: document.getElementById('retryPrompt'),
  btnRetrySpeak: document.getElementById('btnRetrySpeak'),
  btnReadPrompt: document.getElementById('btnReadPrompt'),
  btnStopAudio: document.getElementById('btnStopAudio'),
  quickShortcutsRow: document.getElementById('quickShortcutsRow'),
  linkViewAllServices: document.getElementById('linkViewAllServices'),

  // Services UI
  searchServiceInput: document.getElementById('searchServiceInput'),
  btnMiniMic: document.getElementById('btnMiniMic'),
  catFilters: document.querySelectorAll('.cat-filter'),
  servicesGrid: document.getElementById('servicesGrid'),

  // Profile UI
  profileAvatar: document.getElementById('profileAvatar'),
  profileName: document.getElementById('profileName'),
  profileAccount: document.getElementById('profileAccount'),
  profileLangSelect: document.getElementById('profileLangSelect'),
  historyList: document.getElementById('historyList'),
  historyCountBadge: document.getElementById('historyCountBadge'),
  btnLogout: document.getElementById('btnLogout'),

  // Modal
  serviceDetailModal: new bootstrap.Modal(document.getElementById('serviceDetailModal')),
  modalCategoryBadge: document.getElementById('modalCategoryBadge'),
  serviceModalTitle: document.getElementById('serviceModalTitle'),
  modalServiceSummary: document.getElementById('modalServiceSummary'),
  btnModalReadAloud: document.getElementById('btnModalReadAloud'),
  btnModalStopAudio: document.getElementById('btnModalStopAudio'),
  btnModalAskQuestion: document.getElementById('btnModalAskQuestion'),
  modalQuestionBox: document.getElementById('modalQuestionBox'),
  btnCloseQuestionBox: document.getElementById('btnCloseQuestionBox'),
  modalQuestionInput: document.getElementById('modalQuestionInput'),
  btnModalQuestionMic: document.getElementById('btnModalQuestionMic'),
  btnModalQuestionSubmit: document.getElementById('btnModalQuestionSubmit'),
  modalQuestionAnswer: document.getElementById('modalQuestionAnswer'),
  modalEligibilityList: document.getElementById('modalEligibilityList'),
  modalPoiList: document.getElementById('modalPoiList'),
  modalPoaList: document.getElementById('modalPoaList'),
  modalDobList: document.getElementById('modalDobList'),
  modalRulesContainer: document.getElementById('modalRulesContainer'),
  modalRulesList: document.getElementById('modalRulesList'),
  modalSourceMeta: document.getElementById('modalSourceMeta'),
  modalSourceLinks: document.getElementById('modalSourceLinks')
};

  // Initialize Bootstrap modal and ensure audio stops on hide
  el.serviceDetailModal._element.addEventListener('hide.bs.modal', () => {
    stopCurrentAudio();
  });

  // API Client with Auth Header
  async function api(path, options = {}) {
    const headers = options.headers || {};
    if (state.token) {
      headers['Authorization'] = `Bearer ${state.token}`;
    }
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Request failed');
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  // --- AUDIO & TTS SYSTEM ---
  function stopCurrentAudio() {
    if (state.activeAudio) {
      state.activeAudio.pause();
      state.activeAudio = null;
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    el.btnStopAudio.classList.add('d-none');
    el.btnModalStopAudio.classList.add('d-none');
    el.btnMainMic.classList.remove('speaking');
  }

  async function speakText(text, langCode = null) {
    if (!text) return;
    stopCurrentAudio();

    const currentLang = langCode || state.activeLang || 'mixed';
    el.btnStopAudio.classList.remove('d-none');
    el.btnModalStopAudio.classList.remove('d-none');
    el.btnMainMic.classList.add('speaking');
    updateVoiceStatus('speaking', 'Speaking...');

    // Try backend Edge TTS first
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang: currentLang })
      });

      if (response.ok && response.headers.get('Content-Type')?.includes('audio')) {
        const blob = await response.blob();
        const audioUrl = URL.createObjectURL(blob);
        const audio = new Audio(audioUrl);
        state.activeAudio = audio;

        audio.onended = () => {
          stopCurrentAudio();
          updateVoiceStatus('ready', 'Tap Mic & Ask');
        };


        audio.onerror = () => {
          fallbackSpeechSynthesis(text, currentLang);
        };


        await audio.play();
        return;
      }
    } catch (e) {
      console.warn('Backend TTS failed, using browser speech synthesis fallback');
    }

    fallbackSpeechSynthesis(text, currentLang);
  }

  function fallbackSpeechSynthesis(text, langCode) {
    if (!('speechSynthesis' in window)) {
      stopCurrentAudio();
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      return;
    }

    // Cancel any previous speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const config = LANG_CONFIG[langCode] || LANG_CONFIG.en;
    const targetLang = config.fallbackSpeech || 'en-IN';
    utterance.lang = targetLang;
    utterance.rate = 0.92; // Slightly measured pace for clear rural comprehension

    // Pick a regional voice if available
    const voices = window.speechSynthesis.getVoices() || [];
    const matchedVoice = voices.find(v => v.lang === targetLang) ||
                         voices.find(v => v.lang.startsWith(targetLang.split('-')[0])) ||
                         voices.find(v => v.lang.includes('IN'));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => {
      stopCurrentAudio();
      updateVoiceStatus('ready', 'Tap Mic & Ask');
    };


    utterance.onerror = () => {
      stopCurrentAudio();
      updateVoiceStatus('ready', 'Tap Mic & Ask');
    };



    window.speechSynthesis.speak(utterance);
  }

  // --- SPEECH RECOGNITION (VOICE INPUT) ---
  function initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Web Speech API is not supported in this browser.');
      el.transcriptText.textContent = 'Voice recognition is not supported in this browser. Please use text search.';
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      state.isListening = true;
      el.btnMainMic.classList.add('listening');
      el.retryPrompt.classList.add('d-none');
      updateVoiceStatus('listening', 'Listening... Speak now');
      stopCurrentAudio();
    };



    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      const display = final || interim;
      if (display) {
        el.transcriptText.textContent = display;
      }

      if (final) {
        handleVoiceQuery(final.trim());
      }
    };



    recognition.onerror = (event) => {
      console.warn('Speech error:', event.error);
      state.isListening = false;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      if (event.error === 'no-speech' || event.error === 'audio-capture') {
        el.retryPrompt.classList.remove('d-none');
      }
    };



    recognition.onend = () => {
      state.isListening = false;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
      if (el.voiceStatusBadge.textContent.includes('Listening')) {
        updateVoiceStatus('ready', 'Tap Mic & Ask');
      }
    };



    return recognition;
  }

  function toggleSpeech(targetRecognitionLocale, onResultCallback = null) {
    if (!state.recognition) {
      state.recognition = initSpeechRecognition();
    }
    if (!state.recognition) {
      alert('Your browser does not support voice input. Please type your query.');
      return;
    }

    if (state.isListening) {
      state.recognition.stop();
      state.isListening = false;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      return;
    }

    stopCurrentAudio();
    const langConfig = LANG_CONFIG[state.activeLang] || LANG_CONFIG.mixed;
    const requestedLocale = targetRecognitionLocale || langConfig.code || 'hi-IN';
    
    // Explicitly configure speech recognition language for accuracy
    state.recognition.lang = requestedLocale;

    if (onResultCallback) {
      state.recognition.onresult = (event) => {
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          }
        }
        if (final) {
          onResultCallback(final.trim());
        }
      };


    } else {
      // Default handler
      state.recognition.onresult = (event) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        const display = final || interim;
        if (display) {
          el.transcriptText.textContent = display;
        }

        if (final) {
          handleVoiceQuery(final.trim());
        }
      };


    }

    el.transcriptText.textContent = 'Listening... Speak now.';
    try {
      state.recognition.start();
    } catch (err) {
      try {
        state.recognition.stop();
      } catch (e) {}
      setTimeout(() => {
        try {
          state.recognition.start();
        } catch (e) {
          console.warn('Recognition start retry failed:', e);
        }
      }, 250);
    }
  }

  function updateVoiceStatus(status, text) {
    el.voiceStatusBadge.className = 'voice-status-badge border';
    if (status === 'listening') {
      el.voiceStatusBadge.classList.add('is-listening');
      el.voiceStatusBadge.innerHTML = `<i class="bi bi-record-circle-fill me-1"></i> ${text}`;
    } else if (status === 'speaking') {
      el.voiceStatusBadge.classList.add('is-speaking');
      el.voiceStatusBadge.innerHTML = `<i class="bi bi-volume-up-fill me-1"></i> ${text}`;
    } else if (status === 'processing') {
      el.voiceStatusBadge.classList.add('is-processing');
      el.voiceStatusBadge.innerHTML = `<i class="bi bi-hourglass-split me-1"></i> ${text}`;
    } else {
      el.voiceStatusBadge.innerHTML = `<i class="bi bi-circle-fill me-1" style="color:#FFB020"></i> ${text}`;
    }
  }

  // --- QUERY & KEYWORD MATCHING ---
  function handleVoiceQuery(query) {
    updateVoiceStatus('processing', 'Checking services...');
    const matchedService = findMatchingService(query);

    if (matchedService) {
      el.retryPrompt.classList.add('d-none');
      const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
      const title = matchedService.title[lang] || matchedService.title.en;

      // Speak confirmation
      const confirmationText = getLocalizedConfirmation(matchedService, lang);
      speakText(confirmationText, lang);

      // Open detail modal & save to history
      setTimeout(() => {
        openServiceDetail(matchedService, 'voice');
      }, 500);
    } else {
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      el.retryPrompt.classList.remove('d-none');
      const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
      let notFoundMsg = "Could not find that document. Try saying Aadhaar, PAN card, Income certificate, or Ration card.";
      if (lang === 'hi') {
        notFoundMsg = "दस्तावेज़ नहीं मिला। कृपया आधार, पैन कार्ड, आय प्रमाण पत्र या राशन कार्ड बोलें।";
      } else if (lang === 'kn') {
        notFoundMsg = "ದಾಖಲೆ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಆಧಾರ್, ಪ್ಯಾನ್ ಕಾರ್ಡ್, ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ಪಡಿತರ ಚೀಟಿ ಎಂದು ಹೇಳಿ.";
      } else if (lang === 'ta') {
        notFoundMsg = "ஆவணம் கிடைக்கவில்லை. ஆதார், பான் கார்டு, வருமானச் சான்றிதழ் அல்லது ரேஷன் கார்டு என கூறவும்.";
      }
      speakText(notFoundMsg, lang);
    }
  }

  // Normalization helper (removes common filler words like "please", "open", "show me", "i need", etc.)
  function cleanQuery(text) {
    if (!text) return '';
    return text.toLowerCase()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '')
      .replace(/\b(open|show|i need|need|give me|tell me|about|details of|certificate of|can i get|apply for|what are documents for|chahiye|dikhao|kholo|beku|kodi|the|a|an)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findMatchingService(queryText) {
    if (!state.servicesData || !state.servicesData.services) return null;
    const raw = queryText.toLowerCase().trim();
    const cleaned = cleanQuery(queryText);

    // 1. Direct High-Priority Intent Matches for Common Government Services
    // Ration Card / Ration / Padhithara / Rashan / ரேஷன்
    if (raw.includes('ration') || raw.includes('ratio') || raw.includes('rashan') || raw.includes('राशन') || raw.includes('ಪಡಿತರ') || raw.includes('ರೇஷன்') || raw.includes('ரேசன்') || raw.includes('அட்டை') || raw.includes('food card')) {
      const rat = state.servicesData.services.find(s => s.id === 'ration-new');
      if (rat) return rat;
    }

    // Income / Income Certificate / Aadaaya / Varumaanam
    if (raw.includes('income tax') || raw.includes('income certificate') || raw.includes('income') || raw.includes('tax certificate') || raw.includes('aadaaya') || raw.includes('aadhaya') || raw.includes('aay praman') || raw.includes('varumaana') || raw.includes('வருமான') || raw.includes('ಆದಾಯ') || raw.includes('आय प्रमाण')) {
      const inc = state.servicesData.services.find(s => s.id === 'income-certificate');
      if (inc) return inc;
    }

    // Caste Certificate / Jaati / சாதி / ஜாஸ்தி (common speech recognition artifact for jaathi)
    if (raw.includes('caste') || raw.includes('jaati') || raw.includes('jati') || raw.includes('jaathi') || raw.includes('சாதி') || raw.includes('ஜாஸ்தி') || raw.includes('சான்றிதழ்') || raw.includes('ಜಾತಿ') || raw.includes('जाति') || raw.includes('community')) {
      const cst = state.servicesData.services.find(s => s.id === 'caste-certificate');
      if (cst) return cst;
    }

    // Aadhaar Address / Update
    if (raw.includes('aadhaar') || raw.includes('aadhar') || raw.includes('adhar') || raw.includes('आधार') || raw.includes('ಆಧಾರ್') || raw.includes('ஆதார்')) {
      const aadh = state.servicesData.services.find(s => s.id === 'aadhaar-address');
      if (aadh) return aadh;
    }

    // PAN Card / New PAN
    if (raw.includes('pan') || raw.includes('pancard') || raw.includes('पैन') || raw.includes('ಪ್ಯಾನ್') || raw.includes('பான்')) {
      const pan = state.servicesData.services.find(s => s.id === 'pan-new');
      if (pan) return pan;
    }

    // Voter ID / Election Card
    if (raw.includes('voter') || raw.includes('epic') || raw.includes('election') || raw.includes('chunav') || raw.includes('matdata') || raw.includes('ವೋಟರ್') || raw.includes('வாக்காளர்') || raw.includes('मतदाता')) {
      const vot = state.servicesData.services.find(s => s.id === 'voter-id');
      if (vot) return vot;
    }

    // Old Age Pension
    if (raw.includes('pension') || raw.includes('vridha') || raw.includes('vruddha') || raw.includes('முதியோர்') || raw.includes('ವೃದ್ಧಾಪ್ಯ') || raw.includes('वृद्धावस्था')) {
      const pen = state.servicesData.services.find(s => s.id === 'pension-oldage');
      if (pen) return pen;
    }

    // 2. Direct keyword check (on both raw and cleaned query)
    for (const service of state.servicesData.services) {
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

    // 3. Token & Substring matching
    const tokens = (cleaned || raw).split(/\s+/).filter(w => w.length >= 3);
    for (const service of state.servicesData.services) {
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

  function getLocalizedConfirmation(service, lang) {
    const l = lang === 'mixed' ? 'en' : lang;
    const title = service.title[l] || service.title.en;
    if (lang === 'kn') {
      return `${title} ಗೆ ಬೇಕಾದ ದಾಖಲೆಗಳ ಪಟ್ಟಿ ಇಲ್ಲಿದೆ.`;
    } else if (lang === 'ta') {
      return `${title} தேவையான ஆவணங்களின் பட்டியல் இதோ.`;
    } else if (lang === 'hi') {
      return `${title} के लिए आवश्यक दस्तावेज़ों की सूची यहाँ है।`;
    } else {
      return `Here is the verified checklist of accepted documents for ${title}.`;
    }
  }

  // --- DATA LOADING & SERVICES RENDERING ---
  async function loadServicesData() {
    try {
      const data = await api('/api/services');
      state.servicesData = data;
      renderQuickShortcuts();
      renderServicesGrid('all');
    } catch (err) {
      console.error('Failed to load services:', err);
    }
  }

  function renderQuickShortcuts() {
    if (!state.servicesData || !state.servicesData.services) return;
    const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
    const popularIds = ['aadhaar-address', 'pan-new', 'ration-card-update', 'voter-epic'];
    const popularServices = state.servicesData.services.filter(s => popularIds.includes(s.id));

    el.quickShortcutsRow.innerHTML = '';
    popularServices.forEach(service => {
      const title = service.title[lang] || service.title.en;
      const col = document.createElement('div');
      col.className = 'col-12 col-sm-6';
      col.innerHTML = `
        <a href="#" class="service-shortcut" data-id="${service.id}">
          <div class="icon-box">
            <i class="bi bi-${service.icon || 'file-earmark-text'}"></i>
          </div>
          <div class="overflow-hidden">
            <div class="fw-bold text-truncate">${title}</div>
            <small class="text-muted text-truncate d-block">Tap to hear document checklist</small>
          </div>
        </a>
      `;
      col.querySelector('.service-shortcut').addEventListener('click', (e) => {
        e.preventDefault();
        openServiceDetail(service, 'view');
      });
      el.quickShortcutsRow.appendChild(col);
    });
  }

  function renderServicesGrid(category = 'all', filterText = '') {
    if (!state.servicesData || !state.servicesData.services) return;
    const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
    el.servicesGrid.innerHTML = '';

    let list = state.servicesData.services;
    if (category !== 'all') {
      list = list.filter(s => s.category === category);
    }
    if (filterText) {
      const ft = filterText.toLowerCase();
      list = list.filter(s => {
        const title = (s.title[lang] || s.title.en || '').toLowerCase();
        const kw = (s.keywords || []).join(' ').toLowerCase();
        return title.includes(ft) || kw.includes(ft);
      });
    }

    if (list.length === 0) {
      el.servicesGrid.innerHTML = `
        <div class="col-12 text-center py-4 text-muted">
          <i class="bi bi-search fs-2 d-block mb-2"></i>
          No civic services found matching your search.
        </div>
      `;
      return;
    }

    list.forEach(service => {
      const title = service.title[lang] || service.title.en;
      const summary = service.summary[lang] || service.summary.en;
      const col = document.createElement('div');
      col.className = 'col-12 col-md-6 col-lg-4';
      col.innerHTML = `
        <div class="service-card">
          <div class="card-body">
            <div class="d-flex align-items-center gap-3 mb-2">
              <div class="rounded-circle bg-primary-subtle text-primary p-2 d-flex align-items-center justify-content-center" style="width: 44px; height: 44px;">
                <i class="bi bi-${service.icon || 'card-checklist'} fs-5"></i>
              </div>
              <div>
                <h4 class="h6 fw-bold mb-0 text-dark">${title}</h4>
                <span class="badge bg-light text-secondary border small">${service.category}</span>
              </div>
            </div>
            <p class="small text-muted mb-3 flex-grow-1" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
              ${summary}
            </p>
            <div class="d-flex align-items-center justify-content-between mt-auto">
              <div class="d-flex gap-1">
                <span class="doc-matrix-tag tag-poi">POI</span>
                <span class="doc-matrix-tag tag-poa">POA</span>
                <span class="doc-matrix-tag tag-dob">DOB</span>
              </div>
              <button class="btn btn-outline-primary btn-sm rounded-pill px-3 btn-view-service" data-id="${service.id}">
                Checklist <i class="bi bi-arrow-right"></i>
              </button>
            </div>
          </div>
        </div>
      `;
      col.querySelector('.btn-view-service').addEventListener('click', () => {
        openServiceDetail(service, 'search');
      });
      el.servicesGrid.appendChild(col);
    });
  }

  // --- SERVICE DETAIL MODAL ---
  function openServiceDetail(service, actionType = 'view') {
    // Stop any existing speech before opening/switching document modal
    stopCurrentAudio();

    state.activeService = service;
    const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;

    el.modalCategoryBadge.textContent = service.category.toUpperCase();
    el.serviceModalTitle.textContent = service.title[lang] || service.title.en;
    el.modalServiceSummary.textContent = service.summary[lang] || service.summary.en;

    // Eligibility list
    el.modalEligibilityList.innerHTML = '';
    const elig = (service.eligibility && (service.eligibility[lang] || service.eligibility.en)) || [];
    elig.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      el.modalEligibilityList.appendChild(li);
    });

    // POI list
    el.modalPoiList.innerHTML = '';
    const poi = (service.documents?.poi && (service.documents.poi[lang] || service.documents.poi.en)) || [];
    poi.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      el.modalPoiList.appendChild(li);
    });

    // POA list
    el.modalPoaList.innerHTML = '';
    const poa = (service.documents?.poa && (service.documents.poa[lang] || service.documents.poa.en)) || [];
    poa.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      el.modalPoaList.appendChild(li);
    });

    // DOB list
    el.modalDobList.innerHTML = '';
    const dob = (service.documents?.dob && (service.documents.dob[lang] || service.documents.dob.en)) || [];
    dob.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      el.modalDobList.appendChild(li);
    });

    // Rules list
    el.modalRulesList.innerHTML = '';
    const rules = (service.rules && (service.rules[lang] || service.rules.en)) || [];
    if (rules.length > 0) {
      el.modalRulesContainer.classList.remove('d-none');
      rules.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item;
        el.modalRulesList.appendChild(li);
      });
    } else {
      el.modalRulesContainer.classList.add('d-none');
    }

    // Sources Transparency
    el.modalSourceLinks.innerHTML = '';
    const srcObj = service.source || service.sources;
    if (srcObj) {
      el.modalSourceMeta.textContent = `Official Checklist Verified On: ${srcObj.verifiedOn || state.servicesData.verifiedOn || 'Recent'}`;
      if (Array.isArray(srcObj.links) && srcObj.links.length > 0) {
        srcObj.links.forEach(lnk => {
          const lbl = (lnk.label && (lnk.label[lang] || lnk.label.en)) || 'Official Portal';
          const a = document.createElement('a');
          a.href = lnk.url || '#';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'btn btn-sm btn-outline-secondary rounded-pill me-1 mb-1';
          a.innerHTML = `<i class="bi bi-box-arrow-up-right me-1"></i> ${lbl}`;
          el.modalSourceLinks.appendChild(a);
        });
      } else {
        const portalUrl = srcObj.portalUrl || srcObj.officialUrl || '#';
        el.modalSourceLinks.innerHTML = `
          <a href="${portalUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-secondary rounded-pill">
            <i class="bi bi-box-arrow-up-right me-1"></i> Visit Official Government Portal
          </a>
        `;
      }
    }

    // Reset question box
    if (el.modalQuestionBox) el.modalQuestionBox.classList.add('d-none');
    if (el.modalQuestionAnswer) el.modalQuestionAnswer.classList.add('d-none');
    if (el.modalQuestionInput) el.modalQuestionInput.value = '';

    el.serviceDetailModal.show();

    // Record action to backend history
    if (state.token) {
      api('/api/services/history', {
        method: 'POST',
        body: {
          serviceId: service.id,
          actionType: actionType,
          languageUsed: state.activeLang
        }
      }).catch(err => console.warn('History record failed:', err));
    }
  }

  function simplifyDocText(text) {
    if (!text) return '';
    // Strip technical boilerplate like "Carry the card, and do not read the number into this app" or "The State list is the one that counts"
    return text.replace(/Carry the card.*$/i, '')
               .replace(/The State list.*$/i, '')
               .replace(/This is a preparation list.*$/i, '')
               .replace(/कार्ड साथ रखें.*$/i, '')
               .replace(/राज्य की सूची.*$/i, '')
               .replace(/ಕಾರ್ಡ್ ತೆಗೆದುಕೊಂಡು.*$/i, '')
               .replace(/ರಾಜ್ಯದ ಪಟ್ಟಿಯೇ.*$/i, '')
               .replace(/அட்டையை எடுத்துச்.*$/i, '')
               .replace(/மாநிலப் பட்டியலே.*$/i, '')
               .replace(/[.।]$/, '')
               .trim();
  }

  function readCurrentModalAloud() {
    if (!state.activeService) return;
    const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
    const s = state.activeService;
    const title = s.title[lang] || s.title.en;

    const rawPoi = (s.documents?.poi && (s.documents.poi[lang] || s.documents.poi.en)) || [];
    const rawPoa = (s.documents?.poa && (s.documents.poa[lang] || s.documents.poa.en)) || [];
    const rawDob = (s.documents?.dob && (s.documents.dob[lang] || s.documents.dob.en)) || [];

    const poi = rawPoi.map(simplifyDocText).filter(Boolean);
    const poa = rawPoa.map(simplifyDocText).filter(Boolean);
    const dob = rawDob.map(simplifyDocText).filter(Boolean);

    let speech = "";
    if (lang === 'hi') {
      speech = `${title} के मुख्य दस्तावेज़: `;
      if (poi.length) speech += `पहचान के लिए: ${poi[0]}। `;
      if (poa.length) speech += `पते के लिए: ${poa[0]}। `;
      if (dob.length) speech += `जन्म तारीख के लिए: ${dob[0]}। `;
      speech += `सरकारी केंद्र जाने से पहले इन कागज़ों की मूल और फोटोकॉपी साथ रखें।`;
    } else if (lang === 'kn') {
      speech = `${title} ಗೆ ಬೇಕಾದ ಮುಖ್ಯ ದಾಖಲೆಗಳು: `;
      if (poi.length) speech += `ಗುರುತಿನ ಪುರಾವೆ: ${poi[0]}. `;
      if (poa.length) speech += `ವಿಳಾಸದ ಪುರಾವೆ: ${poa[0]}. `;
      if (dob.length) speech += `ಹುಟ್ಟಿದ ದಿನಾಂಕದ ಪುರಾವೆ: ${dob[0]}. `;
      speech += `ಸರ್ಕಾರಿ ಕಚೇರಿಗೆ ಹೋಗುವ ಮೊದಲು ಮೂಲ ದಾಖಲೆ ಮತ್ತು ಜೆರಾಕ್ಸ್ ಜೊತೆಯಲ್ಲಿರಲಿ.`;
    } else if (lang === 'ta') {
      speech = `${title} முக்கிய ஆவணங்கள்: `;
      if (poi.length) speech += `அடையாளச் சான்று: ${poi[0]}. `;
      if (poa.length) speech += `முகவரிச் சான்று: ${poa[0]}. `;
      if (dob.length) speech += `பிறந்த தேதி சான்று: ${dob[0]}. `;
      speech += `அரசு மையத்திற்கு செல்லும் முன் அசல் ஆவணம் மற்றும் நகல் வைத்திருக்கவும்.`;
    } else {
      speech = `Main documents for ${title}: `;
      if (poi.length) speech += `For Identity: ${poi[0]}. `;
      if (poa.length) speech += `For Address: ${poa[0]}. `;
      if (dob.length) speech += `For Date of Birth: ${dob[0]}. `;
      speech += `Keep original documents and photocopies ready before visiting the government centre.`;
    }

    speakText(speech, lang);
  }

  // --- DOCUMENT QUESTION ANSWERING LOGIC ---
  function answerDocumentQuestion(userQuestion) {
    if (!state.activeService) return;
    const s = state.activeService;
    const q = userQuestion.toLowerCase().trim();
    const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
    const title = s.title[lang] || s.title.en;

    const rawPoi = (s.documents?.poi && (s.documents.poi[lang] || s.documents.poi.en)) || [];
    const rawPoa = (s.documents?.poa && (s.documents.poa[lang] || s.documents.poa.en)) || [];
    const rawDob = (s.documents?.dob && (s.documents.dob[lang] || s.documents.dob.en)) || [];
    const rules = (s.rules && (s.rules[lang] || s.rules.en)) || [];
    const elig = (s.eligibility && (s.eligibility[lang] || s.eligibility.en)) || [];

    const poi = rawPoi.map(simplifyDocText).filter(Boolean);
    const poa = rawPoa.map(simplifyDocText).filter(Boolean);
    const dob = rawDob.map(simplifyDocText).filter(Boolean);

    let answer = "";

    // 1. Where / How to apply / portal / center
    if (q.includes('where') || q.includes('how to apply') || q.includes('portal') || q.includes('website') || q.includes('kahan') || q.includes('kidhar') || q.includes('yelli') || q.includes('enge') || q.includes('apply') || q.includes('center') || q.includes('centre') || q.includes('office') || q.includes('kendr') || q.includes('ಕೇಂದ್ರ') || q.includes('மையம்')) {
      if (lang === 'hi') {
        answer = `${title} के लिए आप नज़दीकी सीएससी जन सेवा केंद्र, ब्लॉक तहसील कार्यालय, या आधिकारिक पोर्टल पर आवेदन कर सकते हैं।`;
      } else if (lang === 'kn') {
        answer = `${title} ಗಾಗಿ ನಿಮ್ಮ ಹತ್ತಿರದ ಗ್ರಾಮ ಒನ್, ಬೆಂಗಳೂರು ಒನ್, ಸೇವಾ ಸಿಂಧು ಕೇಂದ್ರ ಅಥವಾ ನಾಡಕಚೇರಿಯಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು.`;
      } else if (lang === 'ta') {
        answer = `${title} விண்ணப்பிக்க உங்கள் அருகிலுள்ள இ-சேவை மையம் அல்லது தாலுகா அலுவலகத்தைப் பயன்படுத்தவும்.`;
      } else {
        answer = `You can apply for ${title} at your nearest CSC/Seva Kendra, Taluk office, or on the official government portal.`;
      }
    }
    // 2. Address proof / Electricity / Rent / House
    else if (q.includes('address') || q.includes('poa') || q.includes('pata') || q.includes('vilasa') || q.includes('mugavari') || q.includes('electric') || q.includes('bijli') || q.includes('current') || q.includes('bill') || q.includes('rent') || q.includes('kiraya') || q.includes('house') || q.includes('ghar') || q.includes('mane') || q.includes('veedu') || q.includes('gas')) {
      const topPoa = poa[0] || (poa.length ? poa.join(', ') : 'बिजली बिल या राशन कार्ड');
      if (lang === 'hi') {
        answer = `${title} में पते के प्रमाण के लिए: ${topPoa} मान्य है। बिजली बिल, राशन कार्ड या वोटर कार्ड ले जा सकते हैं।`;
      } else if (lang === 'kn') {
        answer = `${title} ಗೆ ವಿಳಾಸದ ಪುರಾವೆಯಾಗಿ: ${topPoa} ಸಲ್ಲಿಸಬಹುದು. ವಿದ್ಯುತ್ ಬಿಲ್ ಅಥವಾ ಪಡಿತರ ಚೀಟಿ ಮಾನ್ಯವಾಗಿದೆ.`;
      } else if (lang === 'ta') {
        answer = `${title} முகவரிச் சான்றாக: ${topPoa} ஏற்றுக்கொள்ளப்படும். மின்சார பில் அல்லது ரேஷன் அட்டை போதுமானது.`;
      } else {
        answer = `For address proof for ${title}, accepted document is: ${topPoa}. Electricity bill, ration card, or voter card is valid.`;
      }
    }
    // 3. Identity proof / Photo / Name / Card / Aadhaar
    else if (q.includes('identity') || q.includes('poi') || q.includes('pehechan') || q.includes('gurutu') || q.includes('adayaalam') || q.includes('photo') || q.includes('card') || q.includes('aadhaar') || q.includes('aadhar') || q.includes('voter') || q.includes('pan')) {
      const topPoi = poi[0] || (poi.length ? poi.join(', ') : 'आधार या वोटर कार्ड');
      if (lang === 'hi') {
        answer = `${title} में पहचान के प्रमाण के लिए: ${topPoi} मान्य है। मूल कार्ड और दो पासपोर्ट फोटो साथ रखें।`;
      } else if (lang === 'kn') {
        answer = `${title} ಗೆ ಗುರುತಿನ ಪುರಾವೆಯಾಗಿ: ${topPoi} ಸಲ್ಲಿಸಬಹುದು. ಮೂಲ ದಾಖಲೆ ಮತ್ತು 2 ಪಾಸ್‌ಪೋರ್ಟ್ ಸೈಜ್ ಫೋಟೋ ತೆಗೆದುಕೊಂಡು ಹೋಗಿ.`;
      } else if (lang === 'ta') {
        answer = `${title} அடையாளச் சான்றாக: ${topPoi} ஏற்றுக்கொள்ளப்படும். அசல் அட்டை மற்றும் 2 பாஸ்போர்ட் புகைப்படங்களை கொண்டு செல்லவும்.`;
      } else {
        answer = `For identity proof for ${title}, accepted document is: ${topPoi}. Carry the original card and 2 passport photos.`;
      }
    }
    // 4. Fee / Money / Cost / Charges
    else if (q.includes('fee') || q.includes('money') || q.includes('cost') || q.includes('paisa') || q.includes('shulka') || q.includes('katnam') || q.includes('charge') || q.includes('kitna') || q.includes('eshtu') || q.includes('evvalavu')) {
      if (lang === 'hi') {
        answer = `वाणी सेवा पूरी तरह मुफ़्त है। सरकारी केंद्र में केवल ₹25 से ₹50 की आधिकारिक सरकारी रसीद शुल्क ही लगती है, दलालों को पैसे न दें।`;
      } else if (lang === 'kn') {
        answer = `ವಾಣಿ ಸೇವೆ ಸಂಪೂರ್ಣ ಉಚಿತ ಮಾರ್ಗದರ್ಶಿ. ಸರ್ಕಾರಿ ಕೇಂದ್ರದಲ್ಲಿ ಕೇವಲ ಅಧಿಕೃತ ರಶೀದಿ ಶುಲ್ಕ (ಸಾಮಾನ್ಯವಾಗಿ ₹25-50) ನೀಡಿ, ಮಧ್ಯವರ್ತಿಗಳಿಗೆ ಹಣ ನೀಡಬೇಡಿ.`;
      } else if (lang === 'ta') {
        answer = `வாணி சேவை முற்றிலும் இலவச வழிகாட்டி. அரசு மையத்தில் அதிகாரப்பூர்வ ரசீது கட்டணத்தை (சுமார் ₹25-50) மட்டுமே செலுத்துங்கள்.`;
      } else {
        answer = `Vaani Seva is free. Pay only the nominal official government receipt fee (typically ₹25-₹50) at the counter. Do not pay middlemen.`;
      }
    }
    // 5. Time / How many days / Delivery / Validity
    else if (q.includes('time') || q.includes('day') || q.includes('din') || q.includes('dina') || q.includes('naal') || q.includes('kab') || q.includes('yaavaga') || q.includes('eppothu') || q.includes('valid') || q.includes('samay')) {
      if (lang === 'hi') {
        answer = `${title} आमतौर पर 7 से 15 कार्य दिवसों में बन जाता है। आवेदन के बाद मिली पावती रसीद से स्थिति जाँची जा सकती है।`;
      } else if (lang === 'kn') {
        answer = `${title} ಸಾಮಾನ್ಯವಾಗಿ 7 ರಿಂದ 15 ದಿನಗಳಲ್ಲಿ ದೊರೆಯುತ್ತದೆ. ರಸೀದಿಯಲ್ಲಿರುವ ಅರ್ಜಿ ಸಂಖ್ಯೆಯಿಂದ ಸ್ಥಿತಿ ತಿಳಿಯಬಹುದು.`;
      } else if (lang === 'ta') {
        answer = `${title} பொதுவாக 7 முதல் 15 வேலை நாட்களில் கிடைக்கும். ஒப்புதல் ரசீது மூலம் நிலையை சரிபார்க்கலாம்.`;
      } else {
        answer = `${title} usually takes 7 to 15 working days. You can track status using the application acknowledgment number.`;
      }
    }
    // 6. Eligibility / Who can apply
    else if (q.includes('eligib') || q.includes('who') || q.includes('kon') || q.includes('yaaru') || q.includes('yaar') || q.includes('patra')) {
      const topElig = elig[0] || 'सभी पात्र नागरिक';
      if (lang === 'hi') {
        answer = `पात्रता: ${topElig}। सही दस्तावेज़ों के साथ कोई भी नागरिक आवेदन कर सकता है।`;
      } else if (lang === 'kn') {
        answer = `ಅರ್ಹತೆ: ${topElig}. ಸರಿಯಾದ ದಾಖಲೆಗಳಿರುವ ನಾಗರಿಕರು ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು.`;
      } else if (lang === 'ta') {
        answer = `தகுதி: ${topElig}. சரியான ஆவணங்களுடன் குடிமக்கள் விண்ணப்பிக்கலாம்.`;
      } else {
        answer = `Eligibility: ${topElig}. Any eligible citizen with valid proofs can apply.`;
      }
    }
    // 6. Default general guidance
    else {
      if (lang === 'hi') {
        answer = `${title} के लिए मुख्य पहचान: ${poi[0] || 'आधार कार्ड'}, और पता: ${poa[0] || 'बिजली बिल या राशन कार्ड'} लेकर जाएँ।`;
      } else if (lang === 'kn') {
        answer = `${title} ಗಾಗಿ ಮುಖ್ಯ ಗುರುತು: ${poi[0] || 'ಆಧಾರ್ ಕಾರ್ಡ್'}, ಮತ್ತು ವಿಳಾಸ: ${poa[0] || 'ವಿದ್ಯುತ್ ಬಿಲ್ ಅಥವಾ ರೇಷನ್ ಕಾರ್ಡ್'} ತೆಗೆದುಕೊಂಡು ಹೋಗಿ.`;
      } else if (lang === 'ta') {
        answer = `${title} க்கு அடையாளச் சான்று: ${poi[0] || 'ஆதார்'}, முகவரிச் சான்று: ${poa[0] || 'மின்சார பில்'} கொண்டு செல்லவும்.`;
      } else {
        answer = `For ${title}, carry primary identity (${poi[0] || 'Aadhaar'}) and address proof (${poa[0] || 'Electricity bill/Ration card'}).`;
      }
    }

    // Display answer cleanly
    if (el.modalQuestionAnswer) {
      el.modalQuestionAnswer.innerHTML = `<strong>💡 উত্তর / उत्तर / ಉತ್ತರ / Answer:</strong><div class="mt-1 fs-6">${answer}</div>`;
      el.modalQuestionAnswer.classList.remove('d-none');
    }

    // Read aloud answer in active language
    speakText(answer, lang);
  }

  // --- USER PROFILE & HISTORY ---
  async function loadUserProfile() {
    try {
      const data = await api('/api/auth/me');
      state.user = data.user;
      renderProfile();
    } catch (err) {
      console.warn('Could not fetch user profile:', err);
      logout();
    }
  }

  function renderProfile() {
    if (!state.user) return;
    el.profileName.textContent = state.user.name;
    el.profileAccount.textContent = state.user.emailOrPhone;
    el.profileAvatar.textContent = (state.user.name || 'U').charAt(0).toUpperCase();
    el.profileLangSelect.value = state.user.preferredLanguage || state.activeLang;

    // Render search history
    const history = state.user.searchHistory || [];
    el.historyCountBadge.textContent = `${history.length} searches`;
    el.historyList.innerHTML = '';

    if (history.length === 0) {
      el.historyList.innerHTML = `
        <p class="text-muted small text-center my-3">No searched services yet. Ask a question or search above!</p>
      `;
      return;
    }

    history.forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const timeFormatted = new Date(item.searchedAt).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      const actionBadge = item.actionType === 'voice'
        ? '<span class="badge bg-danger-subtle text-danger"><i class="bi bi-mic-fill me-1"></i>Voice</span>'
        : '<span class="badge bg-primary-subtle text-primary"><i class="bi bi-eye-fill me-1"></i>Viewed</span>';

      div.innerHTML = `
        <div class="overflow-hidden me-2">
          <div class="fw-semibold text-truncate text-dark">${item.serviceTitle}</div>
          <small class="text-muted">${timeFormatted} • Lang: ${item.languageUsed.toUpperCase()}</small>
        </div>
        <div class="d-flex align-items-center gap-2">
          ${actionBadge}
          <button class="btn btn-sm btn-outline-secondary rounded-pill py-1 px-2 btn-reopen" title="Re-open checklist">
            <i class="bi bi-arrow-clockwise"></i>
          </button>
        </div>
      `;
      div.querySelector('.btn-reopen').addEventListener('click', () => {
        if (state.servicesData) {
          const service = state.servicesData.services.find(s => s.id === item.serviceId);
          if (service) openServiceDetail(service, 'view');
        }
      });
      el.historyList.appendChild(div);
    });
  }

  // --- AUTHENTICATION & SESSION ---
  function showAuthView() {
    el.authSection.classList.remove('d-none');
    el.appSection.classList.add('d-none');
    el.bottomNav.classList.add('d-none');
  }

  function showAppView() {
    el.authSection.classList.add('d-none');
    el.appSection.classList.remove('d-none');
    el.bottomNav.classList.remove('d-none');
    loadUserProfile();
    loadServicesData();
  }

  function logout() {
    stopCurrentAudio();
    state.token = '';
    state.user = null;
    localStorage.removeItem('vaani_token');
    showAuthView();
  }

  // --- VIEW SWITCHING ---
  function switchView(viewId) {
    // Immediately stop any voice playing when moving between pages/tabs
    stopCurrentAudio();

    el.views.forEach(v => v.classList.add('d-none'));
    const target = document.getElementById(viewId);
    if (target) target.classList.remove('d-none');

    el.navItems.forEach(item => {
      if (item.dataset.target === viewId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    if (viewId === 'viewProfile') {
      loadUserProfile();
    }
  }

  // --- EVENT LISTENERS INITIALIZATION ---
  function initEvents() {
    // Auth Tab Toggles
    let isSignupMode = false;
    el.tabLogin.addEventListener('click', () => {
      isSignupMode = false;
      el.tabLogin.classList.add('active');
      el.tabSignup.classList.remove('active');
      el.groupName.classList.add('d-none');
      el.groupSignupLang.classList.add('d-none');
      el.authTitle.textContent = 'Welcome Back to Vaani Seva';
      el.btnAuthSubmit.textContent = 'Sign In';
      el.authAlert.classList.add('d-none');
    });

    el.tabSignup.addEventListener('click', () => {
      isSignupMode = true;
      el.tabSignup.classList.add('active');
      el.tabLogin.classList.remove('active');
      el.groupName.classList.remove('d-none');
      el.groupSignupLang.classList.remove('d-none');
      el.authTitle.textContent = 'Create Citizen Account';
      el.btnAuthSubmit.textContent = 'Create Account';
      el.authAlert.classList.add('d-none');
    });

    // Auth Form Submission
    el.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.authAlert.classList.add('d-none');
      el.btnAuthSubmit.disabled = true;
      el.btnAuthSubmit.textContent = 'Processing...';

      const emailOrPhone = el.inputAccount.value.trim();
      const password = el.inputPassword.value;
      const name = el.inputName.value.trim();
      const preferredLanguage = el.selectSignupLang.value;

      try {
        const endpoint = isSignupMode ? '/api/auth/signup' : '/api/auth/login';
        const payload = isSignupMode
          ? { name, emailOrPhone, password, preferredLanguage }
          : { emailOrPhone, password };

        const res = await api(endpoint, { method: 'POST', body: payload });
        state.token = res.token;
        state.user = res.user;
        state.activeLang = res.user.preferredLanguage || state.activeLang;
        localStorage.setItem('vaani_token', res.token);
        localStorage.setItem('vaani_lang', state.activeLang);

        showAppView();
      } catch (err) {
        el.authAlert.textContent = err.message || 'Authentication failed.';
        el.authAlert.classList.remove('d-none');
      } finally {
        el.btnAuthSubmit.disabled = false;
        el.btnAuthSubmit.textContent = isSignupMode ? 'Create Account' : 'Sign In';
      }
    });

    // Language selector pills
    el.langPills.forEach(pill => {
      pill.addEventListener('click', () => {
        el.langPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.activeLang = pill.dataset.lang;
        localStorage.setItem('vaani_lang', state.activeLang);
        el.lblActiveLang.textContent = LANG_CONFIG[state.activeLang].label;

        // Re-render shortcuts and services
        renderQuickShortcuts();
        renderServicesGrid('all');

        // Update backend user preference if logged in
        if (state.token) {
          api('/api/auth/language', {
            method: 'PATCH',
            body: { preferredLanguage: state.activeLang }
          }).catch(() => {});
        }
      });
    });

    // Voice Mic Button
    el.btnMainMic.addEventListener('click', () => toggleSpeech());
    el.btnRetrySpeak.addEventListener('click', () => toggleSpeech());
    el.btnMiniMic.addEventListener('click', () => toggleSpeech());

    // Speaker Guide buttons
    el.btnReadWelcome.addEventListener('click', () => {
      const guideText = "Welcome to Vaani Seva. You can ask by voice in Kannada, Tamil, Hindi, or English for required documents before visiting any government centre. Tap the mic button and speak.";
      speakText(guideText, state.activeLang);
    });

    el.btnReadPrompt.addEventListener('click', () => {
      const promptText = el.voicePromptHelp.textContent;
      speakText(promptText, state.activeLang);
    });

    el.btnStopAudio.addEventListener('click', stopCurrentAudio);
    el.btnModalStopAudio.addEventListener('click', stopCurrentAudio);
    el.btnModalReadAloud.addEventListener('click', readCurrentModalAloud);

    // Stop audio immediately when service detail modal is dismissed or closed
    const modalElement = document.getElementById('serviceDetailModal');
    if (modalElement) {
      modalElement.addEventListener('hide.bs.modal', () => {
        stopCurrentAudio();
      });
    }

    // Question button inside Modal
    if (el.btnModalAskQuestion) {
      el.btnModalAskQuestion.addEventListener('click', () => {
        if (!el.modalQuestionBox) return;
        el.modalQuestionBox.classList.toggle('d-none');
        if (!el.modalQuestionBox.classList.contains('d-none')) {
          el.modalQuestionInput.focus();
        }
      });
    }

    if (el.btnCloseQuestionBox) {
      el.btnCloseQuestionBox.addEventListener('click', () => {
        el.modalQuestionBox.classList.add('d-none');
      });
    }

    if (el.btnModalQuestionSubmit) {
      el.btnModalQuestionSubmit.addEventListener('click', () => {
        const question = (el.modalQuestionInput.value || '').trim();
        if (question) {
          answerDocumentQuestion(question);
        }
      });
    }

    if (el.modalQuestionInput) {
      el.modalQuestionInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const question = (el.modalQuestionInput.value || '').trim();
          if (question) {
            answerDocumentQuestion(question);
          }
        }
      });
    }

    if (el.btnModalQuestionMic) {
      el.btnModalQuestionMic.addEventListener('click', () => {
        el.btnModalQuestionMic.classList.add('btn-danger', 'listening');
        toggleSpeech(null, (spokenText) => {
          el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
          el.modalQuestionInput.value = spokenText;
          answerDocumentQuestion(spokenText);
        });
      });
    }

    // Search and category filter
    el.searchServiceInput.addEventListener('input', (e) => {
      const text = e.target.value.trim();
      const activeCat = document.querySelector('.cat-filter.active')?.dataset.cat || 'all';
      renderServicesGrid(activeCat, text);
    });

    el.catFilters.forEach(btn => {
      btn.addEventListener('click', () => {
        el.catFilters.forEach(b => {
          b.classList.remove('btn-primary', 'active');
          b.classList.add('btn-outline-secondary');
        });
        btn.classList.add('btn-primary', 'active');
        btn.classList.remove('btn-outline-secondary');
        renderServicesGrid(btn.dataset.cat, el.searchServiceInput.value.trim());
      });
    });

    // Navigation items
    el.navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(item.dataset.target);
      });
    });

    el.linkViewAllServices.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('viewServices');
    });

    // Profile language change
    el.profileLangSelect.addEventListener('change', async (e) => {
      const newLang = e.target.value;
      state.activeLang = newLang;
      localStorage.setItem('vaani_lang', newLang);
      el.langPills.forEach(p => {
        if (p.dataset.lang === newLang) p.classList.add('active');
        else p.classList.remove('active');
      });
      el.lblActiveLang.textContent = LANG_CONFIG[newLang].label;
      if (state.token) {
        await api('/api/auth/language', {
          method: 'PATCH',
          body: { preferredLanguage: newLang }
        }).catch(() => {});
      }
      renderQuickShortcuts();
      renderServicesGrid('all');
    });

    // Logout
    el.btnLogout.addEventListener('click', logout);
  }

  // --- BOOTSTRAP INIT ---
  function init() {
    initEvents();

    // Check stored active language
    const currentConfig = LANG_CONFIG[state.activeLang] || LANG_CONFIG.mixed;
    el.lblActiveLang.textContent = currentConfig.label;
    el.langPills.forEach(p => {
      if (p.dataset.lang === state.activeLang) p.classList.add('active');
      else p.classList.remove('active');
    });

    // Check initial auth state
    if (state.token) {
      showAppView();
    } else {
      showAuthView();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
