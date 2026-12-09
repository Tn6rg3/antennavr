// js/dictionary_manager.js

window.loadDictionaries = async function() {
    await Promise.all([
        window.fetchDictionary("parole.txt", 'it'),
        window.fetchDictionary("words.txt", 'en'),
        window.fetchDictionary("parole2.txt", 'arcade')
    ]);
    window.updateDictionary();
};

window.fetchDictionary = async function(url, lang) {
    try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("Offline o file non trovato");
        const text = await resp.text();
        // Supporta sia separazione per riga che per virgola
        const words = text.split(/[\n,]+/)
            .map(w => w.trim().toLowerCase())
            .filter(w => w.length > 2);

        if (words.length > 10) {
            if (lang === 'it') window.itDictionary = words;
            else if (lang === 'en') window.enDictionary = words;
            else if (lang === 'arcade') window.arcadeDictionary = words;
            return;
        }
        throw new Error("Dizionario troppo corto");
    } catch(e) {
        if (lang === 'it') window.itDictionary = FALLBACK_WORDS_IT.map(w => w.toLowerCase());
        else if (lang === 'en') window.enDictionary = FALLBACK_WORDS_EN.map(w => w.toLowerCase());
        else if (lang === 'arcade') window.arcadeDictionary = FALLBACK_WORDS_IT.map(w => w.toLowerCase());
    }
};

window.populateWordLengthSelectOptions = function() {
    const select = document.getElementById('wordLengthInput');
    if (!select) return;

    const currentVal = select.value || "0";
    let maxLen = 12;

    const dict = (window.masterDictionary && window.masterDictionary.length > 0)
        ? window.masterDictionary
        : ((window.itDictionaryCombined && window.itDictionaryCombined.length > 0) ? window.itDictionaryCombined : []);

    if (dict && dict.length > 0) {
        dict.forEach(w => {
            if (w && w.length > maxLen) maxLen = w.length;
        });
    }

    select.innerHTML = '<option value="0" id="txt_word_len_any">Qualsiasi</option>';

    for (let i = 3; i <= maxLen; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = String(i);
        if (String(i) === String(currentVal)) opt.selected = true;
        select.appendChild(opt);
    }
};

window.updateDictionary = function() {
    // Uniamo 'parole.txt' e 'parole2.txt' in un unico master dictionary italiano completo e ricchissimo
    const combinedIt = Array.from(new Set([
        ...(window.itDictionary || []),
        ...(window.arcadeDictionary || []),
        ...(typeof FALLBACK_WORDS_IT !== 'undefined' ? FALLBACK_WORDS_IT.map(w => w.toLowerCase()) : [])
    ])).filter(w => w && w.length >= 2);

    window.itDictionaryCombined = combinedIt;
    window.masterDictionary = (currentLang === 'en' && window.enDictionary && window.enDictionary.length > 0)
        ? window.enDictionary
        : combinedIt;

    if (typeof window.populateWordLengthSelectOptions === 'function') {
        window.populateWordLengthSelectOptions();
    }
};

window.getDailyWords = function(num) {
    window.updateDictionary();
    // 1. Data locale formattata YYYYMMDD per garantire che tutti gli utenti nello stesso giorno abbiano lo stesso seed
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const seed = parseInt(`${year}${month}${day}`);

    const prng = mulberry32(seed);

    // 2. Base Dizionario Fisso ed Ordinato Alfabeticamente (Indipendente dalle impostazioni lingua dell'utente)
    let baseDict = [];
    if (window.itDictionaryCombined && window.itDictionaryCombined.length > 0) {
        baseDict = [...window.itDictionaryCombined];
    } else if (window.itDictionary && window.itDictionary.length > 0) {
        baseDict = [...window.itDictionary];
    } else if (typeof FALLBACK_WORDS_IT !== 'undefined' && FALLBACK_WORDS_IT.length > 0) {
        baseDict = [...FALLBACK_WORDS_IT].map(w => w.toLowerCase());
    } else {
        baseDict = ["radio", "morse", "telegrafia", "antenna", "frequenza", "stazione", "segnale", "ricevitore", "trasmettitore", "manipolatore"];
    }

    // Ordina alfabeticamente per garantire che l'array di partenza sia IDENTICO al 100% su tutti i client
    baseDict.sort();

    // 3. Shuffle Deterministico Fisher-Yates basato su PRNG Mulberry32
    for (let i = baseDict.length - 1; i > 0; i--) {
        const j = Math.floor(prng() * (i + 1));
        [baseDict[i], baseDict[j]] = [baseDict[j], baseDict[i]];
    }

    const result = [];
    while (result.length < num) {
        for (let i = 0; i < baseDict.length && result.length < num; i++) {
            result.push(baseDict[i].toUpperCase());
        }
    }
    return result;
};

