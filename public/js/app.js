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

    btnReadWelcome: document.getElementById('btnReadWelcome'),
    lblHearGuide: document.getElementById('lblHearGuide'),
    bottomNav: document.getElementById('bottomNav'),
    navItems: document.querySelectorAll('.bottom-nav-item'),
    views: document.querySelectorAll('.app-view'),

    // Home View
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

    // Services View
    searchServiceInput: document.getElementById('searchServiceInput'),
    btnMiniMic: document.getElementById('btnMiniMic'),
    catFilters: document.querySelectorAll('.cat-filter'),
    servicesGrid: document.getElementById('servicesGrid'),

    // Profile View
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

    const utterance = new SpeechSynthesisUtterance(text);
    const config = LANG_CONFIG[langCode] || LANG_CONFIG.en;
    utterance.lang = config.fallbackSpeech || 'en-IN';
    utterance.rate = 0.95;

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
    state.recognition.lang = targetRecognitionLocale || langConfig.code || 'hi-IN';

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
      const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
      const title = matchedService.title[lang] || matchedService.title.en;

      // Speak confirmation
      const confirmationText = getLocalizedConfirmation(matchedService, state.activeLang);
      speakText(confirmationText, state.activeLang);

      // Open detail modal & save to history
      setTimeout(() => {
        openServiceDetail(matchedService, 'voice');
      }, 500);
    } else {
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      el.retryPrompt.classList.remove('d-none');
      speakText('Could not find that document. Try saying Aadhaar, PAN card, Income certificate, Ration card, or Voter ID.', 'en');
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

    // Specific intent patterns
    // Income / Income Tax Certificate
    if (raw.includes('income tax') || raw.includes('income certificate') || raw.includes('tax certificate') || raw.includes('aadaaya') || raw.includes('aadhaya') || raw.includes('aay praman') || raw.includes('varumaana')) {
      const inc = state.servicesData.services.find(s => s.id === 'income-certificate');
      if (inc) return inc;
    }

    // Direct keyword check (on both raw and cleaned query)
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

    // Token & Levenshtein / Substring matching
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
    if (service.sources) {
      el.modalSourceMeta.textContent = `Official Checklist Verified On: ${state.servicesData.verifiedOn || 'Recent'}`;
      const portalUrl = service.sources.portalUrl || service.sources.officialUrl || '#';
      el.modalSourceLinks.innerHTML = `
        <a href="${portalUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-secondary rounded-pill">
          <i class="bi bi-box-arrow-up-right me-1"></i> Visit Official Government Portal
        </a>
      `;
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

  function readCurrentModalAloud() {
    if (!state.activeService) return;
    const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
    const s = state.activeService;
    const title = s.title[lang] || s.title.en;
    const summary = s.summary[lang] || s.summary.en;

    const poiList = (s.documents?.poi && (s.documents.poi[lang] || s.documents.poi.en)) || [];
    const poaList = (s.documents?.poa && (s.documents.poa[lang] || s.documents.poa.en)) || [];
    const rulesList = (s.rules && (s.rules[lang] || s.rules.en)) || [];

    let speech = "";
    if (lang === 'hi') {
      speech = `${title}। ${summary}। आवश्यक दस्तावेज़: पहचान के प्रमाण के लिए: ${poiList.slice(0, 2).join(' या ')}। पते के प्रमाण के लिए: ${poaList.slice(0, 2).join(' या ')}। `;
      if (rulesList.length > 0) speech += `महत्वपूर्ण नियम: ${rulesList[0]}`;
    } else if (lang === 'kn') {
      speech = `${title}. ${summary}. ಅಗತ್ಯ ದಾಖಲೆಗಳು: ಗುರುತಿನ ಪುರಾವೆಗೆ: ${poiList.slice(0, 2).join(' ಅಥವಾ ')}. ವಿಳಾಸದ ಪುರಾವೆಗೆ: ${poaList.slice(0, 2).join(' ಅಥವಾ ')}. `;
      if (rulesList.length > 0) speech += `ಮುಖ್ಯ ನಿಯಮ: ${rulesList[0]}`;
    } else if (lang === 'ta') {
      speech = `${title}. ${summary}. தேவையான ஆவணங்கள்: அடையாளச் சான்றுக்கு: ${poiList.slice(0, 2).join(' அல்லது ')}. முகவரிச் சான்றுக்கு: ${poaList.slice(0, 2).join(' அல்லது ')}. `;
      if (rulesList.length > 0) speech += `முக்கிய குறிப்பு: ${rulesList[0]}`;
    } else {
      speech = `${title}. ${summary}. Here are the main required documents. For Identity proof, you can use: ${poiList.slice(0, 2).join(', or ')}. For Address proof, you can use: ${poaList.slice(0, 2).join(', or ')}. `;
      if (rulesList.length > 0) speech += `Important note: ${rulesList[0]}`;
    }

    speakText(speech, state.activeLang);
  }

  // --- DOCUMENT QUESTION ANSWERING LOGIC ---
  function answerDocumentQuestion(userQuestion) {
    if (!state.activeService) return;
    const s = state.activeService;
    const q = userQuestion.toLowerCase().trim();
    const lang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
    const title = s.title[lang] || s.title.en;

    const poi = (s.documents?.poi && (s.documents.poi[lang] || s.documents.poi.en)) || [];
    const poa = (s.documents?.poa && (s.documents.poa[lang] || s.documents.poa.en)) || [];
    const dob = (s.documents?.dob && (s.documents.dob[lang] || s.documents.dob.en)) || [];
    const rules = (s.rules && (s.rules[lang] || s.rules.en)) || [];
    const elig = (s.eligibility && (s.eligibility[lang] || s.eligibility.en)) || [];

    let answer = "";

    if (q.includes('where') || q.includes('how to apply') || q.includes('portal') || q.includes('website') || q.includes('kahan') || q.includes('yelli') || q.includes('enge') || q.includes('apply')) {
      if (s.sources?.portalUrl) {
        answer = `You can apply for ${title} on the official portal (${s.sources.portalUrl}) or at your nearest citizen service centre.`;
      } else {
        answer = `You can apply for ${title} through the authorized government office, Seva Sindhu / e-Sevai centre, or online portal.`;
      }
    } else if (q.includes('address') || q.includes('poa') || q.includes('pata') || q.includes('vilasa') || q.includes('mugavari')) {
      answer = `For address proof for ${title}, accepted papers are: ${poa.join(', ')}.`;
    } else if (q.includes('identity') || q.includes('poi') || q.includes('pehechan') || q.includes('gurutu') || q.includes('adayaalam')) {
      answer = `For identity proof for ${title}, accepted papers are: ${poi.join(', ')}.`;
    } else if (q.includes('fee') || q.includes('money') || q.includes('cost') || q.includes('paisa') || q.includes('shulka') || q.includes('katnam')) {
      answer = `Vaani Seva does not charge any fee. Official government fee will be displayed directly on the authorised portal or government counter.`;
    } else if (q.includes('salary') || q.includes('wage') || q.includes('slip') || q.includes('income') || q.includes('job') || q.includes('work')) {
      answer = rules.length > 1 ? rules[1] : `If you do not have salary slips, carry a simple self-declaration of your income for the revenue or verification officer.`;
    } else if (q.includes('eligib') || q.includes('who') || q.includes('kon') || q.includes('yaaru') || q.includes('yaar')) {
      answer = elig.join(' ') || `Any eligible resident can apply with valid proof of identity and residence.`;
    } else {
      // General overview answer
      answer = `${title}: ${s.summary[lang] || s.summary.en} Accepted identity proofs: ${poi.slice(0, 2).join(', ')}. Accepted address proofs: ${poa.slice(0, 2).join(', ')}.`;
    }

    // Display answer
    if (el.modalQuestionAnswer) {
      el.modalQuestionAnswer.innerHTML = `<strong>Answer:</strong> ${answer}`;
      el.modalQuestionAnswer.classList.remove('d-none');
    }

    // Read aloud answer cleanly
    speakText(answer, state.activeLang);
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
