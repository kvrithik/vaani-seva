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
    activeView: 'viewHome',
    navigationHistory: [],
    isModalOpen: false,
    isListening: false,
    activeAudio: null,
    recognition: null,
    activeVoiceCallback: null,
    lastTranscripts: [],
    hasDispatchedVoice: false
  };



  // Language display mapping & SpeechRecognition locales
  const LANG_CONFIG = {
    mixed: { label: 'Mixed / Everyday', code: 'hi-IN', voiceLang: 'mixed', fallbackSpeech: 'hi-IN' },
    kn: { label: 'ಕನ್ನಡ (Kannada)', code: 'kn-IN', voiceLang: 'kn', fallbackSpeech: 'kn-IN' },
    ta: { label: 'தமிழ் (Tamil)', code: 'ta-IN', voiceLang: 'ta', fallbackSpeech: 'ta-IN' },
    hi: { label: 'हिन्दी (Hindi)', code: 'hi-IN', voiceLang: 'hi', fallbackSpeech: 'hi-IN' },
    en: { label: 'English', code: 'en-IN', voiceLang: 'en', fallbackSpeech: 'en-IN' }
  };



  // Localized UI copy for the Service Detail Modal checklist & share features
  const MODAL_I18N = {
    en: {
      checklistTitle: 'Accepted Document Checklist',
      noDocsTitle: 'No Documents Required',
      poiTitle: 'Proof of Identity',
      poaTitle: 'Proof of Address',
      dobTitle: 'Proof of Date of Birth',
      readinessText: (checked, total) => `${checked} of ${total} required proofs ready`,
      readyBadge: 'All Ready',
      shareBtn: 'Share Checklist',
      sharePanelTitle: 'Share or copy checklist summary',
      shareWhatsApp: 'Share on WhatsApp',
      copySummary: 'Copy Summary',
      copied: 'Copied!',
      nativeShare: 'Share via Device',
      summaryHeader: 'Vaani Seva — Document Checklist',
      feeLabel: 'Official Fee',
      timelineLabel: 'Processing Timeline',
      docsLabel: 'Required Documents',
      portalLabel: 'Official Portal',
      backLabel: 'Back',
      clearAll: 'Clear All',
      removeItem: 'Remove item'
    },
    hi: {
      checklistTitle: 'स्वीकृत दस्तावेज़ चेकलिस्ट',
      noDocsTitle: 'कोई दस्तावेज़ आवश्यक नहीं',
      poiTitle: 'पहचान का प्रमाण',
      poaTitle: 'पते का प्रमाण',
      dobTitle: 'जन्म तिथि का प्रमाण',
      readinessText: (checked, total) => `${total} में से ${checked} आवश्यक प्रमाण तैयार`,
      readyBadge: 'सभी तैयार',
      shareBtn: 'चेकलिस्ट साझा करें',
      sharePanelTitle: 'चेकलिस्ट सारांश साझा या कॉपी करें',
      shareWhatsApp: 'WhatsApp पर साझा करें',
      copySummary: 'सारांश कॉपी करें',
      copied: 'कॉपी हो गया!',
      nativeShare: 'अन्य ऐप से साझा करें',
      summaryHeader: 'वाणी सेवा — दस्तावेज़ चेकलिस्ट',
      feeLabel: 'आधिकारिक शुल्क',
      timelineLabel: 'प्रसंस्करण समय',
      docsLabel: 'आवश्यक दस्तावेज़',
      portalLabel: 'आधिकारिक पोर्टल',
      backLabel: 'वापस',
      clearAll: 'सभी हटाएं',
      removeItem: 'आइटम हटाएं'
    },
    kn: {
      checklistTitle: 'ಸ್ವೀಕೃತ ದಾಖಲೆಗಳ ಪಟ್ಟಿ',
      noDocsTitle: 'ಯಾವುದೇ ದಾಖಲೆಗಳ ಅಗತ್ಯವಿಲ್ಲ',
      poiTitle: 'ಗುರುತಿನ ಪುರಾವೆ',
      poaTitle: 'ವಿಳಾಸದ ಪುರಾವೆ',
      dobTitle: 'ಜನ್ಮ ದಿನಾಂಕದ ಪುರಾವೆ',
      readinessText: (checked, total) => `${total} ರಲ್ಲಿ ${checked} ಅಗತ್ಯ ಪುರಾವೆಗಳು ಸಿದ್ಧ`,
      readyBadge: 'ಎಲ್ಲಾ ಸಿದ್ಧ',
      shareBtn: 'ಪಟ್ಟಿ ಹಂಚಿಕೊಳ್ಳಿ',
      sharePanelTitle: 'ಪಟ್ಟಿ ಸಾರಾಂಶವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ ಅಥವಾ ನಕಲಿಸಿ',
      shareWhatsApp: 'WhatsApp ನಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಿ',
      copySummary: 'ಸಾರಾಂಶ ನಕಲಿಸಿ',
      copied: 'ನಕಲಿಸಲಾಗಿದೆ!',
      nativeShare: 'ಸಾಧನದ ಮೂಲಕ ಹಂಚಿಕೊಳ್ಳಿ',
      summaryHeader: 'ವಾಣಿ ಸೇವಾ — ದಾಖಲೆಗಳ ಪಟ್ಟಿ',
      feeLabel: 'ಅಧಿಕೃತ ಶುಲ್ಕ',
      timelineLabel: 'ಪ್ರಕ್ರಿಯೆ ಸಮಯ',
      docsLabel: 'ಅಗತ್ಯ ದಾಖಲೆಗಳು',
      portalLabel: 'ಅಧಿಕೃತ ಜಾಲತಾಣ',
      backLabel: 'ಹಿಂದೆ',
      clearAll: 'ಎಲ್ಲಾ ತೆರವುಗೊಳಿಸಿ',
      removeItem: 'ಐಟಂ ತೆಗೆದುಹಾಕಿ'
    },
    ta: {
      checklistTitle: 'ஏற்கப்படும் ஆவணப் பட்டியல்',
      noDocsTitle: 'ஆவணங்கள் தேவையில்லை',
      poiTitle: 'அடையாளச் சான்று',
      poaTitle: 'முகவரிச் சான்று',
      dobTitle: 'பிறந்த தேதி சான்று',
      readinessText: (checked, total) => `${total} இல் ${checked} தேவையான சான்றுகள் தயார்`,
      readyBadge: 'அனைத்தும் தயார்',
      shareBtn: 'பட்டியலைப் பகிரவும்',
      sharePanelTitle: 'பட்டியல் சுருக்கத்தைப் பகிரவும் அல்லது நகலெடுக்கவும்',
      shareWhatsApp: 'WhatsApp இல் பகிரவும்',
      copySummary: 'சுருக்கத்தை நகலெடுக்கவும்',
      copied: 'நகலெடுக்கப்பட்டது!',
      nativeShare: 'சாதனம் மூலம் பகிரவும்',
      summaryHeader: 'வாணி சேவா — ஆவணப் பட்டியல்',
      feeLabel: 'அதிகாரப்பூர்வ கட்டணம்',
      timelineLabel: 'செயலாக்க காலம்',
      docsLabel: 'தேவையான ஆவணங்கள்',
      portalLabel: 'அதிகாரப்பூர்வ தளம்',
      backLabel: 'பின்செல்',
      clearAll: 'அனைத்தையும் அழி',
      removeItem: 'உருப்படியை நீக்கு'
    }
  };

  // DOM Elements
  const el = {
    // Auth & Setup
    authSection: document.getElementById('authSection'),
    appSection: document.getElementById('appSection'),
    authForm: document.getElementById('authForm'),
    authAlert: document.getElementById('authAlert'),
    authTitle: document.getElementById('authTitle'),
    authSubtitle: document.getElementById('authSubtitle'),
    tabLogin: document.getElementById('tabLogin'),
    tabSignup: document.getElementById('tabSignup'),
    signupFieldsRow: document.getElementById('signupFieldsRow'),
    groupName: document.getElementById('groupName'),
    groupSignupLang: document.getElementById('groupSignupLang'),
    inputName: document.getElementById('inputName'),
    inputAccount: document.getElementById('inputAccount'),
    inputPassword: document.getElementById('inputPassword'),
    selectSignupLang: document.getElementById('selectSignupLang'),
    btnAuthSubmit: document.getElementById('btnAuthSubmit'),
    btnTogglePassword: document.getElementById('btnTogglePassword'),
    btnContinueGuest: document.getElementById('btnContinueGuest'),

    // Home UI
    btnNearbyCenters: document.getElementById('btnNearbyCenters'),
    btnReadWelcome: document.getElementById('btnReadWelcome'),
    lblHearGuide: document.getElementById('lblHearGuide'),
    bottomNav: document.getElementById('bottomNav'),
    navItems: document.querySelectorAll('.bottom-nav-item'),
    views: document.querySelectorAll('.app-view'),
    homeBackRow: document.getElementById('homeBackRow'),
    backButtons: document.querySelectorAll('.btn-back-nav'),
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
    profileNameRow: document.getElementById('profileNameRow'),
    profileName: document.getElementById('profileName'),
    btnEditProfileName: document.getElementById('btnEditProfileName'),
    profileNameEditRow: document.getElementById('profileNameEditRow'),
    inputEditProfileName: document.getElementById('inputEditProfileName'),
    btnSaveProfileName: document.getElementById('btnSaveProfileName'),
    btnCancelProfileName: document.getElementById('btnCancelProfileName'),
    profileNameError: document.getElementById('profileNameError'),
    profileUpdateToast: document.getElementById('profileUpdateToast'),
    profileAccount: document.getElementById('profileAccount'),
    profileLangSelect: document.getElementById('profileLangSelect'),
    historyList: document.getElementById('historyList'),
    historyCountBadge: document.getElementById('historyCountBadge'),
    btnClearHistory: document.getElementById('btnClearHistory'),
    lblClearHistory: document.getElementById('lblClearHistory'),
    btnLogout: document.getElementById('btnLogout'),
    // Modal
    serviceDetailModal: new bootstrap.Modal(document.getElementById('serviceDetailModal')),
    modalCategoryBadge: document.getElementById('modalCategoryBadge'),
    serviceModalTitle: document.getElementById('serviceModalTitle'),
    modalServiceSummary: document.getElementById('modalServiceSummary'),
    btnModalReadAloud: document.getElementById('btnModalReadAloud'),
    btnModalStopAudio: document.getElementById('btnModalStopAudio'),
    btnModalAskQuestion: document.getElementById('btnModalAskQuestion'),
    btnModalShareChecklist: document.getElementById('btnModalShareChecklist'),
    lblModalShareChecklist: document.getElementById('lblModalShareChecklist'),
    modalSharePanel: document.getElementById('modalSharePanel'),
    lblSharePanelTitle: document.getElementById('lblSharePanelTitle'),
    btnCloseSharePanel: document.getElementById('btnCloseSharePanel'),
    modalSharePreview: document.getElementById('modalSharePreview'),
    btnShareWhatsApp: document.getElementById('btnShareWhatsApp'),
    lblShareWhatsApp: document.getElementById('lblShareWhatsApp'),
    btnCopySummary: document.getElementById('btnCopySummary'),
    lblCopySummary: document.getElementById('lblCopySummary'),
    btnNativeShare: document.getElementById('btnNativeShare'),
    lblNativeShare: document.getElementById('lblNativeShare'),
    shareCopyToast: document.getElementById('shareCopyToast'),
    lblShareCopied: document.getElementById('lblShareCopied'),
    modalQuestionBox: document.getElementById('modalQuestionBox'),
    btnCloseQuestionBox: document.getElementById('btnCloseQuestionBox'),
    modalQuestionInput: document.getElementById('modalQuestionInput'),
    btnModalQuestionMic: document.getElementById('btnModalQuestionMic'),
    btnModalQuestionSubmit: document.getElementById('btnModalQuestionSubmit'),
    modalQuestionAnswer: document.getElementById('modalQuestionAnswer'),
    modalEligibilityList: document.getElementById('modalEligibilityList'),
    lblModalChecklistTitle: document.getElementById('lblModalChecklistTitle'),
    lblModalNoDocsTitle: document.getElementById('lblModalNoDocsTitle'),
    checklistReadinessBar: document.getElementById('checklistReadinessBar'),
    readinessText: document.getElementById('readinessText'),
    readinessBadge: document.getElementById('readinessBadge'),
    readinessProgressWrap: document.getElementById('readinessProgressWrap'),
    readinessProgressFill: document.getElementById('readinessProgressFill'),
    lblModalPoiTitle: document.getElementById('lblModalPoiTitle'),
    lblModalPoaTitle: document.getElementById('lblModalPoaTitle'),
    lblModalDobTitle: document.getElementById('lblModalDobTitle'),
    modalPoiList: document.getElementById('modalPoiList'),
    modalPoaList: document.getElementById('modalPoaList'),
    modalDobList: document.getElementById('modalDobList'),
    modalRulesContainer: document.getElementById('modalRulesContainer'),
    modalRulesList: document.getElementById('modalRulesList'),
    modalSourceMeta: document.getElementById('modalSourceMeta'),
    modalSourceLinks: document.getElementById('modalSourceLinks'),

    // Nearby Centers Modal
    nearbyCentersModal: new bootstrap.Modal(document.getElementById('nearbyCentersModal')),
    centersLocationBanner: document.getElementById('centersLocationBanner'),
    centersResolvedAddress: document.getElementById('centersResolvedAddress'),
    btnCentersToggleSearch: document.getElementById('btnCentersToggleSearch'),
    centersManualSearchBox: document.getElementById('centersManualSearchBox'),
    centersSearchInput: document.getElementById('centersSearchInput'),
    btnCentersSearch: document.getElementById('btnCentersSearch'),
    btnCentersUseGps: document.getElementById('btnCentersUseGps'),
    centersAlert: document.getElementById('centersAlert'),
    centersLoading: document.getElementById('centersLoading'),
    centersLoadingText: document.getElementById('centersLoadingText'),
    centersList: document.getElementById('centersList')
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
  function extractRecognitionAlternatives(results) {
    const transcripts = [];
    const seen = new Set();
    let hasFinal = false;

    for (let i = 0; i < results.length; ++i) {
      if (results[i].isFinal) hasFinal = true;
    }

    // Collect primary transcript across segments, plus top alternatives from the last segment
    let primary = '';
    for (let i = 0; i < results.length; ++i) {
      primary += (results[i][0]?.transcript || '') + ' ';
    }
    primary = primary.trim();
    if (primary) {
      seen.add(primary.toLowerCase());
      transcripts.push(primary);
    }

    const lastResult = results.length > 0 ? results[results.length - 1] : null;
    if (lastResult && lastResult.length > 1) {
      const prefix = Array.from({ length: results.length - 1 }, (_, idx) => results[idx][0]?.transcript || '').join(' ').trim();
      for (let j = 1; j < lastResult.length; ++j) {
        const altPart = (lastResult[j]?.transcript || '').trim();
        const combined = prefix ? `${prefix} ${altPart}`.trim() : altPart;
        if (combined && !seen.has(combined.toLowerCase())) {
          seen.add(combined.toLowerCase());
          transcripts.push(combined);
        }
      }
    }

    return { primary, transcripts, hasFinal };
  }

  function dispatchVoiceResult(transcripts) {
    if (!transcripts || transcripts.length === 0) return;
    const primary = transcripts[0];
    if (state.activeVoiceCallback) {
      const cb = state.activeVoiceCallback;
      state.activeVoiceCallback = null;
      cb(primary);
    } else {
      handleVoiceQuery(primary, transcripts);
    }
  }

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
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      state.isListening = true;
      state.lastTranscripts = [];
      state.hasDispatchedVoice = false;
      el.btnMainMic.classList.add('listening');
      el.retryPrompt.classList.add('d-none');
      updateVoiceStatus('listening', 'Listening... Speak now');
      stopCurrentAudio();
    };

    recognition.onresult = (event) => {
      const { primary, transcripts, hasFinal } = extractRecognitionAlternatives(event.results);
      if (primary) {
        el.transcriptText.textContent = primary;
        state.lastTranscripts = transcripts;
      }

      if (hasFinal && primary && !state.hasDispatchedVoice) {
        state.hasDispatchedVoice = true;
        dispatchVoiceResult(transcripts);
      }
    };

    recognition.onerror = (event) => {
      console.warn('Speech error:', event.error);
      state.isListening = false;
      state.activeVoiceCallback = null;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
      updateVoiceStatus('ready', 'Tap Mic & Ask');

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        el.transcriptText.textContent = 'Microphone permission is blocked. Please allow mic access in your browser or use text search.';
      } else if (event.error === 'network') {
        el.transcriptText.textContent = 'Voice recognition needs an internet connection. Please check your connection or use text search.';
      } else if (event.error === 'no-speech' || event.error === 'audio-capture') {
        el.retryPrompt.classList.remove('d-none');
      }
    };

    recognition.onend = () => {
      state.isListening = false;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');

      // Fallback: if browser ended recognition with interim transcript but never emitted isFinal
      if (!state.hasDispatchedVoice && state.lastTranscripts && state.lastTranscripts.length > 0) {
        state.hasDispatchedVoice = true;
        dispatchVoiceResult(state.lastTranscripts);
        return;
      }

      state.activeVoiceCallback = null;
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
      state.activeVoiceCallback = null;
      el.btnMainMic.classList.remove('listening');
      if (el.btnModalQuestionMic) el.btnModalQuestionMic.classList.remove('btn-danger', 'listening');
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      return;
    }

    stopCurrentAudio();
    state.activeVoiceCallback = typeof onResultCallback === 'function' ? onResultCallback : null;
    state.lastTranscripts = [];
    state.hasDispatchedVoice = false;

    const langConfig = LANG_CONFIG[state.activeLang] || LANG_CONFIG.mixed;
    const requestedLocale = targetRecognitionLocale || langConfig.code || 'hi-IN';

    // Explicitly configure speech recognition language for accuracy
    state.recognition.lang = requestedLocale;

    el.transcriptText.textContent = 'Listening... Speak now.';
    try {
      state.recognition.start();
    } catch (err) {
      try {
        state.recognition.stop();
      } catch (e) { }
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
  async function handleVoiceQuery(query, alternatives = []) {
    updateVoiceStatus('processing', 'Understanding...');

    if (!state.servicesData) {
      await loadServicesData().catch(() => {});
    }

    const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
    const candidates = [query, ...(Array.isArray(alternatives) ? alternatives : [])]
      .map(q => String(q || '').trim())
      .filter(Boolean);

    // 1. Fast built-in local phonetic & multilingual matcher across all recognition alternatives
    let matchedService = null;
    for (const candidate of candidates) {
      matchedService = findMatchingService(candidate);
      if (matchedService) break;
    }

    // 2. Fallback to AI intent detection for unusual or free-form phrasing
    if (!matchedService) {
      try {
        const aiRes = await fetch('/api/ai/intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, alternatives: candidates.slice(1), lang: state.activeLang })
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          if (aiData.serviceId && state.servicesData) {
            matchedService = state.servicesData.services.find(s => s.id === aiData.serviceId) || null;
          }
        }
      } catch (e) {
        console.warn('AI intent failed:', e.message);
      }
    }

    if (matchedService) {
      el.retryPrompt.classList.add('d-none');
      // Open modal first so openServiceDetail's stopCurrentAudio() does not cut off the confirmation voice
      openServiceDetail(matchedService, 'voice');
      const confirmationText = getLocalizedConfirmation(matchedService, lang);
      speakText(confirmationText, lang);
    } else {
      updateVoiceStatus('ready', 'Tap Mic & Ask');
      el.retryPrompt.classList.remove('d-none');
      let notFoundMsg = "Could not find that service. Please try saying: Aadhaar, PAN card, Caste certificate, Income certificate, or Ration card.";
      if (lang === 'hi') {
        notFoundMsg = "सेवा नहीं मिली। कृपया बोलें: आधार, पैन कार्ड, जाति प्रमाण पत्र, आय प्रमाण पत्र, या राशन कार्ड।";
      } else if (lang === 'kn') {
        notFoundMsg = "ಸೇವೆ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಹೇಳಿ: ಆಧಾರ್, ಪ್ಯಾನ್ ಕಾರ್ಡ್, ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ, ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ, ಅಥವಾ ಪಡಿತರ ಚೀಟಿ.";
      } else if (lang === 'ta') {
        notFoundMsg = "சேவை கிடைக்கவில்லை. கூறவும்: ஆதார், பான் கார்டு, சாதிச் சான்றிதழ், வருமானச் சான்றிதழ், அல்லது ரேஷன் கார்டு.";
      }
      speakText(notFoundMsg, lang);
    }
  }

  // Normalization helper (removes common filler words like "please", "open", "show me", "i need", etc.)
  function cleanQuery(text) {
    if (!text) return '';
    return text.toLowerCase()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()?'"।]/g, ' ')
      .replace(/\b(open|show|i need|need|want|give me|tell me|about|details of|certificate of|can i get|apply for|what are documents for|how to|where to|please|chahiye|dikhao|kholo|batao|kaise|kahan|beku|kodi|heli|venduma|venum|the|a|an|for|my|of|to|in|on)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isAsciiWordChar(code) {
    return (code >= 48 && code <= 57) || (code >= 97 && code <= 122);
  }

  // Match ASCII terms with word boundaries so short tokens like "pan", "dl", "sc", "st"
  // do not match inside unrelated words (e.g. "panchayat", "company", "test", "first").
  function containsTerm(text, term) {
    if (!text || !term) return false;
    const t = term.toLowerCase().trim();
    if (!t) return false;
    if (/^[a-z0-9\s]+$/.test(t)) {
      let pos = 0;
      while (pos <= text.length - t.length) {
        const idx = text.indexOf(t, pos);
        if (idx === -1) return false;
        const beforeOk = idx === 0 || !isAsciiWordChar(text.charCodeAt(idx - 1));
        const afterIdx = idx + t.length;
        const afterOk = afterIdx === text.length || !isAsciiWordChar(text.charCodeAt(afterIdx));
        if (beforeOk && afterOk) return true;
        pos = idx + 1;
      }
      return false;
    }
    return text.includes(t);
  }

  const GENERIC_QUERY_TOKENS = new Set([
    'new', 'card', 'apply', 'form', 'update', 'change', 'correct', 'correction',
    'certificate', 'praman', 'patra', 'pramanapatra', 'number', 'details',
    'document', 'documents', 'service', 'services', 'seva', 'online', 'status',
    'check', 'download', 'reprint', 'add', 'member', 'family', 'name', 'dob',
    'birth', 'date', 'gender', 'email', 'address', 'mobile', 'phone', 'tax',
    'old', 'age', 'for', 'the', 'and', 'with', 'from', 'how', 'what', 'where'
  ]);

  function findMatchingService(queryText) {
    if (!state.servicesData || !state.servicesData.services) return null;
    const services = state.servicesData.services;
    const raw = queryText.toLowerCase().trim();
    const cleaned = cleanQuery(queryText);
    const findById = (id) => services.find(s => s.id === id) || null;

    // 1. Specific Sub-Service & High-Priority Intent Matches (most specific first)
    const hasAadhaar = ['aadhaar', 'aadhar', 'adhar', 'adar', 'aadar', 'other card', 'आधार', 'आदार', 'अधार', 'ಆಧಾರ್', 'ಆದಾರ್', 'ஆதார்', 'ஆதர்'].some(t => containsTerm(raw, t));
    if (hasAadhaar) {
      if (['mobile', 'phone', 'मोबाइल', 'फोन', 'नंबर', 'ಮೊಬೈಲ್', 'ಫೋನ್', 'ನಂಬರ್', 'கைபேசி', 'போன்', 'நம்பர்', 'மொபைல்'].some(t => containsTerm(raw, t))) {
        const m = findById('aadhaar-mobile');
        if (m) return m;
      }
      if (['demographic', 'name', 'dob', 'birth', 'gender', 'email', 'नाम', 'जन्मतिथि', 'नेम', 'बर्थ', 'जेंडर', 'ಹೆಸರು', 'ಜನ್ಮ', 'ಲಿಂಗ', 'ನೇಮ್', 'பெயர்', 'பிறந்த'].some(t => containsTerm(raw, t))) {
        const m = findById('aadhaar-demographic');
        if (m) return m;
      }
      const aadh = findById('aadhaar-address');
      if (aadh) return aadh;
    }

    const hasPan = ['pan', 'pancard', 'pan card', 'pen card', 'पैन', 'पेन', 'ಪ್ಯಾನ್', 'ಪಾನ್', 'பான்', 'பேன்'].some(t => containsTerm(raw, t));
    if (hasPan) {
      if (['correction', 'correct', 'update', 'change', 'reprint', 'lost', 'सुधार', 'सुधारो', 'करेक्शन', 'अपडेट', 'ಚೇಂಜ್', 'ತಿದ್ದುಪಡಿ', 'ಕರೆಕ್ಷನ್', 'திருத்தம்', 'அப்டேட்'].some(t => containsTerm(raw, t))) {
        const m = findById('pan-correction');
        if (m) return m;
      }
      const pan = findById('pan-new');
      if (pan) return pan;
    }

    // Ration Card (check "add member" before "new ration")
    if (['ration', 'rashan', 'russian card', 'राशन', 'रासन', 'ಪಡಿತರ', 'ರೇಷನ್', 'ரேஷன்', 'ரேசன்', 'food card', 'bpl card'].some(t => containsTerm(raw, t))) {
      if (['member', 'add', 'family', 'child', 'सदस्य', 'ऐड', 'फैमिली', 'ಸದಸ್ಯ', 'ಸೇರಿಸು', 'ಕುಟುಂಬ', 'உறுப்பினர்', 'சேர்'].some(t => containsTerm(raw, t))) {
        const m = findById('ration-member');
        if (m) return m;
      }
      const rat = findById('ration-new');
      if (rat) return rat;
    }

    // Driving Licence (support both "licence" and US "license")
    if (['driving', 'licence', 'license', 'dl', 'driver', 'ड्राइविंग', 'लाइसेंस', 'लाइसेन्स', 'ड्राइवर', 'ಚಾಲನಾ', 'ಪರವಾನಗಿ', 'ಡ್ರೈವಿಂಗ್', 'ಲೈಸೆನ್ಸ್', 'வாகன', 'உரிமம்', 'டிரைவிங்', 'லைசென்ஸ்'].some(t => containsTerm(raw, t))) {
      const dl = findById('driving-licence');
      if (dl) return dl;
    }

    // Passport
    if (['passport', 'pass port', 'tatkal', 'पासपोर्ट', 'पास पोर्ट', 'तत्काल', 'पारपत्र', 'ಪಾಸ್‌ಪೋರ್ಟ್', 'ಪಾಸ್ಪೋರ್ಟ್', 'ತತ್ಕಾಲ್', 'கடவுச்சீட்டு', 'பாஸ்போர்ட்'].some(t => containsTerm(raw, t))) {
      const pp = findById('passport');
      if (pp) return pp;
    }

    // Income Certificate
    if (['income tax', 'income certificate', 'income', 'in come', 'tax certificate', 'aadaaya', 'aadaya', 'aadhaya', 'aay praman', 'varumaana', 'इनकम', 'इंकम', 'வருமான', 'இன்கம்', 'ಆದಾಯ', 'ಇನ್ಕಮ್', 'ಇನ್‌ಕಮ್', 'आय प्रमाण', 'आय'].some(t => containsTerm(raw, t))) {
      const inc = findById('income-certificate');
      if (inc) return inc;
    }

    // Caste Certificate
    if (['caste', 'cast certificate', 'cost certificate', 'jaati', 'jati', 'jaathi', 'obc', 'sc st', 'कास्ट', 'कैस्ट', 'जाति', 'जाती', 'சாதி', 'ஜாஸ்தி', 'காஸ்ட்', 'ಜಾತಿ', 'ಕಾಸ್ಟ್', 'ಕ್ಯಾಸ್ಟ್', 'community'].some(t => containsTerm(raw, t))) {
      const cst = findById('caste-certificate');
      if (cst) return cst;
    }

    // Voter ID / Election Card
    if (['voter', 'epic', 'election', 'chunav', 'matdata', 'water id', 'water card', 'वोटर', 'मतदाता', 'इलेक्शन', 'चुनाव', 'ವೋಟರ್', 'ಮತದಾರ', 'ಎಲೆಕ್ಷನ್', 'வாக்காளர்', 'வோட்டர்', 'தேர்தல்'].some(t => containsTerm(raw, t))) {
      const vot = findById('voter-id');
      if (vot) return vot;
    }

    // Old Age Pension
    if (['pension', 'vridha', 'vruddha', 'nsap', 'senior citizen', 'पेंशन', 'बुढ़ापा', 'वृद्धावस्था', 'ओल्ड एज', 'ಪಿಂಚಣಿ', 'ವಿಧವಾ', 'ಪೆನ್ಷನ್', 'முதியோர்', 'ஓய்வூதியம்', 'பென்ஷன்'].some(t => containsTerm(raw, t))) {
      const pen = findById('pension-oldage');
      if (pen) return pen;
    }

    // 2. Direct phrase/keyword check using word-boundary-aware matching (score best match, not first)
    let bestService = null;
    let bestScore = 0;

    for (const service of services) {
      let score = 0;
      if (service.keywords) {
        for (const kw of service.keywords) {
          const k = kw.toLowerCase().trim();
          if (!k || GENERIC_QUERY_TOKENS.has(k)) continue;
          if (containsTerm(raw, k) || (cleaned && containsTerm(cleaned, k))) {
            score = Math.max(score, k.includes(' ') ? 10 : 6);
          }
        }
      }
      for (const lang of ['en', 'hi', 'kn', 'ta']) {
        if (service.title && service.title[lang]) {
          const t = service.title[lang].toLowerCase();
          if (containsTerm(raw, t) || (cleaned && containsTerm(cleaned, t))) {
            score = Math.max(score, 12);
          }
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestService = service;
      }
    }

    if (bestService) return bestService;

    // 3. Distinctive token scoring (skip generic words like "card", "new", "update", "apply"
    // so they never hijack to the first service in the list; let AI intent handle ambiguous queries)
    const tokens = (cleaned || raw)
      .split(/\s+/)
      .filter(w => w.length >= 3 && !GENERIC_QUERY_TOKENS.has(w));

    if (tokens.length === 0) return null;

    for (const service of services) {
      let score = 0;
      const kws = (service.keywords || []).map(k => k.toLowerCase());
      const titles = ['en', 'hi', 'kn', 'ta']
        .map(lang => (service.title && service.title[lang] ? service.title[lang].toLowerCase() : ''))
        .filter(Boolean);

      for (const token of tokens) {
        if (kws.some(k => containsTerm(k, token))) {
          score += 3;
        } else if (titles.some(t => containsTerm(t, token))) {
          score += 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestService = service;
      }
    }

    return bestScore > 0 ? bestService : null;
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
    const popularIds = ['aadhaar-address', 'pan-new', 'ration-new', 'voter-id'];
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
        <div class="service-card" role="button" tabindex="0" style="cursor: pointer;">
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
      const cardEl = col.querySelector('.service-card');
      cardEl.addEventListener('click', () => {
        openServiceDetail(service, 'search');
      });
      cardEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openServiceDetail(service, 'search');
        }
      });
      el.servicesGrid.appendChild(col);
    });
  }

  // --- SERVICE DETAIL MODAL ---
  let shareCopyToastTimer = null;

  function getModalLang(rawLang = state.activeLang) {
    const resolved = rawLang === 'mixed' ? 'en' : rawLang;
    return MODAL_I18N[resolved] ? resolved : 'en';
  }

  function getModalCopy(rawLang = state.activeLang) {
    return MODAL_I18N[getModalLang(rawLang)];
  }

  function toArray(val) {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim()) return [val.trim()];
    return [];
  }

  function applyBackButtonTranslations(lang = state.activeLang) {
    const t = getModalCopy(lang);
    const label = t.backLabel || 'Back';
    el.backButtons.forEach(btn => {
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      const span = btn.querySelector('.btn-back-label');
      if (span) span.textContent = label;
    });
    if (el.lblClearHistory) {
      el.lblClearHistory.textContent = t.clearAll || 'Clear All';
    }
    if (el.btnClearHistory) {
      el.btnClearHistory.setAttribute('aria-label', t.clearAll || 'Clear All');
    }
    if (el.historyList) {
      const removeLabel = t.removeItem || 'Remove item';
      el.historyList.querySelectorAll('.btn-history-delete').forEach(btn => {
        btn.setAttribute('aria-label', removeLabel);
        btn.setAttribute('title', removeLabel);
      });
    }
  }

  function applyModalTranslations(lang) {
    const t = getModalCopy(lang);
    applyBackButtonTranslations(lang);
    if (el.lblModalChecklistTitle) el.lblModalChecklistTitle.textContent = t.checklistTitle;
    if (el.lblModalNoDocsTitle) el.lblModalNoDocsTitle.textContent = t.noDocsTitle;
    if (el.lblModalPoiTitle) el.lblModalPoiTitle.textContent = t.poiTitle;
    if (el.lblModalPoaTitle) el.lblModalPoaTitle.textContent = t.poaTitle;
    if (el.lblModalDobTitle) el.lblModalDobTitle.textContent = t.dobTitle;
    if (el.lblModalShareChecklist) el.lblModalShareChecklist.textContent = t.shareBtn;
    if (el.lblSharePanelTitle) {
      el.lblSharePanelTitle.innerHTML = `<i class="bi bi-send-check-fill me-1"></i> ${t.sharePanelTitle}`;
    }
    if (el.lblShareWhatsApp) el.lblShareWhatsApp.textContent = t.shareWhatsApp;
    if (el.lblCopySummary) el.lblCopySummary.textContent = t.copySummary;
    if (el.lblShareCopied) el.lblShareCopied.textContent = t.copied;
    if (el.lblNativeShare) el.lblNativeShare.textContent = t.nativeShare;
  }

  function buildChecklistShareSummary(service, rawLang = state.activeLang) {
    if (!service) return '';
    const lang = getModalLang(rawLang);
    const t = getModalCopy(lang);
    const title = (service.title && (service.title[lang] || service.title.en)) || '';
    const fee = (service.officialFee && (service.officialFee[lang] || service.officialFee.en)) || '-';
    const timeline = (service.processingTime && (service.processingTime[lang] || service.processingTime.en)) || '-';
    const srcObj = service.officialSource || service.source || service.sources;
    const portalUrl = (srcObj && (srcObj.portalUrl || srcObj.officialUrl || srcObj.statusCheckUrl)) || 'https://www.india.gov.in';

    const lines = [
      t.summaryHeader,
      title,
      '',
      `${t.feeLabel}: ${fee}`,
      `${t.timelineLabel}: ${timeline}`,
      ''
    ];

    if (service.noDocumentsRequired) {
      const reason = (service.noDocReason && (service.noDocReason[lang] || service.noDocReason.en)) || t.noDocsTitle;
      lines.push(`${t.noDocsTitle}: ${reason}`);
    } else {
      lines.push(`${t.docsLabel}:`);
      const sections = [
        { code: 'POI', title: t.poiTitle, items: toArray(service.documents?.poi && (service.documents.poi[lang] || service.documents.poi.en)) },
        { code: 'POA', title: t.poaTitle, items: toArray(service.documents?.poa && (service.documents.poa[lang] || service.documents.poa.en)) },
        { code: 'DOB', title: t.dobTitle, items: toArray(service.documents?.dob && (service.documents.dob[lang] || service.documents.dob.en)) }
      ];
      sections.forEach(sec => {
        if (!sec.items.length) return;
        lines.push(`${sec.code} — ${sec.title}:`);
        sec.items.forEach(doc => lines.push(`• ${doc}`));
      });
    }

    lines.push('');
    lines.push(`${t.portalLabel}: ${portalUrl}`);
    return lines.join('\n').trim();
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback below for non-secure or restricted contexts
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function resetSharePanel() {
    if (shareCopyToastTimer) {
      clearTimeout(shareCopyToastTimer);
      shareCopyToastTimer = null;
    }
    if (el.shareCopyToast) el.shareCopyToast.classList.add('d-none');
    if (el.modalSharePanel) el.modalSharePanel.classList.add('d-none');
    if (el.modalSharePreview) el.modalSharePreview.textContent = '';
    if (el.btnShareWhatsApp) el.btnShareWhatsApp.href = '#';
    if (el.btnNativeShare) {
      el.btnNativeShare.classList.toggle('d-none', typeof navigator.share !== 'function');
    }
  }

  function openServiceDetail(service, actionType = 'view') {
    // Stop any existing speech before opening/switching document modal
    stopCurrentAudio();

    state.activeService = service;
    const lang = getModalLang();
    applyModalTranslations(lang);
    resetSharePanel();

    el.modalCategoryBadge.textContent = service.category.toUpperCase();
    el.serviceModalTitle.textContent = service.title[lang] || service.title.en;
    el.modalServiceSummary.textContent = service.summary[lang] || service.summary.en;

    // Quick Facts
    const feeText = (service.officialFee && (service.officialFee[lang] || service.officialFee.en)) || 'As per official fee schedule';
    const timeText = (service.processingTime && (service.processingTime[lang] || service.processingTime.en)) || '7-15 days';
    const modeText = (service.applicationMode && (service.applicationMode[lang] || service.applicationMode.en)) || 'Online & Offline';

    const factFeeEl = document.getElementById('modalFactFee');
    const factTimeEl = document.getElementById('modalFactTime');
    const factModeEl = document.getElementById('modalFactMode');
    if (factFeeEl) factFeeEl.textContent = feeText;
    if (factTimeEl) factTimeEl.textContent = timeText;
    if (factModeEl) factModeEl.textContent = modeText;

    // Eligibility list
    el.modalEligibilityList.innerHTML = '';
    const elig = (service.eligibility && (service.eligibility[lang] || service.eligibility.en)) || [];
    elig.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      el.modalEligibilityList.appendChild(li);
    });

    // No documents required banner vs document cards
    const noDocsBanner = document.getElementById('modalNoDocsBanner');
    const noDocsReasonEl = document.getElementById('modalNoDocsReason');
    const docCardsContainer = document.getElementById('modalDocCardsContainer');

    if (service.noDocumentsRequired) {
      if (noDocsBanner) noDocsBanner.classList.remove('d-none');
      if (docCardsContainer) docCardsContainer.classList.add('d-none');
      if (noDocsReasonEl) {
        noDocsReasonEl.textContent = (service.noDocReason && (service.noDocReason[lang] || service.noDocReason.en)) || 'No documents required.';
      }
    } else {
      if (noDocsBanner) noDocsBanner.classList.add('d-none');
      if (docCardsContainer) docCardsContainer.classList.remove('d-none');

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
    }

    // Rules / Important Government Instructions list
    el.modalRulesList.innerHTML = '';
    const rules = (service.govtInstructions && (service.govtInstructions[lang] || service.govtInstructions.en)) || (service.rules && (service.rules[lang] || service.rules.en)) || [];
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

    // Sources Transparency & Official Footer / In-App Tracking Guide
    const sourceAuthorityEl = document.getElementById('modalSourceAuthority');
    el.modalSourceLinks.innerHTML = '';
    const srcObj = service.officialSource || service.source || service.sources;

    const trackingPanel = document.getElementById('modalTrackingPanel');
    const trackingRefBadge = document.getElementById('modalTrackingRefBadge');
    const trackingStepsList = document.getElementById('modalTrackingStepsList');
    const btnCopyTrackingUrl = document.getElementById('btnCopyTrackingUrl');
    const btnOpenTrackingPortal = document.getElementById('btnOpenTrackingPortal');
    const copyToast = document.getElementById('copyToast');
    const closeTrackingBtn = document.getElementById('btnCloseTrackingPanel');

    if (trackingPanel) trackingPanel.classList.add('d-none'); // start collapsed

    const trackingUrl = (srcObj && (srcObj.statusCheckUrl || srcObj.portalUrl)) || 'https://www.india.gov.in';

    if (service.trackingInfo) {
      const refTypeText = (service.trackingInfo.refType && (service.trackingInfo.refType[lang] || service.trackingInfo.refType.en)) || 'Application Reference Number';
      if (trackingRefBadge) trackingRefBadge.textContent = `Required Ref: ${refTypeText}`;

      if (trackingStepsList) {
        trackingStepsList.innerHTML = '';
        const steps = (service.trackingInfo.steps && (service.trackingInfo.steps[lang] || service.trackingInfo.steps.en)) || [];
        steps.forEach(st => {
          const li = document.createElement('li');
          li.textContent = st;
          trackingStepsList.appendChild(li);
        });
      }
    }

    if (btnOpenTrackingPortal) {
      btnOpenTrackingPortal.href = trackingUrl;
    }

    if (btnCopyTrackingUrl) {
      const newBtn = btnCopyTrackingUrl.cloneNode(true);
      btnCopyTrackingUrl.parentNode.replaceChild(newBtn, btnCopyTrackingUrl);
      newBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(trackingUrl).then(() => {
          if (copyToast) {
            copyToast.classList.remove('d-none');
            setTimeout(() => copyToast.classList.add('d-none'), 3000);
          }
        }).catch(() => {
          prompt('Copy tracking URL:', trackingUrl);
        });
      });
    }

    if (closeTrackingBtn) {
      const newClose = closeTrackingBtn.cloneNode(true);
      closeTrackingBtn.parentNode.replaceChild(newClose, closeTrackingBtn);
      newClose.addEventListener('click', () => {
        if (trackingPanel) trackingPanel.classList.add('d-none');
      });
    }

    if (srcObj) {
      const authName = (srcObj.authorityName && (srcObj.authorityName[lang] || srcObj.authorityName.en)) || 'Government of India';
      if (sourceAuthorityEl) sourceAuthorityEl.textContent = `Issuing Authority: ${authName}`;

      const portalUrl = srcObj.portalUrl || srcObj.officialUrl || '#';

      // Visit Official Portal button (External .gov.in)
      const btnPortal = document.createElement('a');
      btnPortal.href = portalUrl;
      btnPortal.target = '_blank';
      btnPortal.rel = 'noopener noreferrer';
      btnPortal.className = 'btn btn-sm btn-primary rounded-pill px-3';
      btnPortal.innerHTML = `<i class="bi bi-box-arrow-up-right me-1"></i> Visit Official Portal ↗`;
      el.modalSourceLinks.appendChild(btnPortal);

      // Track Status button (Toggles In-App Tracking Guide Panel)
      const btnTrackToggle = document.createElement('button');
      btnTrackToggle.className = 'btn btn-sm btn-outline-success rounded-pill px-3';
      btnTrackToggle.innerHTML = `<i class="bi bi-search me-1"></i> Track Status`;
      btnTrackToggle.addEventListener('click', () => {
        if (trackingPanel) {
          trackingPanel.classList.toggle('d-none');
          if (!trackingPanel.classList.contains('d-none')) {
            trackingPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      });
      el.modalSourceLinks.appendChild(btnTrackToggle);

      if (Array.isArray(srcObj.links) && srcObj.links.length > 0) {
        srcObj.links.forEach(lnk => {
          const lbl = (lnk.label && (lnk.label[lang] || lnk.label.en)) || 'Official Link';
          const a = document.createElement('a');
          a.href = lnk.url || '#';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'btn btn-sm btn-outline-secondary rounded-pill';
          a.innerHTML = `<i class="bi bi-link-45deg me-1"></i> ${lbl}`;
          el.modalSourceLinks.appendChild(a);
        });
      }
    }

    // Reset question box
    if (el.modalQuestionBox) el.modalQuestionBox.classList.add('d-none');
    if (el.modalQuestionAnswer) el.modalQuestionAnswer.classList.add('d-none');
    if (el.modalQuestionInput) el.modalQuestionInput.value = '';

    if (!state.isModalOpen) {
      state.navigationHistory.push({
        view: state.activeView,
        scrollY: window.scrollY,
        type: 'modal'
      });
      state.isModalOpen = true;
      if (window.history && typeof window.history.pushState === 'function') {
        window.history.pushState(
          {
            view: state.activeView,
            modal: true,
            serviceId: service.id,
            depth: state.navigationHistory.length
          },
          '',
          `#service-${service.id}`
        );
      }
      updateBackButtonsVisibility();
    }

    el.serviceDetailModal.show();

    // Record action to backend history or guest localStorage fallback
    if (state.token) {
      api('/api/services/history', {
        method: 'POST',
        body: {
          serviceId: service.id,
          actionType: actionType,
          languageUsed: state.activeLang
        }
      }).catch(err => console.warn('History record failed:', err));
    } else {
      recordGuestHistory(service, actionType);
    }
  }

  function simplifyDocText(text) {
    if (!text) return '';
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

    const fee = (s.officialFee && (s.officialFee[lang] || s.officialFee.en)) || '';
    const time = (s.processingTime && (s.processingTime[lang] || s.processingTime.en)) || '';
    const mode = (s.applicationMode && (s.applicationMode[lang] || s.applicationMode.en)) || '';

    const labels = {
      hi: {
        intro: `${title} के लिए आधिकारिक शुल्क: ${fee}। समय: ${time}। आवेदन का तरीका: ${mode}।`,
        elig: 'पात्रता:',
        noDocs: 'इस सेवा के लिए कोई दस्तावेज़ आवश्यक नहीं है।',
        poi: 'पहचान प्रमाण:',
        poa: 'पते का प्रमाण:',
        dob: 'जन्म तिथि प्रमाण:',
        inst: 'महत्वपूर्ण सरकारी निर्देश:'
      },
      kn: {
        intro: `${title} ಅಧಿಕೃತ ಶುಲ್ಕ: ${fee}. ಸಮಯ: ${time}. ವಿಧಾನ: ${mode}.`,
        elig: 'ಅರ್ಹತೆ:',
        noDocs: 'ಈ ಸೇವೆಗೆ ಯಾವುದೇ ದಾಖಲೆಗಳ ಅಗತ್ಯವಿಲ್ಲ.',
        poi: 'ಗುರುತಿನ ಪುರಾವೆ:',
        poa: 'ವಿಳಾಸದ ಪುರಾವೆ:',
        dob: 'ಜನ್ಮ ದಿನಾಂಕದ ಪುರಾವೆ:',
        inst: 'ಪ್ರಮುಖ ಸರ್ಕಾರಿ ಸೂಚನೆಗಳು:'
      },
      ta: {
        intro: `${title} கட்டணம்: ${fee}. காலம்: ${time}. முறை: ${mode}.`,
        elig: 'தகுதி:',
        noDocs: 'இந்த சேவைக்கு ஆவணங்கள் எதுவும் தேவையில்லை.',
        poi: 'அடையாளச் சான்று:',
        poa: 'முகவரிச் சான்று:',
        dob: 'பிறந்த தேதி சான்று:',
        inst: 'முக்கிய அரசு அறிவுறுத்தல்கள்:'
      },
      en: {
        intro: `Official details for ${title}: Official fee is ${fee}. Processing time is ${time}. Application mode is ${mode}.`,
        elig: 'Eligibility:',
        noDocs: 'No documents are required for this service.',
        poi: 'Proof of Identity:',
        poa: 'Proof of Address:',
        dob: 'Date of Birth Proof:',
        inst: 'Important Government Instructions:'
      }
    };

    const t = labels[lang] || labels.en;
    const parts = [t.intro];

    const elig = (s.eligibility && (s.eligibility[lang] || s.eligibility.en)) || [];
    if (elig.length) {
      parts.push(`${t.elig} ${elig.join('. ')}.`);
    }

    if (s.noDocumentsRequired) {
      const reason = (s.noDocReason && (s.noDocReason[lang] || s.noDocReason.en)) || t.noDocs;
      parts.push(reason);
    } else {
      const poi = (s.documents?.poi && (s.documents.poi[lang] || s.documents.poi.en)) || [];
      if (poi.length) parts.push(`${t.poi} ${poi.map(simplifyDocText).join(', ')}.`);

      const poa = (s.documents?.poa && (s.documents.poa[lang] || s.documents.poa.en)) || [];
      if (poa.length) parts.push(`${t.poa} ${poa.map(simplifyDocText).join(', ')}.`);

      const dob = (s.documents?.dob && (s.documents.dob[lang] || s.documents.dob.en)) || [];
      if (dob.length) parts.push(`${t.dob} ${dob.map(simplifyDocText).join(', ')}.`);
    }

    const inst = (s.govtInstructions && (s.govtInstructions[lang] || s.govtInstructions.en)) || (s.rules && (s.rules[lang] || s.rules.en)) || [];
    if (inst.length) {
      parts.push(`${t.inst} ${inst.join('. ')}.`);
    }

    speakText(parts.join(' '), lang);
  }

  // --- DOCUMENT QUESTION ANSWERING (AI-powered) ---
  async function answerDocumentQuestion(userQuestion) {
    if (!userQuestion || !userQuestion.trim()) return;
    const lang = state.activeLang === 'mixed' ? 'hi' : state.activeLang;
    const serviceId = state.activeService ? state.activeService.id : null;

    // Show loading state
    if (el.modalQuestionAnswer) {
      const loadingText = {
        kn: '⏳ ಉತ್ತರ ಹುಡುಕುತ್ತಿದ್ದೇನೆ...',
        ta: '⏳ பதில் தேடுகிறேன்...',
        hi: '⏳ उत्तर खोज रहे हैं...',
        en: '⏳ Finding answer...'
      }[lang] || '⏳ Finding answer...';
      el.modalQuestionAnswer.innerHTML = `<em class="text-muted">${loadingText}</em>`;
      el.modalQuestionAnswer.classList.remove('d-none');
    }

    let answer = '';
    let keyMissing = false;
    try {
      const aiRes = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId, question: userQuestion, lang })
      });
      if (aiRes.ok) {
        const aiData = await aiRes.json();
        answer = aiData.answer || '';
        keyMissing = Boolean(aiData.keyMissing);
      }
    } catch (e) {
      console.warn('AI ask failed:', e.message);
    }

    // Fallback: use offline checklist matching if AI key is not set or unavailable
    if (!answer) {
      answer = legacyAnswerQuestion(userQuestion, lang);
    }

    if (!answer) {
      if (keyMissing) {
        answer = {
          kn: 'AI ಕೀ (GEMINI_API_KEY) ಸೆಟ್ ಮಾಡಿಲ್ಲ. ದಯವಿಟ್ಟು ಶುಲ್ಕ, ವಿಳಾಸ, ಗುರುತು ಅಥವಾ ಸಮಯದ ಬಗ್ಗೆ ಕೇಳಿ.',
          ta: 'AI விசை (GEMINI_API_KEY) அமைக்கப்படவில்லை. கட்டணம், முகவரி, அடையாளம் அல்லது நேரம் பற்றி கேளுங்கள்.',
          hi: 'AI कुंजी (GEMINI_API_KEY) सेट नहीं है। कृपया शुल्क, पता, पहचान या समय के बारे में पूछें।',
          en: 'AI key not set (GEMINI_API_KEY). Try asking about fees, where to apply, identity proof, address proof, or processing time.'
        }[lang] || 'AI key not set (GEMINI_API_KEY).';
      } else {
        answer = {
          kn: 'ಕ್ಷಮಿಸಿ, ಈ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
          ta: 'மன்னிக்கவும், பதில் கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்.',
          hi: 'क्षमा करें, उत्तर नहीं मिला। कृपया फिर से पूछें।',
          en: 'Sorry, could not find an answer. Please try again.'
        }[lang] || 'Sorry, could not find an answer.';
      }
    }

    // Display
    if (el.modalQuestionAnswer) {
      const keyNote = keyMissing
        ? '<div class="text-muted small mt-1"><i class="bi bi-info-circle me-1"></i>Answered from official checklist</div>'
        : '';
      el.modalQuestionAnswer.innerHTML = `<strong>💡</strong> <span class="fs-6">${answer}</span>${keyNote}`;
      el.modalQuestionAnswer.classList.remove('d-none');
    }
    speakText(answer, lang);
  }

  // Legacy keyword-based fallback (kept as backup when AI unavailable)
  function findMentionedService(q) {
    const allServices = state.servicesData?.services;
    if (!Array.isArray(allServices) || !allServices.length) return state.activeService || null;
    const activeId = state.activeService ? state.activeService.id : null;
    // Normalize common typos/aliases for matching
    const normalizedQ = q
      .replace(/\baadhar\b/gi, 'aadhaar')
      .replace(/\blicense\b/gi, 'licence')
      .replace(/\bdl\b/gi, 'driving licence');

    // Check if question explicitly mentions another service
    for (const svc of allServices) {
      if (svc.id === activeId) continue;
      const enTitle = (svc.title?.en || '').toLowerCase();
      const idWords = svc.id.split('-').filter(w => w.length > 2);
      if ((enTitle && normalizedQ.includes(enTitle)) || idWords.some(w => new RegExp(`\\b${w}\\b`, 'i').test(normalizedQ))) {
        return svc;
      }
    }
    return state.activeService || null;
  }

  function legacyAnswerQuestion(userQuestion, lang) {
    const q = userQuestion.toLowerCase().trim();
    const s = findMentionedService(q);
    if (!s) return '';

    const title = s.title[lang] || s.title.en;
    const poi = (s.documents?.poi?.[lang] || s.documents?.poi?.en || []);
    const poa = (s.documents?.poa?.[lang] || s.documents?.poa?.en || []);
    const dob = (s.documents?.dob?.[lang] || s.documents?.dob?.en || []);
    const elig = (s.eligibility?.[lang] || s.eligibility?.en || []);
    const rules = (s.rules?.[lang] || s.rules?.en || []);

    if (q.includes('fee') || q.includes('cost') || q.includes('paisa') || q.includes('charge') || q.includes('price') || q.includes('how much') || q.includes('amount') || q.includes('rupee') || q.includes('shulka') || q.includes('katnam') || q.includes('शुल्क') || q.includes('ಶುಲ್ಕ') || q.includes('கட்டணம்')) {
      const fee = (s.officialFee && (s.officialFee[lang] || s.officialFee.en)) || 'As per official fee schedule';
      return { hi: `${title} - आधिकारिक शुल्क: ${fee}`, kn: `${title} - ಅಧಿಕೃತ ಶುಲ್ಕ: ${fee}`, ta: `${title} - அதிகாரப்பூர்வ கட்டணம்: ${fee}`, en: `${title} — Official fee: ${fee}` }[lang] || fee;
    }
    if (q.includes('time') || q.includes('day') || q.includes('week') || q.includes('long') || q.includes('din') || q.includes('naal') || q.includes('दिन') || q.includes('समय') || q.includes('ಸಮಯ') || q.includes('காலம்')) {
      const time = (s.processingTime && (s.processingTime[lang] || s.processingTime.en)) || '7-15 days';
      return { hi: `${title} - प्रसंस्करण समय: ${time}`, kn: `${title} - ಪ್ರಕ್ರಿಯೆ ಸಮಯ: ${time}`, ta: `${title} - செயலாக்க நேரம்: ${time}`, en: `${title} — Processing time: ${time}` }[lang] || time;
    }
    if (q.includes('mode') || q.includes('online') || q.includes('offline') || q.includes('where') || q.includes('apply') || q.includes('how') || q.includes('portal') || q.includes('kahan') || q.includes('kaise') || q.includes('ಎಲ್ಲಿ') || q.includes('எங்கே')) {
      const mode = (s.applicationMode && (s.applicationMode[lang] || s.applicationMode.en)) || 'Online & Offline';
      return { hi: `${title} - आवेदन का तरीका: ${mode}`, kn: `${title} - ಅರ್ಜಿ ವಿಧಾನ: ${mode}`, ta: `${title} - விண்ணப்ப முறை: ${mode}`, en: `${title} — Application mode: ${mode}` }[lang] || mode;
    }
    if (s.noDocumentsRequired && (q.includes('doc') || q.includes('paper') || q.includes('document') || q.includes('need') || q.includes('require') || q.includes('कागज़') || q.includes('ದಾಖಲೆ'))) {
      return (s.noDocReason && (s.noDocReason[lang] || s.noDocReason.en)) || 'No documents required.';
    }
    if (poi.length && (q.includes('identity') || q.includes('id proof') || q.includes('photo') || q.includes('poi') || q.includes('pehechan'))) {
      return { hi: `${title} - पहचान के लिए: ${poi.join(', ')}`, kn: `${title} - ಗುರುತಿನ ಪುರಾವೆ: ${poi.join(', ')}`, ta: `${title} - அடையாளச் சான்று: ${poi.join(', ')}`, en: `${title} — Identity proof: ${poi.join(', ')}` }[lang] || '';
    }
    if (poa.length && (q.includes('address') || q.includes('poa') || q.includes('pata') || q.includes('vilasa') || q.includes('mugavari'))) {
      return { hi: `${title} - पते के लिए: ${poa.join(', ')}`, kn: `${title} - ವಿಳಾಸದ ಪುರಾವೆ: ${poa.join(', ')}`, ta: `${title} - முகவரிச் சான்று: ${poa.join(', ')}`, en: `${title} — Address proof: ${poa.join(', ')}` }[lang] || '';
    }
    if (dob.length && (q.includes('birth') || q.includes('dob') || q.includes('age') || q.includes('janam'))) {
      return { hi: `${title} - जन्म तिथि प्रमाण: ${dob.join(', ')}`, kn: `${title} - ಜನ್ಮ ದಿನಾಂಕ ಪುರಾವೆ: ${dob.join(', ')}`, ta: `${title} - பிறந்த தேதி சான்று: ${dob.join(', ')}`, en: `${title} — Date of birth proof: ${dob.join(', ')}` }[lang] || '';
    }
    if (q.includes('doc') || q.includes('paper') || q.includes('proof') || q.includes('need') || q.includes('require') || q.includes('list') || q.includes('कागज़') || q.includes('ದಾಖಲೆ') || q.includes('ஆவணம்')) {
      const parts = [];
      if (poi.length) parts.push(`POI: ${poi.slice(0, 3).join(', ')}`);
      if (poa.length) parts.push(`POA: ${poa.slice(0, 3).join(', ')}`);
      if (dob.length) parts.push(`DOB: ${dob.slice(0, 2).join(', ')}`);
      if (parts.length) return `${title} — ${parts.join(' | ')}`;
    }
    if (elig.length && (q.includes('eligib') || q.includes('who') || q.includes('qualify') || q.includes('kaun') || q.includes('yaaru') || q.includes('yaar'))) {
      return { hi: `${title} - पात्रता: ${elig.join('; ')}`, kn: `${title} - ಅರ್ಹತೆ: ${elig.join('; ')}`, ta: `${title} - தகுதி: ${elig.join('; ')}`, en: `${title} — Eligibility: ${elig.join('; ')}` }[lang] || '';
    }
    if (rules.length && (q.includes('rule') || q.includes('note') || q.includes('important') || q.includes('missing') || q.includes('without') || q.includes("don't have"))) {
      return `${title} — ${rules.slice(0, 2).join(' ')}`;
    }

    // General summary fallback so the user always gets a helpful answer
    const summary = (s.summary && (s.summary[lang] || s.summary.en)) || '';
    const fee = (s.officialFee && (s.officialFee[lang] || s.officialFee.en)) || '';
    const time = (s.processingTime && (s.processingTime[lang] || s.processingTime.en)) || '';
    return [title, summary, fee ? `Fee: ${fee}` : '', time ? `Time: ${time}` : ''].filter(Boolean).join(' — ');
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

  let profileToastTimer = null;

  function showProfileUpdateToast() {
    if (!el.profileUpdateToast) return;
    el.profileUpdateToast.classList.remove('d-none');
    if (profileToastTimer) clearTimeout(profileToastTimer);
    profileToastTimer = setTimeout(() => {
      if (el.profileUpdateToast) el.profileUpdateToast.classList.add('d-none');
    }, 2500);
  }

  async function saveProfileChanges(updates) {
    if (!state.user) return;
    if (Object.prototype.hasOwnProperty.call(updates, 'name')) {
      state.user.name = updates.name;
    }
    renderProfile();

    if (state.token) {
      try {
        const res = await api('/api/auth/profile', {
          method: 'PATCH',
          body: updates
        });
        if (res && res.user) {
          state.user = res.user;
          renderProfile();
        }
      } catch (err) {
        console.warn('Profile update failed:', err.message);
      }
    }
    showProfileUpdateToast();
  }

  function setProfileNameEditMode(isEditing) {
    if (!el.profileNameRow || !el.profileNameEditRow) return;
    if (el.profileNameError) el.profileNameError.classList.add('d-none');
    el.profileNameRow.classList.toggle('d-none', isEditing);
    el.profileNameEditRow.classList.toggle('d-none', !isEditing);
    if (isEditing && el.inputEditProfileName) {
      el.inputEditProfileName.value = (state.user && state.user.name) || '';
      el.inputEditProfileName.focus();
      el.inputEditProfileName.select();
    }
  }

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

  const GUEST_HISTORY_KEY = 'vaani_guest_history';

  function getGuestHistory() {
    try {
      const raw = localStorage.getItem(GUEST_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveGuestHistory(items) {
    try {
      localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify((items || []).slice(0, 25)));
    } catch (e) {
      console.warn('Guest history save failed:', e);
    }
  }

  function recordGuestHistory(service, actionType = 'view') {
    if (!service || !service.id) return;
    const titleLang = state.activeLang === 'mixed' ? 'en' : state.activeLang;
    const entry = {
      serviceId: service.id,
      serviceTitle: (service.title && (service.title[titleLang] || service.title.en)) || service.id,
      actionType,
      languageUsed: state.activeLang || 'mixed',
      searchedAt: new Date().toISOString()
    };
    const next = [entry, ...getGuestHistory()].slice(0, 25);
    saveGuestHistory(next);
  }

  async function deleteHistoryItem(item, index) {
    if (!item) return;
    if (state.token) {
      try {
        const qs = item.searchedAt ? `?searchedAt=${encodeURIComponent(item.searchedAt)}` : '';
        const data = await api(`/api/auth/history/${encodeURIComponent(item.serviceId)}${qs}`, {
          method: 'DELETE'
        });
        if (state.user) {
          state.user.searchHistory = (data && data.searchHistory) || [];
        }
        renderSearchHistory();
      } catch (err) {
        console.warn('Failed to delete history item:', err);
      }
      return;
    }

    const guest = getGuestHistory();
    guest.splice(index, 1);
    saveGuestHistory(guest);
    renderSearchHistory();
  }

  async function clearAllHistory() {
    if (state.token) {
      try {
        const data = await api('/api/auth/history', { method: 'DELETE' });
        if (state.user) {
          state.user.searchHistory = (data && data.searchHistory) || [];
        }
        renderSearchHistory();
      } catch (err) {
        console.warn('Failed to clear history:', err);
      }
      return;
    }

    saveGuestHistory([]);
    renderSearchHistory();
  }

  function renderSearchHistory() {
    if (!el.historyList || !el.historyCountBadge) return;
    const t = getModalCopy(state.activeLang);
    const removeLabel = t.removeItem || 'Remove item';
    const history = state.token && state.user ? (state.user.searchHistory || []) : getGuestHistory();

    el.historyCountBadge.textContent = `${history.length} searches`;
    if (el.btnClearHistory) {
      el.btnClearHistory.classList.toggle('d-none', history.length === 0);
      if (el.lblClearHistory) el.lblClearHistory.textContent = t.clearAll || 'Clear All';
      el.btnClearHistory.setAttribute('aria-label', t.clearAll || 'Clear All');
    }

    el.historyList.innerHTML = '';

    if (history.length === 0) {
      el.historyList.innerHTML = `
        <p class="text-muted small text-center my-3">No searched services yet. Ask a question or search above!</p>
      `;
      return;
    }

    history.forEach((item, index) => {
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
          <small class="text-muted">${timeFormatted} • Lang: ${(item.languageUsed || 'mixed').toUpperCase()}</small>
        </div>
        <div class="d-flex align-items-center gap-2 flex-shrink-0">
          ${actionBadge}
          <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill btn-reopen" title="Re-open checklist">
            <i class="bi bi-arrow-clockwise" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger rounded-pill btn-history-delete" aria-label="${removeLabel}" title="${removeLabel}">
            <i class="bi bi-trash3" aria-hidden="true"></i>
          </button>
        </div>
      `;
      div.querySelector('.btn-reopen').addEventListener('click', () => {
        if (state.servicesData) {
          const service = state.servicesData.services.find(s => s.id === item.serviceId);
          if (service) openServiceDetail(service, 'view');
        }
      });
      div.querySelector('.btn-history-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteHistoryItem(item, index);
      });
      el.historyList.appendChild(div);
    });
  }

  function getProfileStorageKey(field) {
    const accountKey = state.user?.id || state.user?.emailOrPhone || 'guest';
    return `vaani_profile_${accountKey}_${field}`;
  }

  function renderProfile() {
    if (!state.user) {
      renderSearchHistory();
      return;
    }
    const savedLocalName = localStorage.getItem(getProfileStorageKey('name'));
    const displayName = state.user.name || savedLocalName || 'User';

    el.profileName.textContent = displayName;
    el.profileAccount.textContent = state.user.emailOrPhone;
    el.profileAvatar.textContent = displayName.charAt(0).toUpperCase();

    el.profileLangSelect.value = state.user.preferredLanguage || state.activeLang;

    renderSearchHistory();
  }

  // --- AUTHENTICATION & SESSION ---
  function renderGuestProfileState() {
    if (el.profileName) el.profileName.textContent = 'Guest Citizen';
    if (el.profileAccount) el.profileAccount.textContent = 'Browsing as guest (local history)';
    if (el.profileAvatar) el.profileAvatar.textContent = 'G';
    if (el.btnEditProfileName) el.btnEditProfileName.classList.add('d-none');
    if (el.profileLangSelect) el.profileLangSelect.value = state.activeLang;
    if (el.btnLogout) el.btnLogout.innerHTML = '<i class="bi bi-box-arrow-in-right me-1"></i> Sign In / Create Account';
    renderSearchHistory();
  }

  function showAuthView() {
    el.authSection.classList.remove('d-none');
    el.appSection.classList.add('d-none');
    el.bottomNav.classList.add('d-none');
    if (el.inputPassword && el.btnTogglePassword) {
      el.inputPassword.type = 'password';
      el.btnTogglePassword.setAttribute('aria-pressed', 'false');
      el.btnTogglePassword.setAttribute('aria-label', 'Show password');
      el.btnTogglePassword.setAttribute('title', 'Show password');
      const icon = el.btnTogglePassword.querySelector('i');
      if (icon) icon.className = 'bi bi-eye';
    }
  }

  function showAppView() {
    el.authSection.classList.add('d-none');
    el.appSection.classList.remove('d-none');
    el.bottomNav.classList.remove('d-none');
    if (state.token) {
      if (el.btnEditProfileName) el.btnEditProfileName.classList.remove('d-none');
      if (el.btnLogout) {
        el.btnLogout.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg><span>Log Out</span>';
      }
      loadUserProfile();
    } else {
      renderGuestProfileState();
    }
    loadServicesData();
  }

  function logout() {
    stopCurrentAudio();
    state.token = '';
    state.user = null;
    state.navigationHistory = [];
    state.activeView = 'viewHome';
    state.isModalOpen = false;
    localStorage.removeItem('vaani_token');
    showAuthView();
  }

  // --- VIEW SWITCHING & NAVIGATION HISTORY ---
  const VIEW_HASHES = {
    viewHome: '#home',
    viewServices: '#services',
    viewProfile: '#profile',
    viewHistory: '#history'
  };
  let closingModalFromPopstate = false;
  let suppressNextPopstate = false;

  function updateBackButtonsVisibility() {
    if (el.homeBackRow) {
      const showOnHome = state.activeView === 'viewHome' && state.navigationHistory.length > 0;
      el.homeBackRow.classList.toggle('d-none', !showOnHome);
    }
  }

  function switchView(viewId, options = {}) {
    const { recordHistory = true, scrollY = null, fromPopstate = false } = options;

    // Immediately stop any voice playing when moving between pages/tabs
    stopCurrentAudio();

    if (recordHistory && state.activeView && state.activeView !== viewId) {
      state.navigationHistory.push({
        view: state.activeView,
        scrollY: window.scrollY,
        type: 'view'
      });
      if (!fromPopstate && window.history && typeof window.history.pushState === 'function') {
        window.history.pushState(
          {
            view: viewId,
            modal: false,
            depth: state.navigationHistory.length
          },
          '',
          VIEW_HASHES[viewId] || '#home'
        );
      }
    }

    state.activeView = viewId;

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
      if (state.token) {
        loadUserProfile();
      } else {
        renderSearchHistory();
      }
    }

    updateBackButtonsVisibility();

    if (typeof scrollY === 'number') {
      requestAnimationFrame(() => window.scrollTo(0, scrollY));
    } else if (recordHistory) {
      window.scrollTo(0, 0);
    }
  }

  function performBackNavigation(fromPopstate = false) {
    if (state.isModalOpen) {
      if (fromPopstate) {
        closingModalFromPopstate = true;
      }
      el.serviceDetailModal.hide();

      if (fromPopstate) {
        if (
          state.navigationHistory.length > 0 &&
          state.navigationHistory[state.navigationHistory.length - 1].type === 'modal'
        ) {
          const prev = state.navigationHistory.pop();
          if (prev.view && prev.view !== state.activeView) {
            switchView(prev.view, { recordHistory: false, scrollY: prev.scrollY, fromPopstate: true });
          } else {
            requestAnimationFrame(() => window.scrollTo(0, prev.scrollY || 0));
          }
        }
        updateBackButtonsVisibility();
      }
      return;
    }

    if (state.navigationHistory.length > 0) {
      const prev = state.navigationHistory.pop();
      switchView(prev.view || 'viewHome', {
        recordHistory: false,
        scrollY: prev.scrollY,
        fromPopstate: true
      });
    } else if (state.activeView !== 'viewHome') {
      switchView('viewHome', { recordHistory: false, scrollY: 0, fromPopstate: true });
    }
  }

  function handleBackClick() {
    if (window.history && window.history.state && window.history.state.depth > 0) {
      window.history.back();
    } else {
      performBackNavigation(false);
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
      if (el.signupFieldsRow) el.signupFieldsRow.classList.add('d-none');
      el.groupName.classList.add('d-none');
      el.groupSignupLang.classList.add('d-none');
      el.authTitle.textContent = 'Welcome Back to Vaani Seva';
      if (el.authSubtitle) {
        el.authSubtitle.textContent = 'Sign in to access your saved language preference and recent civic checklists.';
      }
      el.btnAuthSubmit.textContent = 'Sign In';
      el.authAlert.classList.add('d-none');
    });

    el.tabSignup.addEventListener('click', () => {
      isSignupMode = true;
      el.tabSignup.classList.add('active');
      el.tabLogin.classList.remove('active');
      if (el.signupFieldsRow) el.signupFieldsRow.classList.remove('d-none');
      el.groupName.classList.remove('d-none');
      el.groupSignupLang.classList.remove('d-none');
      el.authTitle.textContent = 'Create Citizen Account';
      if (el.authSubtitle) {
        el.authSubtitle.textContent = 'Create a free citizen account to save your language preference and recent checklists.';
      }
      el.btnAuthSubmit.textContent = 'Create Account';
      el.authAlert.classList.add('d-none');
    });

    // Show / Hide Password toggle
    if (el.btnTogglePassword && el.inputPassword) {
      el.btnTogglePassword.addEventListener('click', () => {
        const isHidden = el.inputPassword.type === 'password';
        el.inputPassword.type = isHidden ? 'text' : 'password';
        el.btnTogglePassword.setAttribute('aria-pressed', String(isHidden));
        el.btnTogglePassword.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        el.btnTogglePassword.setAttribute('title', isHidden ? 'Hide password' : 'Show password');
        const icon = el.btnTogglePassword.querySelector('i');
        if (icon) {
          icon.className = isHidden ? 'bi bi-eye-slash' : 'bi bi-eye';
        }
      });
    }

    // Continue without signing in (Guest mode)
    if (el.btnContinueGuest) {
      el.btnContinueGuest.addEventListener('click', () => {
        state.token = '';
        state.user = null;
        showAppView();
      });
    }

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

        // Re-render shortcuts, services, and localized back buttons
        applyBackButtonTranslations(state.activeLang);
        renderQuickShortcuts();
        renderServicesGrid('all');

        // Update backend user preference if logged in
        if (state.token) {
          api('/api/auth/language', {
            method: 'PATCH',
            body: { preferredLanguage: state.activeLang }
          }).catch(() => { });
        }
      });
    });

    // Voice Mic Button
    el.btnMainMic.addEventListener('click', () => toggleSpeech());
    el.btnRetrySpeak.addEventListener('click', () => toggleSpeech());
    el.btnMiniMic.addEventListener('click', () => toggleSpeech());

    // Speaker Guide buttons
    el.btnReadWelcome.addEventListener('click', () => {
      const guideText = "Welcome to Vaani Seva. You can ask by voice in Kannada, Tamil, Hindi, or English for required documents before visiting any government centre. Tap the mic button and speak. You can also tap Nearby Centers to find computer and service centres near you.";
      speakText(guideText, state.activeLang);
    });


    // Share Checklist inside Modal
    if (el.btnModalShareChecklist) {
      el.btnModalShareChecklist.addEventListener('click', () => {
        if (!state.activeService || !el.modalSharePanel) return;
        const isOpening = el.modalSharePanel.classList.contains('d-none');
        if (isOpening) {
          const summary = buildChecklistShareSummary(state.activeService, state.activeLang);
          if (el.modalSharePreview) el.modalSharePreview.textContent = summary;
          if (el.btnShareWhatsApp) {
            el.btnShareWhatsApp.href = `https://wa.me/?text=${encodeURIComponent(summary)}`;
          }
          if (el.shareCopyToast) el.shareCopyToast.classList.add('d-none');
          el.modalSharePanel.classList.remove('d-none');
        } else {
          el.modalSharePanel.classList.add('d-none');
        }
      });
    }

    if (el.btnCloseSharePanel) {
      el.btnCloseSharePanel.addEventListener('click', () => {
        if (el.modalSharePanel) el.modalSharePanel.classList.add('d-none');
      });
    }

    if (el.btnCopySummary) {
      el.btnCopySummary.addEventListener('click', async () => {
        if (!state.activeService) return;
        const summary = (el.modalSharePreview && el.modalSharePreview.textContent)
          || buildChecklistShareSummary(state.activeService, state.activeLang);
        const copied = await copyTextToClipboard(summary);
        if (copied && el.shareCopyToast) {
          el.shareCopyToast.classList.remove('d-none');
          if (shareCopyToastTimer) clearTimeout(shareCopyToastTimer);
          shareCopyToastTimer = setTimeout(() => {
            if (el.shareCopyToast) el.shareCopyToast.classList.add('d-none');
          }, 3000);
        }
      });
    }

    if (el.btnNativeShare) {
      el.btnNativeShare.addEventListener('click', async () => {
        if (!state.activeService || typeof navigator.share !== 'function') return;
        const lang = getModalLang();
        const title = state.activeService.title?.[lang] || state.activeService.title?.en || 'Vaani Seva Checklist';
        const summary = (el.modalSharePreview && el.modalSharePreview.textContent)
          || buildChecklistShareSummary(state.activeService, state.activeLang);
        try {
          await navigator.share({ title, text: summary });
        } catch (err) {
          if (err && err.name !== 'AbortError') {
            console.warn('Web Share failed:', err.message);
          }
        }
      });
    }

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
      modalElement.addEventListener('hidden.bs.modal', () => {
        state.isModalOpen = false;
        if (closingModalFromPopstate) {
          closingModalFromPopstate = false;
          return;
        }
        if (
          state.navigationHistory.length > 0 &&
          state.navigationHistory[state.navigationHistory.length - 1].type === 'modal'
        ) {
          const prev = state.navigationHistory.pop();
          requestAnimationFrame(() => window.scrollTo(0, prev.scrollY || 0));
        }
        updateBackButtonsVisibility();
        if (window.history && window.history.state && window.history.state.modal) {
          suppressNextPopstate = true;
          window.history.back();
        }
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

    // Back arrow buttons & browser popstate sync
    el.backButtons.forEach(btn => {
      btn.addEventListener('click', handleBackClick);
    });

    window.addEventListener('popstate', () => {
      if (suppressNextPopstate) {
        suppressNextPopstate = false;
        return;
      }
      performBackNavigation(true);
    });

    // Navigation items
    el.navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(item.dataset.target);
      });
    });

    // Inline display name editing
    if (el.btnEditProfileName) {
      el.btnEditProfileName.addEventListener('click', () => setProfileNameEditMode(true));
    }
    if (el.btnCancelProfileName) {
      el.btnCancelProfileName.addEventListener('click', () => setProfileNameEditMode(false));
    }
    const submitProfileName = async () => {
      if (!el.inputEditProfileName) return;
      const cleanName = el.inputEditProfileName.value.trim().replace(/\s+/g, ' ');
      if (!cleanName || cleanName.length > 40) {
        if (el.profileNameError) el.profileNameError.classList.remove('d-none');
        el.inputEditProfileName.focus();
        return;
      }
      setProfileNameEditMode(false);
      await saveProfileChanges({ name: cleanName });
    };
    if (el.btnSaveProfileName) {
      el.btnSaveProfileName.addEventListener('click', submitProfileName);
    }
    if (el.inputEditProfileName) {
      el.inputEditProfileName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitProfileName();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setProfileNameEditMode(false);
        }
      });
    }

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
        }).catch(() => { });
      }
      renderQuickShortcuts();
      renderServicesGrid('all');
      applyBackButtonTranslations(newLang);
    });

    // Clear all recently checked services
    if (el.btnClearHistory) {
      el.btnClearHistory.addEventListener('click', clearAllHistory);
    }

    // Logout
    el.btnLogout.addEventListener('click', logout);

    // Nearby Centers Modal
    if (el.btnNearbyCenters) {
      el.btnNearbyCenters.addEventListener('click', openNearbyCentersModal);
    }
    if (el.btnCentersToggleSearch) {
      el.btnCentersToggleSearch.addEventListener('click', () => {
        el.centersManualSearchBox.classList.toggle('d-none');
        if (!el.centersManualSearchBox.classList.contains('d-none')) {
          el.centersSearchInput.focus();
        }
      });
    }
    if (el.btnCentersSearch) {
      el.btnCentersSearch.addEventListener('click', () => {
        searchCentersByQuery(el.centersSearchInput.value);
      });
    }
    if (el.centersSearchInput) {
      el.centersSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          searchCentersByQuery(el.centersSearchInput.value);
        }
      });
    }
    if (el.btnCentersUseGps) {
      el.btnCentersUseGps.addEventListener('click', detectAndLoadNearbyCenters);
    }
  }

  // --- NEARBY COMPUTER & SERVICE CENTERS (OpenStreetMap + Google Maps) ---
  function setCentersLoading(isLoading, message = 'Finding nearby centers...') {
    el.centersLoading.classList.toggle('d-none', !isLoading);
    if (message) el.centersLoadingText.textContent = message;
  }

  function showCentersAlert(message, type = 'warning') {
    if (!message) {
      el.centersAlert.classList.add('d-none');
      el.centersAlert.textContent = '';
      return;
    }
    el.centersAlert.className = `alert alert-${type} small py-2 px-3 mb-3`;
    el.centersAlert.textContent = message;
  }

  function formatCenterDistance(km) {
    if (typeof km !== 'number' || Number.isNaN(km)) return '';
    if (km < 1) {
      return `${Math.max(10, Math.round(km * 1000))} m away`;
    }
    return `${km.toFixed(1)} km away`;
  }

  function renderNearbyCentersResult(data) {
    el.centersList.innerHTML = '';
    const address = data?.location?.address || 'Location detected';
    el.centersResolvedAddress.textContent = address;
    el.centersLocationBanner.classList.remove('d-none');

    const centers = Array.isArray(data?.centers) ? data.centers : [];
    if (centers.length === 0) {
      showCentersAlert(
        `No computer or print centers mapped within ${data?.radiusKm || 12} km in OpenStreetMap. Try searching a nearby main town or PIN code.`,
        'info'
      );
      el.centersManualSearchBox.classList.remove('d-none');
      return;
    }

    centers.forEach((center, index) => {
      const card = document.createElement('div');
      card.className = 'center-result-card';

      const topRow = document.createElement('div');
      topRow.className = 'd-flex align-items-start justify-content-between gap-2 mb-1';

      const leftGroup = document.createElement('div');
      leftGroup.className = 'd-flex align-items-start gap-2';

      const rank = document.createElement('span');
      rank.className = 'center-rank-badge mt-1';
      rank.textContent = String(index + 1);

      const titleWrap = document.createElement('div');
      const nameEl = document.createElement('div');
      nameEl.className = 'fw-bold text-dark';
      nameEl.textContent = center.name;

      const catEl = document.createElement('span');
      catEl.className = 'badge bg-primary-subtle text-primary fw-normal mt-1';
      catEl.textContent = center.category || 'Computer Center';

      titleWrap.appendChild(nameEl);
      titleWrap.appendChild(catEl);
      leftGroup.appendChild(rank);
      leftGroup.appendChild(titleWrap);

      const distBadge = document.createElement('span');
      distBadge.className = 'badge rounded-pill center-distance-badge text-nowrap';
      distBadge.textContent = formatCenterDistance(center.distanceKm);

      topRow.appendChild(leftGroup);
      topRow.appendChild(distBadge);
      card.appendChild(topRow);

      if (center.address) {
        const addrEl = document.createElement('div');
        addrEl.className = 'small text-muted mt-2 mb-2';
        const pinIcon = document.createElement('i');
        pinIcon.className = 'bi bi-signpost-2 me-1';
        addrEl.appendChild(pinIcon);
        addrEl.appendChild(document.createTextNode(center.address));
        card.appendChild(addrEl);
      }

      const actionRow = document.createElement('div');
      actionRow.className = 'd-flex justify-content-end mt-2';

      const dirLink = document.createElement('a');
      dirLink.href = center.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${center.lat},${center.lng}`;
      dirLink.target = '_blank';
      dirLink.rel = 'noopener noreferrer';
      dirLink.className = 'btn btn-sm btn-primary rounded-pill px-3';
      const navIcon = document.createElement('i');
      navIcon.className = 'bi bi-cursor-fill me-1';
      dirLink.appendChild(navIcon);
      dirLink.appendChild(document.createTextNode('Get Directions (Google Maps)'));

      actionRow.appendChild(dirLink);
      card.appendChild(actionRow);
      el.centersList.appendChild(card);
    });
  }

  async function fetchCentersByCoords(lat, lng) {
    setCentersLoading(true, 'Looking up your address & 3 nearest centers...');
    showCentersAlert('');
    try {
      const data = await api(`/api/centers/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
      el.centersManualSearchBox.classList.add('d-none');
      renderNearbyCentersResult(data);
    } catch (err) {
      showCentersAlert(err.message || 'Could not load nearby centers. You can try entering a PIN code below.', 'warning');
      el.centersManualSearchBox.classList.remove('d-none');
    } finally {
      setCentersLoading(false);
    }
  }

  async function searchCentersByQuery(rawQuery) {
    const query = String(rawQuery || '').trim();
    if (query.length < 2) {
      showCentersAlert('Please enter a 6-digit PIN code or area name.', 'warning');
      el.centersSearchInput.focus();
      return;
    }
    el.centersList.innerHTML = '';
    showCentersAlert('');
    setCentersLoading(true, `Searching centers near "${query}"...`);
    try {
      const data = await api(`/api/centers/search?q=${encodeURIComponent(query)}`);
      el.centersManualSearchBox.classList.add('d-none');
      renderNearbyCentersResult(data);
    } catch (err) {
      showCentersAlert(err.message || 'Location not found. Try a valid PIN code or city name.', 'warning');
    } finally {
      setCentersLoading(false);
    }
  }

  function detectAndLoadNearbyCenters() {
    el.centersList.innerHTML = '';
    showCentersAlert('');

    if (!navigator.geolocation) {
      el.centersManualSearchBox.classList.remove('d-none');
      showCentersAlert('GPS location is not supported in this browser. Enter your PIN code or area name below.', 'info');
      el.centersSearchInput.focus();
      return;
    }

    setCentersLoading(true, 'Detecting your present location (allow GPS if prompted)...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchCentersByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setCentersLoading(false);
        el.centersManualSearchBox.classList.remove('d-none');
        showCentersAlert('Location permission was denied or unavailable. Enter your PIN code or area name below.', 'info');
        el.centersSearchInput.focus();
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
    );
  }

  function openNearbyCentersModal() {
    el.nearbyCentersModal.show();
    if (!el.centersList.children.length) {
      detectAndLoadNearbyCenters();
    }
  }

  // --- BOOTSTRAP INIT ---
  function init() {
    initEvents();

    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState({ view: 'viewHome', modal: false, depth: 0 }, '', '#home');
    }

    // Check stored active language
    const currentConfig = LANG_CONFIG[state.activeLang] || LANG_CONFIG.mixed;
    el.lblActiveLang.textContent = currentConfig.label;
    el.langPills.forEach(p => {
      if (p.dataset.lang === state.activeLang) p.classList.add('active');
      else p.classList.remove('active');
    });
    applyBackButtonTranslations(state.activeLang);
    updateBackButtonsVisibility();

    // Check initial auth state
    if (state.token) {
      showAppView();
    } else {
      showAuthView();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