window.getTriDailyWords = function(num) {
    window.updateDictionary();
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot(d) : { wordCount: 10, seedSuffix: '_01' };
    const targetNum = num || slotInfo.wordCount || 10;

    const seedStr = `${year}${month}${day}${slotInfo.seedSuffix}`;
    let numericSeed = 0;
    for (let i = 0; i < seedStr.length; i++) {
        numericSeed = ((numericSeed << 5) - numericSeed) + seedStr.charCodeAt(i);
        numericSeed |= 0;
    }
    numericSeed = Math.abs(numericSeed);

    const prng = mulberry32(numericSeed);

    let baseDict = [];
    if (window.itDictionaryCombined && window.itDictionaryCombined.length > 0) {
        baseDict = [...window.itDictionaryCombined];
    } else if (window.itDictionary && window.itDictionary.length > 0) {
        baseDict = [...window.itDictionary];
    } else if (typeof FALLBACK_WORDS_IT !== 'undefined' && FALLBACK_WORDS_IT.length > 0) {
        baseDict = [...FALLBACK_WORDS_IT].map(w => w.toLowerCase());
    } else {
        baseDict = ["radio", "morse", "telegrafia", "antenna", "frequenza", "stazione", "segnale", "ricevitore", "trasmettitore", "manipolatore"];
    }

    baseDict.sort();

    for (let i = baseDict.length - 1; i > 0; i--) {
        const j = Math.floor(prng() * (i + 1));
        [baseDict[i], baseDict[j]] = [baseDict[j], baseDict[i]];
    }

    const result = [];
    while (result.length < targetNum) {
        for (let i = 0; i < baseDict.length && result.length < targetNum; i++) {
            result.push(baseDict[i].toUpperCase());
        }
    }
    return result;
};

window.getGameWords = function(num, mode, options = {}) {
    window.updateDictionary();

    if (!window.masterDictionary || window.masterDictionary.length === 0) {
        window.masterDictionary = (typeof window.FALLBACK_WORDS_IT !== 'undefined') ? window.FALLBACK_WORDS_IT.map(w => w.toLowerCase()) : ["radio", "morse", "telegrafia"];
    }

    if (mode === 'daily_challenge') return window.getDailyWords(num);
    if (mode === 'tri_daily') return window.getTriDailyWords(num);
    if (mode === 'callsign' || mode === 'weekly_callsign') return window.getCallsignWords(num);

    if (window.GAME_MODES && window.GAME_MODES[mode] && typeof window.GAME_MODES[mode].generateWords === 'function') {
        return window.GAME_MODES[mode].generateWords(num, { master: window.masterDictionary, custom: window.customDictionary }, options);
    }

    if (mode === 'custom' && window.customDictionary && window.customDictionary.length > 0) {
        let list = window.customDictionary;
        const targetLen = parseInt(options?.wordLength) || 0;
        if (targetLen > 0) {
            const filtered = list.filter(w => w.length === targetLen);
            if (filtered.length > 0) list = filtered;
        }
        return fisherYatesShuffle(list).slice(0, num).map(w => w.toUpperCase());
    }

    return fisherYatesShuffle(window.masterDictionary).slice(0, num).map(w => w.toUpperCase());
};

