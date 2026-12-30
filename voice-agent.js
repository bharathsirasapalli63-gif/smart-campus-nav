/* ==========================================================================
 * 360° Smart Campus — Multilingual Voice Agent (English / Telugu / Hindi)
 * Shared by BOTH 2D Campus Map (/campus-2d/) and 3D Campus Map (/campus-3d/)
 * Natural Campus Design System (ZERO blue) · No live indoor GPS tracking.
 * Ready for optional server-side TTS API via /api/tts (no API keys here).
 * ========================================================================== */
(function () {
  'use strict';

  const scriptEl = document.currentScript;
  const MAP_TYPE = (scriptEl && scriptEl.getAttribute('data-map')) || (document.getElementById('campusSvg') ? '2d' : '3d');

  // --- Translations (UI + Step Phrases; official names/room codes stay English) ---
  const I18N = {
    en: {
      title: 'Voice Guide',
      openLabel: 'Voice Agent',
      noRoute: 'Select or speak a destination to hear step-by-step directions.',
      noLiveGps: 'Planned route guide — no live indoor tracking.',
      stepLabel: 'Step',
      prev: 'Prev',
      next: 'Next',
      repeat: 'Repeat',
      playAll: 'Play All',
      stop: 'Stop',
      mute: 'Mute',
      unmute: 'Unmute',
      speakPlaceholder: 'Speak destination (e.g., Main Block, A-22, Library)',
      listening: 'Listening… speak a campus destination',
      processing: 'Matching destination…',
      notUnderstood: 'Could not recognize voice. Try speaking clearly or type in search.',
      unsupported: 'Voice input is not supported in this browser. Use the command box below — works 100% offline!',
      micErrNoSpeech: 'No speech heard. Tap Mic and speak closer (or type below).',
      micErrDenied: 'Microphone permission blocked. Allow mic in browser address bar, or type below.',
      micErrAudio: 'No microphone detected on this device. You can type a room below.',
      micErrNetwork: 'Browser voice recognition needs internet. Offline mode: type a room or section below!',
      typeCmdPlaceholder: 'Offline fallback: type e.g. ECE 2, DB-303, library…',
      goLabel: 'Go',
      nearestLabel: 'Nearest match',
      matchedPrefix: 'Routing to',
      noMatch: 'No matching building or room found for',
      noVoicePack: 'Text shown in English. Voice playback uses your device voices.',
      close: 'Minimize',
      summaryDist: 'Distance',
      summaryWalk: 'Walk time',
    },
    te: {
      title: 'వాయిస్ గైడ్',
      openLabel: 'వాయిస్ ఏజెంట్',
      noRoute: 'దశలవారీ దిశలను వినడానికి గమ్యస్థానాన్ని ఎంచుకోండి లేదా మాట్లాడండి.',
      noLiveGps: 'ప్రణాళికాబద్ధమైన మార్గ గైడ్ — లైవ్ ఇండోర్ ట్రాకింగ్ లేదు.',
      stepLabel: 'దశ',
      prev: 'మునుపటి',
      next: 'తదుపరి',
      repeat: 'మళ్లీ',
      playAll: 'అన్నీ వినండి',
      stop: 'ఆపండి',
      mute: 'మ్యూట్',
      unmute: 'అన్‌మ్యూట్',
      speakPlaceholder: 'గమ్యస్థానం చెప్పండి (ఉదా: Main Block, DB-303, Library)',
      listening: 'వింటున్నాను… గమ్యస్థానం పేరు చెప్పండి',
      processing: 'గమ్యస్థానం వెతుకుతోంది…',
      notUnderstood: 'వాయిస్ అర్థం కాలేదు. స్పష్టంగా చెప్పండి లేదా కింద టైప్ చేయండి.',
      unsupported: 'ఈ బ్రౌజర్‌లో మైక్ అందుబాటులో లేదు. కింద టైప్ చేయండి — ఆఫ్‌లైన్‌లో కూడా పనిచేస్తుంది!',
      micErrNoSpeech: 'వాయిస్ వినబడలేదు. మైక్ నొక్కి స్పష్టంగా చెప్పండి లేదా కింద టైప్ చేయండి.',
      micErrDenied: 'మైక్రోఫోన్ అనుమతి నిరోధించబడింది. బ్రౌజర్‌లో అనుమతి ఇవ్వండి లేదా కింద టైప్ చేయండి.',
      micErrAudio: 'ఈ డివైస్‌లో మైక్రోఫోన్ కనపడలేదు. కింద గది పేరు టైప్ చేయండి.',
      micErrNetwork: 'బ్రౌజర్ వాయిస్ గుర్తింపుకు ఇంటర్నెట్ అవసరం. ఆఫ్‌లైన్‌లో కింద టైప్ చేయండి!',
      typeCmdPlaceholder: 'ఆఫ్‌లైన్ సెర్చ్: ఉదా. ECE 2, DB-303, library…',
      goLabel: 'వెళ్ళండి',
      nearestLabel: 'దగ్గరి సరిపోలిక',
      matchedPrefix: 'మార్గం చూపుతున్నది',
      noMatch: 'సరిపోయే భవనం లేదా గది దొరకలేదు',
      noVoicePack: 'తెలుగు వాయిస్ ప్యాక్ లేకుంటే మీ డివైస్ డిఫాల్ట్ వాయిస్ ఉపయోగిస్తుంది.',
      close: 'చిన్నదిగా చేయి',
      summaryDist: 'దూరం',
      summaryWalk: 'నడక సమయం',
    },
    hi: {
      title: 'वॉइस गाइड',
      openLabel: 'वॉइस एजेंट',
      noRoute: 'चरण-दर-चरण दिशा सुनने के लिए गंतव्य चुनें या बोलें।',
      noLiveGps: 'नियोजित मार्ग गाइड — लाइव इनडोर ट्रैकिंग नहीं।',
      stepLabel: 'चरण',
      prev: 'पिछला',
      next: 'अगला',
      repeat: 'दोहराएं',
      playAll: 'सभी सुनें',
      stop: 'रोकें',
      mute: 'म्यूट',
      unmute: 'अनम्यूट',
      speakPlaceholder: 'गंतव्य बोलें (जैसे: Main Block, DB-303, Library)',
      listening: 'सुन रहे हैं… गंतव्य का नाम बोलें',
      processing: 'गंतव्य खोज रहे हैं…',
      notUnderstood: 'आवाज़ समझ नहीं आई। साफ़ बोलें या नीचे टाइप करें।',
      unsupported: 'इस ब्राउज़र में माइक उपलब्ध नहीं है। नीचे टाइप करें — ऑफ़लाइन भी चलता है!',
      micErrNoSpeech: 'आवाज़ नहीं सुनाई दी। माइक दबाकर पास से बोलें या नीचे टाइप करें।',
      micErrDenied: 'माइक्रोफ़ोन अनुमति बंद है। ब्राउज़र में अनुमति दें या नीचे टाइप करें।',
      micErrAudio: 'इस डिवाइस पर माइक्रोफ़ोन नहीं मिला। नीचे कमरा टाइप करें।',
      micErrNetwork: 'ब्राउज़र वॉइस पहचान के लिए इंटरनेट चाहिए। ऑफ़लाइन मोड में नीचे टाइप करें!',
      typeCmdPlaceholder: 'ऑफ़लाइन खोज: जैसे ECE 2, DB-303, library…',
      goLabel: 'जाएं',
      nearestLabel: 'निकटतम मिलान',
      matchedPrefix: 'मार्ग दिखाया जा रहा है',
      noMatch: 'कोई मिलता भवन या कमरा नहीं मिला',
      noVoicePack: 'यदि डिवाइस में हिन्दी वॉइस पैक नहीं है, तो डिफ़ॉल्ट आवाज़ चलेगी।',
      close: 'छोटा करें',
      summaryDist: 'दूरी',
      summaryWalk: 'पैदल समय',
    },
  };

  // --- Spoken multilingual alias dictionary -> canonical English map search term ---
  const SPOKEN_ALIASES = [
    // Gates
    { terms: ['మెయిన్ గేట్', 'ప్రధాన ద్వారం', 'मेन गेट', 'मुख्य द्वार', 'main gate', 'front gate', 'entry gate'], target: 'Main Gate' },
    { terms: ['బ్యాక్ గేట్', 'వెనుక గేట్', 'बैक गेट', 'पिछला गेट', 'back gate', 'east gate', 'sagara gate'], target: 'Back Gate' },
    // Main Block & Departments / Rooms
    { terms: ['మెయిన్ బ్లాక్', 'ప్రధాన భవనం', 'मेन ब्लॉक', 'मुख्य भवन', 'main block', 'admin block'], target: 'Main Block' },
    { terms: ['సగర బ్లాక్', 'సాగర బ్లాక్', 'సగర', 'సగరా', 'सगरा ब्लॉक', 'सगरा', 'सागरा', 'sagara block', 'sagara', 'new block'], target: 'Sagara Block' },
    { terms: ['ధరిత్రి బ్లాక్', 'దరిత్రి బ్లాక్', 'ధరిత్రి', 'దరిత్రి', 'धरित्री ब्लॉक', 'धरित्री', 'darithri', 'dharithri'], target: 'Darithri Block' },
    { terms: ['లైబ్రరీ', 'గ్రంథాలయం', 'పుస్తకాలయం', 'लाइब्रेरी', 'पुस्तकालय', 'library', 'vignan dhara'], target: MAP_TYPE === '3d' ? 'C-20' : 'Main Block' },
    { terms: ['అన్నపూర్ణ క్యాంటీన్', 'అన్నపూర్ణ', 'క్యాంటీన్', 'भोजनालय', 'अन्नपूर्णा', 'कैंटीन', 'annaporna', 'annapoorna', 'canteen', 'cafeteria', 'food'], target: 'Annaporna Canteen' },
    { terms: ['ఫుడ్ బైట్', 'फूड बाइट', 'food bite', 'snacks'], target: 'Food Bite' },
    { terms: ['ప్రిన్సిపాల్', 'అడ్మిన్', 'ప్రిన్సిపల్', 'प्रिंसिपल', 'प्रधानाचार्य', 'प्रशासन', 'principal', 'admin office'], target: MAP_TYPE === '3d' ? 'A-01' : 'Main Block' },
    { terms: ['మెకానికల్ ల్యాబ్స్', 'మెకానికల్ ల్యాబ్', 'मैकेनिकल लैब', 'mechanical labs', 'mech labs', 'workshop'], target: 'Mechanical Labs' },
    { terms: ['మెకానికల్', 'मैकेनिकल', 'mechanical', 'mech dept'], target: MAP_TYPE === '3d' ? 'D-01' : 'Main Block' },
    { terms: ['సిఎస్ఇ', 'సి.ఎస్.ఇ', 'कंप्यूटर साइंस', 'सीएसई', 'cse', 'computer science'], target: MAP_TYPE === '3d' ? 'E-11' : 'Main Block' },
    { terms: ['ఐడియా ల్యాబ్', 'आइडिया लैब', 'idea lab', 'aicte', 'e02', 'e 02'], target: MAP_TYPE === '3d' ? 'E-02' : 'Main Block' },
    { terms: ['బిఎస్హెచ్', 'బి ఎస్ హెచ్', 'बीएसएच', 'bsh', 'bs&h', 'basic sciences'], target: 'BS&H Dept' },
    { terms: ['ఫార్మసీ', 'విఐపిటి', 'फार्मेसी', 'वीआईपीटी', 'pharmacy', 'vipt'], target: 'VIPT' },
    { terms: ['బస్ పార్కింగ్', 'బస్సులు', 'बस पार्किंग', 'bus parking', 'bus bay'], target: 'Bus Parking' },
    { terms: ['పార్కింగ్', 'स्टूडेंट्स पार्किंग', 'पार्किंग', 'parking', 'students parking', 'bike parking'], target: 'Students Parking' },
    { terms: ['మెయిన్ గ్రౌండ్', 'క్రికెట్ గ్రౌండ్', 'గ్రౌండ్', 'मेन ग्राउंड', 'क्रिकेट ग्राउंड', 'ग्राउंड', 'main ground', 'cricket ground', 'ground'], target: 'Main Ground' },
    { terms: ['ప్లే గ్రౌండ్', 'కబడ్డీ', 'प्ले ग्राउंड', 'कबड्डी', 'play ground', 'playground', 'kabaddi'], target: 'Play Ground' },
    { terms: ['స్పోర్ట్స్ కోర్ట్స్', 'బాస్కెట్‌బాల్', 'కోర్టు', 'स्पोर्ट्स कोर्ट', 'बास्केटबॉल', 'sports courts', 'basketball'], target: 'Sports Courts' },
    { terms: ['క్రికెట్ నెట్స్', 'क्रिकेट नेट्स', 'cricket nets', 'nets'], target: 'Cricket Nets' },
    { terms: ['గర్ల్స్ హాస్టల్', 'హాస్టల్', 'गर्ल्स हॉस्टल', 'हॉस्टल', 'girls hostel', 'hostel'], target: 'Girls Hostel' },
    { terms: ['విజ్ఞాన్ స్కూల్', 'స్కూల్', 'विज्ञान स्कूल', 'स्कूल', 'vignan school', 'school'], target: 'Vignan School' },
    { terms: ['స్టాఫ్ రూమ్', 'स्टाफ रूम', 'staff room', 'staffroom', 'faculty room', 'a-12', 'a12'], target: MAP_TYPE === '3d' ? 'A-12' : 'A-12 Staff' },
    { terms: ['పురుషుల వాష్‌రూమ్', 'पुरुष शौचालय', "men's washroom", 'mens washroom', 'gents washroom', 'boys washroom', 'c-02', 'c02'], target: MAP_TYPE === '3d' ? 'C-02' : 'C-02 M-WC' },
    { terms: ['మహిళల వాష్‌రూమ్', 'महिला शौचालय', "women's washroom", 'womens washroom', 'ladies washroom', 'girls washroom', 'c-03', 'c03'], target: MAP_TYPE === '3d' ? 'C-03' : 'C-03 W-WC' },
    { terms: ['అడ్మినిస్ట్రేషన్ రూమ్', 'అడ్మిన్ రూమ్', 'प्रशासन कक्ष', 'administration room', 'admin room', 'c-12', 'c12'], target: MAP_TYPE === '3d' ? 'C-12' : 'C-12 Admin' },
    { terms: ['డి వింగ్ లైబ్రరీ', 'डी विंग लाइब्रेरी', 'd wing library', 'd-wing library', 'd-22', 'd22', '2nd floor library'], target: MAP_TYPE === '3d' ? 'D-22' : 'D-22 Library' },
    { terms: ['సెమినార్ హాల్', 'सेमिनार हॉल', 'seminar hall', 'auditorium', 'akcnb'], target: MAP_TYPE === '3d' ? 'C-31' : 'Main Block' },
  ];

  // --- Lightweight translation of generated English step text into TE / HI (preserving building names & room codes) ---
  function localizeStepText(rawText, lang) {
    const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!clean || lang === 'en') return clean;

    if (lang === 'te') {
      return clean
        .replace(/^Start at\s+/i, 'ప్రారంభించండి: ')
        .replace(/^Begin at\s+/i, 'ప్రారంభించండి: ')
        .replace(/^Enter\s+/i, 'లోపలికి వెళ్లండి: ')
        .replace(/^Exit\s+/i, 'బయటకు వెళ్లండి: ')
        .replace(/^Head\s+/i, 'వైపు వెళ్లండి: ')
        .replace(/^Continue straight\s+/i, 'నేరుగా కొనసాగండి ')
        .replace(/^Continue along\s+/i, 'వెంట కొనసాగండి: ')
        .replace(/^Continue\s+/i, 'కొనసాగండి ')
        .replace(/^Walk straight\s+/i, 'నేరుగా నడవండి ')
        .replace(/^Walk toward\s+/i, 'వైపు నడవండి: ')
        .replace(/^Walk to\s+/i, 'వరకు నడవండి: ')
        .replace(/^Walk along\s+/i, 'వెంట నడవండి: ')
        .replace(/^Walk\s+/i, 'నడవండి ')
        .replace(/^Turn slight left\s*/i, 'కొద్దిగా ఎడమవైపు తిరగండి ')
        .replace(/^Turn slight right\s*/i, 'కొద్దిగా కుడివైపు తిరగండి ')
        .replace(/^Turn sharp left\s*/i, 'పూర్తిగా ఎడమవైపు తిరగండి ')
        .replace(/^Turn sharp right\s*/i, 'పూర్తిగా కుడివైపు తిరగండి ')
        .replace(/^Turn left\s*/i, 'ఎడమవైపు తిరగండి ')
        .replace(/^Turn right\s*/i, 'కుడివైపు తిరగండి ')
        .replace(/^Take the stairs to\s+/i, 'మెట్ల ద్వారా వెళ్లండి: ')
        .replace(/^Take stairs\/lift to\s+/i, 'మెట్లు లేదా లిఫ్ట్ ద్వారా వెళ్లండి: ')
        .replace(/^Take the lift to\s+/i, 'లిఫ్ట్ ద్వారా వెళ్లండి: ')
        .replace(/^Go up to\s+/i, 'పైకి వెళ్లండి: ')
        .replace(/^Go down to\s+/i, 'కిందికి వెళ్లండి: ')
        .replace(/^Proceed to\s+/i, 'వద్దకు చేరుకోండి: ')
        .replace(/^Arrive at\s+/i, 'చేరుకోండి: ')
        .replace(/^You have arrived at\s+/i, 'గమ్యస్థానం: ')
        .replace(/\btoward\b/gi, 'వైపు')
        .replace(/\bGround Floor\b/gi, 'గ్రౌండ్ ఫ్లోర్')
        .replace(/\b1st Floor\b/gi, '1వ అంతస్తు')
        .replace(/\b2nd Floor\b/gi, '2వ అంతస్తు')
        .replace(/\b3rd Floor\b/gi, '3వ అంతస్తు')
        .replace(/\b4th Floor\b/gi, '4వ అంతస్తు')
        .replace(/\b5th Floor\b/gi, '5వ అంతస్తు')
        .replace(/\bnorth\b/gi, 'ఉత్తరం')
        .replace(/\bsouth\b/gi, 'దక్షిణం')
        .replace(/\beast\b/gi, 'తూర్పు')
        .replace(/\bwest\b/gi, 'పడమర')
        .replace(/\bmeters\b/gi, 'మీటర్లు')
        .replace(/\bmin\b/gi, 'నిమి');
    }

    if (lang === 'hi') {
      return clean
        .replace(/^Start at\s+/i, 'शुरू करें: ')
        .replace(/^Begin at\s+/i, 'शुरू करें: ')
        .replace(/^Enter\s+/i, 'प्रवेश करें: ')
        .replace(/^Exit\s+/i, 'बाहर निकलें: ')
        .replace(/^Head\s+/i, 'की ओर जाएं: ')
        .replace(/^Continue straight\s+/i, 'सीधे आगे बढ़ें ')
        .replace(/^Continue along\s+/i, 'के साथ आगे बढ़ें: ')
        .replace(/^Continue\s+/i, 'आगे बढ़ें ')
        .replace(/^Walk straight\s+/i, 'सीधे चलें ')
        .replace(/^Walk toward\s+/i, 'की ओर चलें: ')
        .replace(/^Walk to\s+/i, 'तक चलें: ')
        .replace(/^Walk along\s+/i, 'के साथ चलें: ')
        .replace(/^Walk\s+/i, 'चलें ')
        .replace(/^Turn slight left\s*/i, 'हल्का बाएं मुड़ें ')
        .replace(/^Turn slight right\s*/i, 'हल्का दाएं मुड़ें ')
        .replace(/^Turn sharp left\s*/i, 'तेज़ बाएं मुड़ें ')
        .replace(/^Turn sharp right\s*/i, 'तेज़ दाएं मुड़ें ')
        .replace(/^Turn left\s*/i, 'बाएं मुड़ें ')
        .replace(/^Turn right\s*/i, 'दाएं मुड़ें ')
        .replace(/^Take the stairs to\s+/i, 'सीढ़ियों से जाएं: ')
        .replace(/^Take stairs\/lift to\s+/i, 'सीढ़ियों या लिफ्ट से जाएं: ')
        .replace(/^Take the lift to\s+/i, 'लिफ्ट से जाएं: ')
        .replace(/^Go up to\s+/i, 'ऊपर जाएं: ')
        .replace(/^Go down to\s+/i, 'नीचे जाएं: ')
        .replace(/^Proceed to\s+/i, 'तक पहुंचें: ')
        .replace(/^Arrive at\s+/i, 'पहुंचें: ')
        .replace(/^You have arrived at\s+/i, 'गंतव्य: ')
        .replace(/\btoward\b/gi, 'की ओर')
        .replace(/\bGround Floor\b/gi, 'भूतल')
        .replace(/\b1st Floor\b/gi, 'पहली मंज़िल')
        .replace(/\b2nd Floor\b/gi, 'दूसरी मंज़िल')
        .replace(/\b3rd Floor\b/gi, 'तीसरी मंज़िल')
        .replace(/\b4th Floor\b/gi, 'चौथी मंज़िल')
        .replace(/\b5th Floor\b/gi, 'पांचवीं मंज़िल')
        .replace(/\bnorth\b/gi, 'उत्तर')
        .replace(/\bsouth\b/gi, 'दक्षिण')
        .replace(/\beast\b/gi, 'पूर्व')
        .replace(/\bwest\b/gi, 'पश्चिम')
        .replace(/\bmeters\b/gi, 'मीटर')
        .replace(/\bmin\b/gi, 'मिनट');
    }
    return clean;
  }

  // --- Initial language (URL param ?lang= -> sessionStorage -> 'en') ---
  function readInitialLang() {
    try {
      const p = new URLSearchParams(window.location.search).get('lang');
      if (p === 'en' || p === 'te' || p === 'hi') return p;
      const s = sessionStorage.getItem('campus_lang');
      if (s === 'en' || s === 'te' || s === 'hi') return s;
    } catch (_) {}
    return 'en';
  }

  const state = {
    lang: readInitialLang(),
    open: false,
    muted: false,
    playingAll: false,
    listening: false,
    statusMsg: '',
    statusKind: 'normal', // normal | listen | error | ok
    steps: [], // raw English strings
    stepEls: [], // DOM elements for highlight
    index: 0,
    lastSig: '',
  };

  try {
    state.muted = sessionStorage.getItem('campus_voice_muted') === '1';
  } catch (_) {}

  // --- Styles (Strictly Natural Campus Palette — ZERO BLUE) ---
  const style = document.createElement('style');
  style.textContent = `
    .va-root {
      position: fixed;
      left: 50%;
      bottom: 16px;
      transform: translateX(-50%);
      z-index: 9990;
      font-family: 'Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif;
      max-width: calc(100vw - 24px);
    }
    .va-fab {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 44px;
      padding: 0 18px;
      border-radius: 999px;
      border: 1px solid #657B55;
      background: #788B62;
      color: #FFFFFF;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(48, 46, 41, 0.22);
      transition: background-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
    }
    .va-fab:hover {
      background: #657B55;
      transform: translateY(-2px);
      box-shadow: 0 0 0 5px rgba(168, 201, 154, 0.36), 0 8px 20px rgba(48, 46, 41, 0.24);
    }
    .va-fab:active { transform: translateY(0); }
    .va-fab.va-listening {
      background: #C97957;
      border-color: #B16445;
      box-shadow: 0 0 0 6px rgba(201, 121, 87, 0.32);
    }
    .va-panel {
      width: 440px;
      max-width: calc(100vw - 24px);
      background: #FFFFFF;
      color: #302E29;
      border: 1px solid #D8D0C1;
      border-radius: 18px;
      padding: 12px 14px;
      box-shadow: 0 12px 32px rgba(48, 46, 41, 0.16);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    body.dark .va-panel, html.dark .va-panel {
      background: #3A3731;
      color: #E8DCC5;
      border-color: #524D43;
    }
    .va-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .va-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 13px;
      font-weight: 800;
      color: #302E29;
    }
    body.dark .va-title, html.dark .va-title { color: #E8DCC5; }
    .va-langs {
      display: inline-flex;
      gap: 3px;
      background: #F7F3E9;
      padding: 3px;
      border-radius: 999px;
      border: 1px solid #D8D0C1;
    }
    body.dark .va-langs, html.dark .va-langs {
      background: #302E29;
      border-color: #524D43;
    }
    .va-lang-btn {
      border: none;
      background: transparent;
      color: #594F43;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      transition: background-color 180ms ease, color 180ms ease;
    }
    body.dark .va-lang-btn, html.dark .va-lang-btn { color: #C4B9A6; }
    .va-lang-btn.active {
      background: #A8C99A;
      color: #302E29;
    }
    body.dark .va-lang-btn.active, html.dark .va-lang-btn.active {
      background: #788B62;
      color: #FFFFFF;
    }
    .va-close {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid #D8D0C1;
      background: #F7F3E9;
      color: #594F43;
      display: grid;
      place-items: center;
      cursor: pointer;
      font-size: 13px;
      font-weight: 700;
    }
    body.dark .va-close, html.dark .va-close {
      background: #302E29;
      color: #E8DCC5;
      border-color: #524D43;
    }
    .va-close:hover { background: #E5ECDD; border-color: #788B62; }
    .va-step-box {
      padding: 9px 11px;
      border-radius: 12px;
      background: #F7F3E9;
      border: 1px solid #D8D0C1;
      font-size: 12.5px;
      line-height: 1.4;
      color: #302E29;
    }
    body.dark .va-step-box, html.dark .va-step-box {
      background: #302E29;
      border-color: #524D43;
      color: #E8DCC5;
    }
    .va-step-meta {
      font-size: 10.5px;
      font-weight: 700;
      color: #C97957;
      margin-bottom: 2px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .va-note {
      font-size: 10.5px;
      color: #594F43;
      opacity: 0.85;
    }
    body.dark .va-note, html.dark .va-note { color: #C4B9A6; }
    .va-status {
      font-size: 11.5px;
      font-weight: 600;
      padding: 5px 9px;
      border-radius: 8px;
      background: #E5ECDD;
      color: #302E29;
    }
    .va-status.error { background: rgba(201, 121, 87, 0.16); color: #8F4F35; }
    .va-status.listen { background: rgba(201, 121, 87, 0.22); color: #302E29; }
    body.dark .va-status, html.dark .va-status { background: #414B38; color: #E8DCC5; }
    body.dark .va-status.error, html.dark .va-status.error { background: rgba(201, 121, 87, 0.28); color: #F7F3E9; }
    .va-controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .va-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 34px;
      padding: 0 11px;
      border-radius: 9px;
      border: 1px solid #D8D0C1;
      background: #E8DCC5;
      color: #594F43;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      transition: background-color 180ms ease, transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
    }
    .va-btn:hover:not(:disabled) {
      background: #DCCDB2;
      border-color: #788B62;
      transform: translateY(-1px);
    }
    .va-btn:disabled { opacity: 0.48; cursor: not-allowed; }
    .va-btn-primary {
      background: #788B62;
      border-color: #657B55;
      color: #FFFFFF;
    }
    .va-btn-primary:hover:not(:disabled) { background: #657B55; }
    .va-btn-mic {
      background: #C97957;
      border-color: #B16445;
      color: #FFFFFF;
      border-radius: 999px;
      padding: 0 12px;
    }
    .va-btn-mic:hover:not(:disabled) {
      background: #B16445;
      box-shadow: 0 0 0 4px rgba(201, 121, 87, 0.28);
    }
    .va-btn-mic.listening {
      box-shadow: 0 0 0 6px rgba(201, 121, 87, 0.34);
    }
    body.dark .va-btn:not(.va-btn-primary):not(.va-btn-mic),
    html.dark .va-btn:not(.va-btn-primary):not(.va-btn-mic) {
      background: #414B38;
      color: #E8DCC5;
      border-color: #524D43;
    }
    .va-active-step-row {
      outline: 2px solid #C97957 !important;
      background: #DCE8D4 !important;
      border-radius: 8px;
    }
    body.dark .va-active-step-row, html.dark .va-active-step-row {
      background: #4B5740 !important;
    }
    @media (max-width: 640px) {
      .va-root { bottom: 10px; left: 10px; right: 10px; transform: none; }
      .va-panel { width: 100%; }
      .va-fab { float: right; }
    }
    @media (prefers-reduced-motion: reduce) {
      .va-root * { transition: none !important; animation: none !important; }
    }
  `;
  document.head.appendChild(style);

  // --- SpeechSynthesis helper (Server-ready hook; zero API keys in frontend) ---
  function getLocale(lang) {
    return lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  }

  function stopSpeech() {
    state.playingAll = false;
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (_) {}
  }

  function speakText(text, lang, onEnd) {
    if (state.muted || !text) {
      if (onEnd) onEnd();
      return;
    }
    try {
      if (!('speechSynthesis' in window)) {
        if (onEnd) onEnd();
        return;
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const locale = getLocale(lang);
      u.lang = locale;
      u.rate = 0.94;
      const voices = window.speechSynthesis.getVoices() || [];
      const exact = voices.find(v => (v.lang || '').toLowerCase() === locale.toLowerCase());
      const prefix = voices.find(v => (v.lang || '').toLowerCase().startsWith(lang));
      if (exact) u.voice = exact;
      else if (prefix) u.voice = prefix;
      u.onend = () => { if (onEnd) onEnd(); };
      u.onerror = () => { if (onEnd) onEnd(); };
      window.speechSynthesis.speak(u);
    } catch (_) {
      if (onEnd) onEnd();
    }
  }

  // --- Read active route steps directly from 2D or 3D DOM ---
  function scrapeSteps() {
    let els = [];
    if (MAP_TYPE === '2d') {
      const list = document.getElementById('stepsList');
      if (list) els = Array.from(list.querySelectorAll('li'));
    } else {
      const list = document.getElementById('directionsList');
      if (list) els = Array.from(list.querySelectorAll('li'));
    }
    const texts = els.map(li => {
      const textSpan = li.querySelector('.step-text');
      if (textSpan) return textSpan.textContent.trim();
      const spans = li.querySelectorAll('span');
      if (spans.length >= 2) return spans[spans.length - 1].textContent.trim();
      return li.textContent.trim();
    }).filter(Boolean);

    const sig = texts.join('|');
    if (sig !== state.lastSig) {
      state.lastSig = sig;
      state.steps = texts;
      state.stepEls = els;
      state.index = 0;
      stopSpeech();
      render();
      if (texts.length > 0 && state.open && !state.muted) {
        speakCurrent();
      }
    } else {
      state.stepEls = els;
    }
    highlightActiveStep();
  }

  function highlightActiveStep() {
    state.stepEls.forEach((el, i) => {
      if (state.open && state.steps.length > 0 && i === state.index) {
        el.classList.add('va-active-step-row');
      } else {
        el.classList.remove('va-active-step-row');
      }
    });
  }

  function getLocalizedStep(idx) {
    if (!state.steps[idx]) return '';
    return localizeStepText(state.steps[idx], state.lang);
  }

  function speakCurrent() {
    const txt = getLocalizedStep(state.index);
    if (!txt) return;
    speakText(txt, state.lang);
  }

  function playAllFromCurrent() {
    if (state.steps.length === 0) return;
    if (state.muted) {
      state.muted = false;
      try { sessionStorage.setItem('campus_voice_muted', '0'); } catch (_) {}
    }
    state.playingAll = true;
    render();
    function next() {
      if (!state.playingAll) return;
      const txt = getLocalizedStep(state.index);
      render();
      highlightActiveStep();
      speakText(txt, state.lang, () => {
        if (!state.playingAll) return;
        if (state.index < state.steps.length - 1) {
          state.index++;
          next();
        } else {
          state.playingAll = false;
          render();
        }
      });
    }
    next();
  }

  // --- Voice Search matching (EN / TE / HI -> map destination trigger) ---
  function normalizeRoomCode(spoken) {
    const m = spoken.toLowerCase().replace(/\s+/g, ' ').match(/\b([a-z]{1,2})\s*[-–]?\s*(\d{1,3})\b/);
    if (m) return `${m[1].toUpperCase()}-${m[2]}`;
    return null;
  }

  function resolveVoiceTarget(transcript) {
    const low = transcript.toLowerCase().trim();
    for (const alias of SPOKEN_ALIASES) {
      if (alias.terms.some(term => low.includes(term.toLowerCase()))) {
        return alias.target;
      }
    }
    const code = normalizeRoomCode(transcript);
    if (code) return code;
    return transcript.trim();
  }

  function applyVoiceSearchToMap(targetText) {
    if (MAP_TYPE === '2d') {
      const toInput = document.getElementById('toInput');
      const toDropdown = document.getElementById('toDropdown');
      const goBtn = document.getElementById('goBtn');
      if (!toInput || !toDropdown) return false;
      toInput.value = targetText;
      toInput.dispatchEvent(new Event('input', { bubbles: true }));
      toInput.dispatchEvent(new Event('focus', { bubbles: true }));
      const firstOption = toDropdown.querySelector('.dd-item');
      if (firstOption) {
        firstOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        firstOption.click();
        if (goBtn) goBtn.click();
        return true;
      }
      return false;
    } else {
      const toSearch = document.getElementById('toSearch');
      const toDropdown = document.getElementById('toDropdown');
      const goBtn = document.getElementById('btnShowDirectPath');
      if (!toSearch || !toDropdown) return false;
      toSearch.value = targetText;
      toSearch.dispatchEvent(new Event('input', { bubbles: true }));
      toSearch.dispatchEvent(new Event('focus', { bubbles: true }));
      const firstBtn = toDropdown.querySelector('button');
      if (firstBtn) {
        firstBtn.click();
        setTimeout(() => { if (goBtn) goBtn.click(); }, 80);
        return true;
      }
      return false;
    }
  }

  function handleVoiceQuery(transcript) {
    const t = I18N[state.lang] || I18N.en;
    const raw = String(transcript || '').trim();
    if (!raw) {
      state.statusKind = 'error';
      state.statusMsg = t.notUnderstood;
      render();
      return;
    }

    // 1) Check Department + Section -> Room Number (e.g. "ECE 2", "CSE 1", "2nd year ECE", "ఈసీఈ 2")
    if (typeof window.matchCampusSection === 'function' && typeof window.routeToCampusSection === 'function') {
      const secHits = window.matchCampusSection(raw);
      const hasNumOrSec = /\d|\b(a|b|c|d|e)\b/i.test(raw) || /ఈసీఈ|ఈసిఈ|ईसीई|సిఎస్ఇ|సీఎస్ఈ|सीएसई|ఐటీ|आईटी/.test(raw);
      if (secHits && secHits.length > 0 && hasNumOrSec) {
        const topSec = secHits[0];
        window.routeToCampusSection(topSec);
        state.statusKind = 'ok';
        state.statusMsg = `${t.matchedPrefix}: ${topSec.section_label} → ${topSec.room_code} (${topSec.building_name})`;
        setTimeout(scrapeSteps, 250);
        render();
        return;
      }
    }

    // 2) Check spoken multilingual aliases (TE / HI / EN)
    const low = raw.toLowerCase();
    for (const alias of SPOKEN_ALIASES) {
      if (alias.terms.some(term => low.includes(term.toLowerCase()))) {
        const ok = applyVoiceSearchToMap(alias.target);
        if (ok) {
          state.statusKind = 'ok';
          state.statusMsg = `${t.matchedPrefix}: ${alias.target}`;
          setTimeout(scrapeSteps, 250);
          render();
          return;
        }
      }
    }

    // 3) Check complete 326-room + 18-block fuzzy catalog (handles "DB-303", "DA 303", "libry", "cantean")
    if (typeof window.fuzzyFindCampusLocations === 'function') {
      const hits = window.fuzzyFindCampusLocations(raw, { limit: 1 });
      if (hits && hits.length > 0) {
        const h = hits[0];
        const queryTarget = h.kind === 'room' ? h.code : h.name;
        const ok = applyVoiceSearchToMap(queryTarget);
        if (ok) {
          state.statusKind = 'ok';
          state.statusMsg = `${h.exact ? t.matchedPrefix : t.nearestLabel}: ${h.code} — ${h.name} (${h.building_short}${h.floor_label ? ', ' + h.floor_label : ''})`;
          setTimeout(scrapeSteps, 250);
          render();
          return;
        }
      }
    }

    // 4) Direct fallback to map search bar
    const target = resolveVoiceTarget(raw);
    const ok = applyVoiceSearchToMap(target);
    if (ok) {
      state.statusKind = 'ok';
      state.statusMsg = `${t.matchedPrefix}: ${target}`;
      setTimeout(scrapeSteps, 250);
    } else {
      state.statusKind = 'error';
      state.statusMsg = `${t.noMatch}: "${raw}"`;
    }
    render();
  }

  let activeRec = null;

  function startVoiceSearch() {
    const t = I18N[state.lang] || I18N.en;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      state.statusKind = 'error';
      state.statusMsg = t.unsupported;
      render();
      return;
    }
    if (state.listening && activeRec) {
      try { activeRec.stop(); } catch (_) {}
      state.listening = false;
      render();
      return;
    }
    stopSpeech();
    let finalTranscript = '';
    try {
      const rec = new SpeechRec();
      activeRec = rec;
      rec.lang = getLocale(state.lang);
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.continuous = false;
      state.listening = true;
      state.statusKind = 'listen';
      state.statusMsg = t.listening;
      render();

      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const piece = (ev.results[i][0] && ev.results[i][0].transcript) || '';
          if (ev.results[i].isFinal) finalTranscript += ' ' + piece;
          else interim += piece;
        }
        const preview = (finalTranscript || interim).trim();
        if (preview) {
          state.statusKind = 'listen';
          state.statusMsg = `“${preview}”`;
          render();
        }
        if (finalTranscript.trim()) {
          state.listening = false;
          try { rec.stop(); } catch (_) {}
          handleVoiceQuery(finalTranscript.trim());
        }
      };
      rec.onerror = (ev) => {
        state.listening = false;
        const code = ev && ev.error;
        state.statusKind = 'error';
        if (code === 'not-allowed' || code === 'service-not-allowed') state.statusMsg = t.micErrDenied;
        else if (code === 'no-speech') state.statusMsg = t.micErrNoSpeech;
        else if (code === 'audio-capture') state.statusMsg = t.micErrAudio;
        else if (code === 'network') state.statusMsg = t.micErrNetwork;
        else state.statusMsg = `${t.notUnderstood}${code ? ' (' + code + ')' : ''}`;
        render();
      };
      rec.onend = () => {
        if (state.listening) {
          state.listening = false;
          if (finalTranscript.trim()) handleVoiceQuery(finalTranscript.trim());
          else render();
        }
        activeRec = null;
      };
      rec.start();
    } catch (_) {
      state.listening = false;
      activeRec = null;
      state.statusKind = 'error';
      state.statusMsg = t.micErrDenied;
      render();
    }
  }

  function setLang(lang) {
    if (lang !== 'en' && lang !== 'te' && lang !== 'hi') return;
    state.lang = lang;
    state.statusMsg = '';
    try { sessionStorage.setItem('campus_lang', lang); } catch (_) {}
    render();
    if (state.open && state.steps.length > 0 && !state.muted) {
      speakCurrent();
    }
  }

  // --- Mount Floating UI ---
  const root = document.createElement('div');
  root.className = 'va-root';
  document.body.appendChild(root);

  function render() {
    const t = I18N[state.lang] || I18N.en;
    highlightActiveStep();

    if (!state.open) {
      root.innerHTML = `
        <button type="button" class="va-fab ${state.listening ? 'va-listening' : ''}" id="vaOpenBtn" aria-label="${t.openLabel}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          <span>${t.openLabel}</span>
          <span style="opacity:0.88;font-size:11px;font-weight:600">(${state.lang.toUpperCase()})</span>
        </button>
      `;
      root.querySelector('#vaOpenBtn').onclick = () => {
        state.open = true;
        scrapeSteps();
        render();
        if (state.steps.length > 0 && !state.muted) speakCurrent();
      };
      return;
    }

    const activeText = state.steps.length > 0 ? getLocalizedStep(state.index) : t.noRoute;

    root.innerHTML = `
      <div class="va-panel" role="region" aria-label="${t.title}">
        <div class="va-head">
          <div class="va-title">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#788B62" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
            <span>${t.title}</span>
            <span style="font-size:10px;padding:2px 6px;border-radius:999px;background:#E5ECDD;color:#302E29;">${MAP_TYPE.toUpperCase()}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <div class="va-langs" role="group" aria-label="Voice language">
              <button type="button" class="va-lang-btn ${state.lang === 'en' ? 'active' : ''}" data-va-lang="en">EN</button>
              <button type="button" class="va-lang-btn ${state.lang === 'te' ? 'active' : ''}" data-va-lang="te">తెలుగు</button>
              <button type="button" class="va-lang-btn ${state.lang === 'hi' ? 'active' : ''}" data-va-lang="hi">हिन्दी</button>
            </div>
            <button type="button" class="va-close" id="vaCloseBtn" aria-label="${t.close}" title="${t.close}">✕</button>
          </div>
        </div>

        <div class="va-step-box">
          ${state.steps.length > 0 ? `<div class="va-step-meta">${t.stepLabel} ${state.index + 1} / ${state.steps.length}</div>` : ''}
          <div>${activeText}</div>
        </div>

        ${state.statusMsg ? `<div class="va-status ${state.statusKind}">${state.statusMsg}</div>` : ''}

        <form id="vaCmdForm" style="display:flex;gap:6px;align-items:center;">
          <input id="vaCmdInput" type="text" placeholder="${t.typeCmdPlaceholder}" autocomplete="off"
            style="flex:1;height:34px;padding:0 10px;border-radius:9px;border:1px solid #D8D0C1;background:#F7F3E9;color:#302E29;font-size:12px;outline:none;" />
          <button type="submit" class="va-btn va-btn-primary" style="height:34px;padding:0 12px;">${t.goLabel}</button>
        </form>

        <div class="va-controls">
          <button type="button" class="va-btn va-btn-mic ${state.listening ? 'listening' : ''}" id="vaMicBtn" title="${t.speakPlaceholder}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
            <span>${state.listening ? 'Stop…' : 'Mic'}</span>
          </button>
          <button type="button" class="va-btn" id="vaPrevBtn" ${state.index <= 0 || state.steps.length === 0 ? 'disabled' : ''}>‹ ${t.prev}</button>
          <button type="button" class="va-btn va-btn-primary" id="vaNextBtn" ${state.index >= state.steps.length - 1 || state.steps.length === 0 ? 'disabled' : ''}>${t.next} ›</button>
          <button type="button" class="va-btn" id="vaRepeatBtn" ${state.steps.length === 0 ? 'disabled' : ''}>↻ ${t.repeat}</button>
          <button type="button" class="va-btn" id="vaPlayAllBtn" ${state.steps.length === 0 ? 'disabled' : ''}>${state.playingAll ? `■ ${t.stop}` : `▶ ${t.playAll}`}</button>
          <button type="button" class="va-btn" id="vaMuteBtn">${state.muted ? `🔇 ${t.unmute}` : `🔊 ${t.mute}`}</button>
        </div>

        <div class="va-note">${t.noLiveGps}</div>
      </div>
    `;

    root.querySelector('#vaCloseBtn').onclick = () => {
      stopSpeech();
      state.open = false;
      render();
    };
    const cmdForm = root.querySelector('#vaCmdForm');
    if (cmdForm) {
      cmdForm.onsubmit = (e) => {
        e.preventDefault();
        const val = root.querySelector('#vaCmdInput').value.trim();
        if (val) handleVoiceQuery(val);
      };
    }
    root.querySelector('#vaMicBtn').onclick = startVoiceSearch;
    root.querySelector('#vaPrevBtn').onclick = () => {
      stopSpeech();
      if (state.index > 0) {
        state.index--;
        render();
        speakCurrent();
      }
    };
    root.querySelector('#vaNextBtn').onclick = () => {
      stopSpeech();
      if (state.index < state.steps.length - 1) {
        state.index++;
        render();
        speakCurrent();
      }
    };
    root.querySelector('#vaRepeatBtn').onclick = () => {
      stopSpeech();
      speakCurrent();
    };
    root.querySelector('#vaPlayAllBtn').onclick = () => {
      if (state.playingAll) {
        stopSpeech();
        render();
      } else {
        playAllFromCurrent();
      }
    };
    root.querySelector('#vaMuteBtn').onclick = () => {
      state.muted = !state.muted;
      try { sessionStorage.setItem('campus_voice_muted', state.muted ? '1' : '0'); } catch (_) {}
      if (state.muted) stopSpeech();
      else speakCurrent();
      render();
    };
    root.querySelectorAll('[data-va-lang]').forEach(btn => {
      btn.onclick = () => setLang(btn.getAttribute('data-va-lang'));
    });
  }

  // --- Observe step lists for live route updates ---
  function initObservers() {
    const targetId = MAP_TYPE === '2d' ? 'stepsList' : 'directionsList';
    const target = document.getElementById(targetId);
    if (target && 'MutationObserver' in window) {
      const obs = new MutationObserver(() => scrapeSteps());
      obs.observe(target, { childList: true, subtree: true, characterData: true });
    }
    scrapeSteps();
  }

  // --- Listen to parent React app language & theme sync messages ---
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'CAMPUS_LANG_CHANGE' && (data.lang === 'en' || data.lang === 'te' || data.lang === 'hi')) {
      setLang(data.lang);
    }
    if (data.type === 'CAMPUS_THEME_CHANGE') {
      const dark = Boolean(data.dark);
      if (MAP_TYPE === '2d') {
        document.body.classList.toggle('dark', dark);
      } else {
        document.documentElement.classList.toggle('dark', dark);
      }
    }
  });

  // Boot once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { initObservers(); render(); });
  } else {
    initObservers();
    render();
  }
})();