window.generateRealisticCallsign = function() {
    const callsignTemplates = [
        // ITALIA (Forte presenza dato il target)
        { type: 'IT', prefixes: ['IK', 'IZ', 'IU', 'IW', 'IT9', 'IS0', 'IN3', 'IV3', 'IP1', 'IQ'], digits: ['1','2','3','4','5','6','7','8','9','0'] },
        // USA (ARRL / FCC)
        { type: 'US', prefixes: ['K', 'W', 'N', 'AA', 'AB', 'AC', 'KB', 'KC', 'KD', 'KE', 'KF', 'WA', 'WB'], digits: ['1','2','3','4','5','6','7','8','9','0'] },
        // GERMANIA (DARC)
        { type: 'DE', prefixes: ['DL', 'DK', 'DF', 'DG', 'DH', 'DJ', 'DO', 'DB'], digits: ['1','2','3','4','5','6','7','8','9','0'] },
        // REGNO UNITO (RSGB)
        { type: 'UK', prefixes: ['G', 'M', '2E0', '2E1', 'MM0', 'MW0', 'GI0', 'GM0'], digits: ['0','1','2','3','4','5','6','7','8','9'] },
        // FRANCIA (REF)
        { type: 'FR', prefixes: ['F', 'FA', 'FB', 'FC', 'FD', 'FG', 'FH', 'FM', 'FO'], digits: ['1','2','3','4','5','6','8'] },
        // SPAGNA (URE)
        { type: 'ES', prefixes: ['EA', 'EB', 'EC', 'ED', 'EF'], digits: ['1','2','3','4','5','6','7','8'] },
        // GIAPPONE (JARL)
        { type: 'JP', prefixes: ['JA', 'JH', 'JR', 'JE', 'JF', 'JG', 'JI', 'JJ'], digits: ['1','2','3','4','5','6','7','8','9','0'] },
        // OLANDA
        { type: 'NL', prefixes: ['PA', 'PB', 'PD', 'PE', 'PI'], digits: ['0','1','2','3','4','5','7','8','9'] },
        // SVIZZERA / AUSTRIA
        { type: 'CH_OE', prefixes: ['HB9', 'HB0', 'OE1', 'OE3', 'OE5', 'OE6'], digits: [''] },
        // CANADA
        { type: 'CA', prefixes: ['VE', 'VA', 'VY'], digits: ['1','2','3','4','5','6','7'] },
        // SVEZIA / NORVEGIA / FINLANDIA
        { type: 'SCA', prefixes: ['SM', 'SA', 'LA', 'LB', 'OH', 'OH0'], digits: ['0','1','2','3','4','5','6','7'] },
        // EST EUROPA (Polonia, Cechia, Ungheria, Croazia, Slovenia, Romania)
        { type: 'EAST', prefixes: ['SP', 'SQ', 'OK', 'OL', 'OM', 'HA', 'HG', '9A', 'S5', 'E7', 'UR', 'US', 'RA', 'RK'], digits: ['1','2','3','4','5','6','7','8','9','0'] },
        // SUD AMERICA / AUSTRALIA / SUDAFRICA
        { type: 'WORLD', prefixes: ['PY', 'PU', 'LU', 'LW', 'VK', 'ZL', 'ZS'], digits: ['1','2','3','4','5','6','7','8'] }
    ];

    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    const template = callsignTemplates[Math.floor(Math.random() * callsignTemplates.length)];
    let prefix = template.prefixes[Math.floor(Math.random() * template.prefixes.length)];

    if (!/\d/.test(prefix)) {
        const digit = template.digits[Math.floor(Math.random() * template.digits.length)];
        prefix += digit;
    }

    const suffixLen = (Math.random() < 0.20) ? 2 : 3;
    let suffix = "";
    for (let i = 0; i < suffixLen; i++) {
        suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    let callsign = (prefix + suffix).toUpperCase();

    if (Math.random() < 0.10) {
        callsign += (Math.random() < 0.70 ? "/P" : "/QRP");
    }

    return callsign;
};

window.getCallsignWords = function(count = 50) {
    let words = [];
    for (let i = 0; i < count; i++) {
        words.push(window.generateRealisticCallsign());
    }
    return words;
};

window.updateCustomDictStatus = function() {
    const statusEl = document.getElementById('customDictStatus');
    if (!statusEl) return;
    if (window.customDictionary && window.customDictionary.length > 0) {
        statusEl.textContent = `✅ Caricate ${window.customDictionary.length} parole personalizzate.`;
        statusEl.style.color = 'var(--link-color)';
    } else {
        statusEl.textContent = "Nessun file caricato.";
        statusEl.style.color = 'var(--hint-color)';
    }
};

window.handleCustomDictUpload = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const text = e.target.result;
        // Divide per spazi, virgole o nuove righe
        const words = text.split(/[\s,]+/)
            .map(w => w.trim().toLowerCase())
            .filter(w => w.length >= 3);

        if (words.length > 0) {
            window.customDictionary = words;
            localStorage.setItem("cwgame_custom_dict", JSON.stringify(words));
            window.updateCustomDictStatus();
            showToast(`Dizionario caricato: ${words.length} parole.`);
        } else {
            showToast("Il file non contiene parole valide (min. 3 caratteri).");
        }
    };
    reader.onerror = function() {
        showToast("Errore durante la lettura del file.");
    };
    reader.readAsText(file);
};

// Inizializzazione listener caricamento file
setTimeout(() => {
    const fileInput = document.getElementById('customDictFileInput');
    if (fileInput) {
        fileInput.addEventListener('change', window.handleCustomDictUpload);
    }
}, 2000);

function mulberry32(a) {
    return function() {
        var t = a += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
