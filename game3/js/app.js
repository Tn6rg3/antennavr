// ============================================================================
// APP.JS - ENTRY POINT & GLOBAL STATE
// ============================================================================

const BOT_USERNAME = "cwappgame_bot";
const WEBAPP_NAME = "cwgame";
const APP_VERSION = "20261216.326";

// URL della Web App di Google Apps Script per la validazione identità (Letto dinamicamente da Firebase Config)
let VALIDATION_SERVER_URL = window.VALIDATION_SERVER_URL || "";

// --- FUNZIONE DI SALVATAGGIO CONFIGURAZIONE DINAMICA FIREBASE ---
window.saveFirebaseConfigUrl = function(key, newUrl) {
    if (!key || !newUrl) return;
    const cleanUrl = newUrl.trim();
    if (typeof db !== 'undefined' && db) {
        db.ref(`config/${key}`).set(cleanUrl).then(() => {
            if (key === 'validation_server_url') window.VALIDATION_SERVER_URL = cleanUrl;
            if (typeof showToast === 'function') showToast(`🔒 Config '${key}' salvato su Firebase!`);
            console.log(`✓ Firebase Config '${key}' updated:`, cleanUrl);
        }).catch(err => {
            console.error("Firebase Config Save Error:", err);
            alert("Errore salvataggio Firebase: " + err.message);
        });
    } else {
        alert("⚠️ Connessione Firebase in fase di inizializzazione, riprova tra un istante.");
    }
};

window.Telegram.WebApp.ready();
window.Telegram.WebApp.expand();

window.tg = window.Telegram.WebApp;
const tg = window.tg;

// --- GESTIONE DATI UTENTE (Supporto Browser Esterno) ---
// Recuperiamo initData sia dalla WebApp che dai parametri URL (per browser esterno)
const urlParams = new URLSearchParams(window.location.search);

// TELEGRAM DESKTOP PC FIX: Telegram Desktop usa 'tgWebAppData' nella query string dell'iframe
const rawInitData = tg.initData || urlParams.get('initData') || urlParams.get('tgWebAppData') || "";
window.tgInitData = rawInitData;

let userFromUrl = null;
try {
    if (rawInitData) {
        const decoded = decodeURIComponent(rawInitData);
        const userMatch = decoded.match(/user=([^&]+)/);
        if (userMatch) userFromUrl = JSON.parse(decodeURIComponent(userMatch[1]));
    }
} catch(e) { console.warn("Init: Errore parsing user da URL", e); }

window.tgUser = tg.initDataUnsafe?.user || userFromUrl;
let tgUser = window.tgUser;
window.tgUsername = tgUser?.username || "";
let tgUsername = window.tgUsername;
const startParam = tg.initDataUnsafe?.start_param || urlParams.get('startapp');

// --- GESTIONE SCHERMO RESIZE E TASTIERA MOBILE ---
if (typeof tg.disableVerticalSwipes === 'function') {
    tg.disableVerticalSwipes();
}

function updateViewportHeight() {
    if (!tg.isExpanded) tg.expand();
    const height = tg.viewportHeight || tg.viewportStableHeight || window.innerHeight;
    document.documentElement.style.height = `${height}px`;
    document.body.style.height = `${height}px`;
    document.body.style.minHeight = `${height}px`;
}

updateViewportHeight();
tg.onEvent('viewportChanged', updateViewportHeight);
window.addEventListener('resize', updateViewportHeight);
window.addEventListener('focus', updateViewportHeight);

// --- GESTIONE RIPRISTINO ED INATTIVITÀ APP (PREVIENE APP BLOCCATA DA BACKGROUND) ---
const handleAppPause = () => {
    console.log("App: App in background, stacco listener temporanei per azzerare il download...");
    if (typeof window.detachTempBackgroundListeners === 'function') {
        window.detachTempBackgroundListeners();
    }
};

const handleAppResume = (isForeground = true) => {
    console.log("App: Ripristino visibilità e risveglio da background...");

    // 1. Sblocco e ripristino incondizionato di tutti i contesti Web Audio
    if (typeof window.resumeAudioContext === 'function') {
        window.resumeAudioContext();
    }

    // 2. Sblocco DOM, Tastiera e Input di gioco
    if (typeof window.initDOMCache === 'function') window.initDOMCache();
    if (els && els.permanentGameInput) {
        els.permanentGameInput.disabled = false;
        els.permanentGameInput.removeAttribute('disabled');
    }
    inputActive = true;

    // 3. Ripristino Connessione Firebase
    if (window.db) {
        window.db.goOnline();
    }

    // 4. Riattiva listener essenziali di presenza e bacheca
    if (typeof window.listenToOnlineUsers === 'function') window.listenToOnlineUsers();
    if (typeof window.listenToRooms === 'function') window.listenToRooms();

    // Aggiorniamo subito lo stato di presenza su Firebase
    updateAppStatus(true);
};

// Listener per eventi del ciclo di vita Telegram WebApp (Sblocco immediato su risveglio)
if (window.Telegram && window.Telegram.WebApp) {
    try {
        window.Telegram.WebApp.onEvent('viewportChanged', (e) => {
            if (e && e.isStateChanged) handleAppResume(false);
        });
        window.Telegram.WebApp.onEvent('activated', () => {
            handleAppResume(false);
        });
    } catch(e) {}
}

// Sblocco AudioContext al primo tocco sul display
window.addEventListener('pointerdown', () => {
    if (typeof window.resumeAudioContext === 'function') {
        window.resumeAudioContext();
    }
}, { passive: true });

// WATCHDOG: Rileva risvegli dopo sospensioni prolungate (es. schermo spento a lungo)
let lastWatchdogTick = Date.now();
setInterval(() => {
    const now = Date.now();
    if (now - lastWatchdogTick > 30000) {
        console.warn("App: Watchdog rileva risveglio profondo, riattivo connessione...");
        handleAppResume(false);
    }
    lastWatchdogTick = now;
}, 5000);

document.addEventListener('visibilitychange', () => {
    const isVisible = !document.hidden;
    if (isVisible) {
        handleAppResume(true);
    } else {
        handleAppPause();
    }
});

// --- GESTIONE PRESENZA E FOCUS (HEARTBEAT) ---
const updateAppStatus = (isFocused) => {
    if (window.isMandatoryAliasPending || window.isUserBanned || !window.myId || !window.db) return;

    db.ref(`presence/${window.myId}`).update({
        isFocused: isFocused,
        lastActive: firebase.database.ServerValue.TIMESTAMP
    }).catch(() => {});
};

// Heartbeat ogni 60 secondi per confermare la presenza con consumo dati ridotto
setInterval(() => {
    if (!document.hidden) updateAppStatus(true);
}, 60000);

// --- UNLOCK AUDIO (SPECIFICO PER iOS/IPHONE) ---
// Su iPhone l'audio deve essere attivato da un gesto esplicito dell'utente.
// Questo listener si attiva al primo tocco o click e "sblocca" l'AudioContext.
const unlockAudio = () => {
    if (typeof window.resumeAudioContext === 'function') {
        window.resumeAudioContext();
    }
    // Rimuoviamo i listener una volta sbloccato l'audio per non appesantire il sistema
    window.removeEventListener('mousedown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('mousedown', unlockAudio);
window.addEventListener('touchstart', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// --- MAPPA DOM DINAMICA (Proxy) ---
window.els = new Proxy({}, { get: (target, id) => document.getElementById(id) });
const els = window.els;

window.escapeHtml = function(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
};

// --- COSTANTI DI STORAGE ---
const STORAGE_ROOM_KEY = "cwgame_last_room";
const STORAGE_DAILY_STATUS_KEY = "cwgame_daily_shown";
const STORAGE_LAST_ANNOUNCEMENT_ID = "cwgame_last_announcement_id";
const STORAGE_CUSTOM_DICT_KEY = "cwgame_custom_dict";
const STORAGE_CHAT_MUTED_KEY = "cwgame_chat_muted";
const STORAGE_PREF_WPM = "cwgame_pref_wpm";
const STORAGE_PREF_WORDS = "cwgame_pref_words";
const STORAGE_PREF_WORD_LEN = "cwgame_pref_word_len";
const STORAGE_PREF_TONE = "cwgame_pref_tone";
const STORAGE_PREF_CHAR_SPACE = "cwgame_pref_char_space";
const STORAGE_PREF_WORD_SPACE = "cwgame_pref_word_space";

window.getUserPreferredTone = function() {
    const saved = localStorage.getItem(STORAGE_PREF_TONE) || localStorage.getItem('cwgame_pref_tone');
    if (saved) return parseInt(saved) || 600;
    const inputTone = parseInt(document.getElementById('toneInput')?.value);
    if (inputTone) return inputTone;
    return parseInt(window.currentTone) || 600;
};
const STORAGE_PREF_FIXED = "cwgame_pref_fixed";
const STORAGE_PREF_EASY = "cwgame_pref_easy";
const STORAGE_PREF_SPECTATE = "cwgame_pref_spectate";
const STORAGE_PREF_VOICE_INPUT = "cwgame_pref_voice_input";
const STORAGE_PUSH_NOTIFS_KEY = "cwgame_push_notifs";
const STORAGE_CHAT_CW_ENABLED = "cwgame_chat_cw_enabled";
const STORAGE_CHAT_CW_WPM = "cwgame_chat_cw_wpm";
const STORAGE_CHAT_CW_TONE = "cwgame_chat_cw_tone";

const DEBUG_MODE = false;
window.logDebug = (...args) => { if (DEBUG_MODE) console.log(...args); };

// --- STATO GLOBALE ---
window.myName = "";
window.myId = "";
window.myPrivacy = true;
window.myPrivacyOnline = false;
window.myPrivacyLeaderboard = false;
window.myPushNotifs = localStorage.getItem(STORAGE_PUSH_NOTIFS_KEY) !== 'false';
window.myTeamId = null;
window.myTeamName = "";
window.isTeamCaptain = false;
let db = null, auth = null, currentLang = 'it';
window.activeChatContext = null; // RESO GLOBALE
let activeTab = "room", isChatDrawerOpen = false;
let isGlobalChatMuted = false;
let isChatCwEnabled = false, chatCwWpm = 20, chatCwTone = 600;
let chatCwAudioQueue = [], isChatCwPlaying = false;
window.lastPlayedCwMsgTs = 0;
window.lastChatSentTs = 0; // Cooldown anti-spam per la chat

window.isChallenging = false;
window.isRejoining = false;
window.outgoingChallengeId = null; // ID dell'utente che HO sfidato
window.incomingChallengeId = null; // ID dell'utente che MI sfida
window.activeTrnId = null;
window.roomCode = "";
window.roomHostId = null;
window.lastPlayerCount = 0;
window.gameStartPlayerCount = 0;
window.gameRunning = false;
window.inputActive = false;
window.audioCtx = null;
window.gameWords = [];
window.wordIndex = 0;
window.currentWpm = 20;
window.baseWpm = 20;
window.currentTone = 600;
window.peakWpm = 0;
window.totalScore = 0;
window.currentStreak = 0;
window.usedReplay = false;
window.matchDetailsArray = [];
window.isSinglePlayer = true;
window.currentMode = "standard";
window.requestedWordCount = 10;
window.isFixedSpeed = false;
window.isEasyMode = false;
window.isSpeakMode = false; // NUOVO
window.voiceRate = 1.0;     // NUOVO
window.lastWordStartTime = 0;

// STATO CORSO CW
let isCourseMode = false, courseSessionTimer = null, coursePauseInterval = null;
window.courseData = null;

// STATO CO-OP
window.isCoopMode = false, coopActiveFreqIndex = 0;
let coopTimerInterval = null, coopDecayInterval = null;
window.perfectionQueue = []; // Coda per la modalità Perfezione
window.isPerfectionRetry = false; // Flag per sapere se la parola attuale è un recupero
window.perfectionWordsDone = 0; // Contatore parole nuove completate (corrette o sbagliate)
window.currentPerfectionWord = null;
window.currentPerfectionWpm = null;

// STATO ARCADE
let isArcadeMode = false, arcadeLives = 3, arcadeScore = 0, arcadeLevel = 1;
let arcadeWpm = 15, arcadeWordLen = 3, arcadeWordsSolved = 0, arcadeWordsAtCurrentLen = 0;
let arcadeActiveBrick = null, arcadeNextBrickTimeout = null;

// TIMERS E SCHEDULER
let lobbyTimerInterval = null, quizTimerInterval = null, ppTimerInterval = null;
let brCheckInterval = null, brTimerInterval = null;
let serverTimeOffset = 0;
let brBannerTimeout = null, brBannerDismissedToday = false;
let lastBRRoundPlayed = -1;

window.charSpaceWpm = 0;
window.wordSpaceMult = 1.0;
window.lastPlayedWordId = 0;
window.lastSeenGuessId = 0;

window.masterDictionary = [];
window.itDictionary = [];
window.enDictionary = [];
window.arcadeDictionary = [];
window.customDictionary = [];

let currentQuizQuestion = null, quizActiveBuzzerId = null;
let quizQuestionIndex = 0, randomizedQuizQuestions = [], lastLoadedQuizIndex = -1;
let nextWordTimeout = null;
let userMatchHistory = [];

// GESTIONE INATTIVITÀ
let lastActivityTs = Date.now();
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 Minuti

// GESTORE CENTRALE LISTENER
const listeners = {
    room: null, chat: null, pingPong: null, players: null, quizState: null,
    roomLb: null, presence: null, roomsList: null, invites: null, inviteAccepted: null,
    outgoingInvite: null, team: null, allTeams: null, trn: null, activeChat: {}
};

// --- UTILS ---
window.countInvalidChars = function(str) {
    if (!str) return 0;
    const safeRegex = /[a-zA-Z0-9 ÀÈÉÌÒÙàèéìòù]/gu;
    const clean = str.replace(safeRegex, '');
    return [...clean].length;
};

window.isNameValid = function(str) {
    if (!str) return false;
    const invalidCount = window.countInvalidChars(str);
    // Contiamo quanti caratteri alfanumerici reali ci sono
    const validCount = str.replace(/[^a-zA-Z0-9ÀÈÉÌÒÙàèéìòù]/gu, '').length;

    // Regola: Massimo 1 icona/simbolo E almeno 2 caratteri di testo/numeri
    if (invalidCount >= 2) return false;
    if (validCount < 2) return false;
    return true;
};

function fisherYatesShuffle(array) {
    if (!Array.isArray(array)) return [];
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function clearAllTimers() {
    // Fermiamo tutti gli intervalli e timeout di sistema
    const timers = [
        lobbyTimerInterval, quizTimerInterval, ppTimerInterval,
        coopTimerInterval, coopDecayInterval,
        courseSessionTimer, coursePauseInterval,
        arcadeNextBrickTimeout, nextWordTimeout,
        window.autoAdvanceTimer
    ];
    timers.forEach(t => { if(t) { clearInterval(t); clearTimeout(t); } });

    lobbyTimerInterval = quizTimerInterval = ppTimerInterval = null;
    coopTimerInterval = coopDecayInterval = null;
    courseSessionTimer = coursePauseInterval = null;
    arcadeNextBrickTimeout = null;
    nextWordTimeout = null;
    window.autoAdvanceTimer = null;
}

/**
 * RESET RIGOROSO DELLO STATO DI GIOCO
 * Da chiamare PRIMA di inizializzare i parametri di una nuova sessione
 */
window.closeAllModals = function() {
    const modalIds = [
        'dailyChallengeModal',
        'triDailyModal',
        'triDailyPreviewModal',
        'triDailyResultsModal',
        'courseSessionModal',
        'mandatoryAliasModal',
        'statInfoModal',
        'courseReminderModal'
    ];
    modalIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
};

window.resetGameState = function() {
    console.log("Game Core: Full state reset...");
    if (typeof window.closeAllModals === 'function') window.closeAllModals();

    // 1. Ferma tutto ciò che è in esecuzione
    gameRunning = false;
    inputActive = false;
    clearAllTimers();
    if (typeof stopAllMorseAudio === 'function') stopAllMorseAudio();

    // 2. Resetta flag di modalità (Verranno reimpostati dalla logica di avvio)
    isCourseMode = false;
    window.isCoopMode = false;
    isArcadeMode = false;
    if (typeof window.stopTowerClimb === 'function') window.stopTowerClimb();
    if (typeof window.exitQsoMode === 'function' && window.currentMode === 'qso') {
        // Pulizia QSO se stavamo uscendo da lì
    }
    window.isSinglePlayer = (document.getElementById('gameTypeInput')?.value === 'single');
    window.currentMode = document.getElementById('gameModeInput')?.value || 'standard';
    coopActiveFreqIndex = 0; // RESET INDICE FREQUENZA CO-OP

    // 2b. Reset specifico Perfezione
    window.perfectionQueue = [];
    window.isPerfectionRetry = false;
    window.perfectionWordsDone = 0;
    window.currentPerfectionWord = null;
    window.currentPerfectionWpm = null;

    // 3. Ripristina UI Input (Fix Spectator/Course residuals)
    if (els.permanentGameInput) {
        els.permanentGameInput.disabled = false;
        els.permanentGameInput.placeholder = "Digita qui...";
        els.permanentGameInput.value = "";
    }
    if (els.gameInputArea) els.gameInputArea.style.display = 'flex';
    if (els.pingPongSendArea) els.pingPongSendArea.style.display = 'none';

    // 4. Resetta variabili di sessione
    wordIndex = 0;
    totalScore = 0;
    currentStreak = 0;
    peakWpm = 0;
    matchDetailsArray = [];
    usedReplay = false;
    window.charsCurrentErrors = 0;

    // 5. Pulisce sessione corso pendente
    if (window.courseData) {
        window.courseData.current_day_session = null;
    }

    // 6. Resetta parametri audio avanzati
    window.charSpaceWpm = 0;
    window.wordSpaceMult = 1.0;
    window.isFixedSpeed = false;
    window.isEasyMode = false;
    if (els && els.easyModeCheckbox) els.easyModeCheckbox.checked = false;
    window.isAllowSpectators = false;
};

window.forceAppUpdate = function() {
    showToast("Aggiornamento...");
    if ('caches' in window) caches.keys().then(n => n.forEach(c => caches.delete(c)));
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(r => r.forEach(reg => reg.unregister()));
    setTimeout(() => { location.replace(location.pathname + "?v=" + Date.now()); }, 300);
};

if (els.updateBannerBtn) els.updateBannerBtn.addEventListener('click', window.forceAppUpdate);

function showToast(message) {
    // DISATTIVIAMO LE NOTIFICHE VISIVE DURANTE IL GIOCO
    if (gameRunning || isCourseMode) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (els.toastContainer) {
        els.toastContainer.appendChild(toast);
        setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 4000);
    }
}

window.openTelegramProfile = function(username) {
    if (username && String(username).trim() !== "") tg.openTelegramLink('https://t.me/' + username);
    else tg.showAlert("Profilo privato o senza username pubblico.");
};

window.toggleLanguage = function() {
    const newLang = (currentLang === 'it') ? 'en' : 'it';
    window.setLanguage(newLang);
    window.updateDictionary();
    showToast(newLang === 'it' ? "Lingua: Italiano" : "Language: English");
};

function updateMuteBtnUI() {
    if (els.muteGlobalChatBtn) {
        els.muteGlobalChatBtn.textContent = isGlobalChatMuted
            ? (currentLang === 'it' ? "🔇 Notifiche Disattivate" : "🔇 Notifications Muted")
            : (currentLang === 'it' ? "🔊 Notifiche Attive" : "🔊 Notifications Active");
    }
}
window.updateMuteBtnUI = updateMuteBtnUI;

// --- REGOLAMENTO ---
window.loadRegolamento = async function() {
    if (!els.regolamentoContainer) return;
    try {
        const response = await fetch('regolamento.html');
        if (!response.ok) throw new Error();
        const html = await response.text();

        // Creiamo un elemento temporaneo per il parsing sicuro
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        // Rimuoviamo eventuali script malevoli se presenti (ulteriori precauzione)
        const scripts = doc.querySelectorAll('script');
        scripts.forEach(s => s.remove());

        // Pulizia sicura del contenitore e inserimento
        els.regolamentoContainer.innerHTML = '';
        while (doc.body.firstChild) {
            els.regolamentoContainer.appendChild(doc.body.firstChild);
        }

        if (els.sendFeedbackBtn) {
            els.sendFeedbackBtn.onclick = () => {
                const url = `https://t.me/share/url?text=${encodeURIComponent("💡 Suggerimento: \n\n[Scrivi qui...]")}`;
                if (tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
            };
        }
    } catch (e) {
        console.error("Regolamento load error:", e);
        els.regolamentoContainer.innerHTML = `<div style="text-align:center;padding:15px;"><h3>📜 Regole</h3><p>Decodifica il Morse e scala la classifica!</p></div>`;
    }
};

window.toggleRegolamentoBox = function() {
    const box = document.getElementById('regolamentoContainer');
    const btn = document.getElementById('btnToggleRegolamento');
    if (!box) return;
    if (box.style.display === 'none' || !box.style.display) {
        box.style.display = 'block';
        if (btn) btn.textContent = '📜 Regolamento & Guida 🔼';
    } else {
        box.style.display = 'none';
        if (btn) btn.textContent = '📜 Regolamento & Guida 🔽';
    }
};

if(document.getElementById('gameModeInput')) document.getElementById('gameModeInput').addEventListener('change', (e) => {
    window.checkGameTypeUI?.();
    if (typeof window.displayGlobalRatings === 'function') window.displayGlobalRatings();
    if (e && e.target && e.target.value === 'cwg_activity') {
        if (typeof window.openCwgActivityScreen === 'function') window.openCwgActivityScreen();
    }
});
if(document.getElementById('gameTypeInput')) document.getElementById('gameTypeInput').addEventListener('change', () => {
    window.checkGameTypeUI?.();
    if (typeof window.displayGlobalRatings === 'function') window.displayGlobalRatings();
});
if(document.getElementById('groupCharSetInput')) document.getElementById('groupCharSetInput').addEventListener('change', () => {
    window.checkGameTypeUI?.();
});

window.ensureUidMapping = async function() {
    try {
        const cUid = firebase.auth().currentUser ? firebase.auth().currentUser.uid : null;
        if (cUid && window.myId && db) {
            const mappingRef = db.ref(`uid_mapping/${cUid}`);
            const mapSnap = await mappingRef.once('value');
            if (!mapSnap.exists() || mapSnap.val() !== window.myId) {
                await mappingRef.set(window.myId);
            }
        }
    } catch(e) { console.warn("Ensure Mapping Note:", e); }
};

window.isValidTelegramId = function(id) {
    if (!id) return false;
    const strId = String(id).trim();
    return strId !== "" && strId !== "undefined" && strId !== "null" && strId !== "0" && strId.length >= 3;
};

// --- STARTUP ---
// --- STARTUP ---
async function startApp() {
    if (!window.tgUser) {
        window.tgUser = tg.initDataUnsafe?.user;
    }
    const currentTgUser = window.tgUser;

    // BLOCCO RIGIDO ESTERNO: Accesso vietato al 100% se aperti fuori da Telegram
    if (!currentTgUser || !currentTgUser.id || !window.tgInitData) {
        console.warn("Security: External access blocked (No Telegram User).");
        if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
        if (els.errorScreen) els.errorScreen.classList.add('active-screen');
        return;
    }

    myName = currentTgUser.first_name || "Operatore";
    myId = currentTgUser.id ? currentTgUser.id.toString() : "";

    // 1. Fase di Verifica Identità (Backend Google Apps Script)
    const statusText = document.getElementById('initStatusText');
    if (statusText) statusText.textContent = "Verifica identità Morse...";

    try {
        const isVerified = await validateIdentity();

        // Segnaliamo che l'app ha superato la fase critica di avvio
        window.appIsReady = true;
        if (window.bootstrapTimer) clearTimeout(window.bootstrapTimer);

        if (!isVerified) {
            if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
            if (els.validationErrorScreen) els.validationErrorScreen.classList.add('active-screen');
            return;
        }
    } catch (e) {
        console.error("Validation failed:", e);
        // Se GAS risponde con errore, attiviamo la notifica bot
        const gasErrorMsg = "⚠️ <b>Errore di autenticazione.</b>\nIl server dei permessi non risponde. Riprova tra poco.";
        fetch(`${VALIDATION_SERVER_URL}?action=notify&targetId=${window.myId}&text=${encodeURIComponent(gasErrorMsg)}`, { mode: 'no-cors' });

        if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
        if (els.validationErrorScreen) els.validationErrorScreen.classList.add('active-screen');
        return;
    }

    // INIZIALIZZAZIONE PREVENTIVA FIREBASE SE NON ANCORA PRONTO


    const firebaseConfig = {
        apiKey: "AIzaSyDfbWSo7qs5ZH0jx2bRny4SGhRoKb2uDqU",
        authDomain: "telegrafiabot2.firebaseapp.com",
        databaseURL: "https://telegrafiabot2-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "telegrafiabot2",
        storageBucket: "telegrafiabot2.firebasestorage.app",
        messagingSenderId: "574151516430",
        appId: "1:574151516430:web:287262b799f0a6ad1b375f"
    };
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    if (!window.db) window.db = firebase.database();
    if (!window.auth) window.auth = firebase.auth();
    db = window.db;
    auth = window.auth;

    // ESEGUIAMO AUTH & CONTROLLO BAN SOLTANTO ORA CHE window.myId E' DEFINITO AL 100%!
    try {
        await window.auth.signInAnonymously();
    } catch(authErr) {
        console.warn("Auth Note:", authErr);
    }
    await window.ensureUidMapping();
        if (!window.isValidTelegramId(window.myId)) {
            console.warn("CW Game: Invalid Telegram ID.");
            return;
        }

        // --- 1. CONTROLLO BAN BLACKLIST PERMANENTE IMMEDIATO (PRIMA DELLA PRESENZA) ---
        try {
            const [banSnap1, banSnap2] = await Promise.all([
                db.ref(`appConfig/bannedUsers/${window.myId}`).once('value'),
                db.ref(`bannedUsers/${window.myId}`).once('value')
            ]);

            const isBanned = (banSnap1 && banSnap1.exists() && banSnap1.val() === true) ||
                             (banSnap2 && banSnap2.exists() && banSnap2.val() === true);

            if (isBanned) {
                window.isUserBanned = true;
                console.warn("CW Game: Accesso BLOCCATO.");

                // Cancella subito qualsiasi traccia di presenza
                db.ref(`presence/${window.myId}`).remove().catch(() => {});
                db.ref(`users/${window.myId}`).remove().catch(() => {});
                db.ref('.info/connected').off();

                alert("⛔ ACCESSO BLOCCATO\n\nIl tuo account Telegram è stato disabilitato dall'amministratore.");
                if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
                setTimeout(() => {
                    if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.close === 'function') {
                        window.Telegram.WebApp.close();
                    } else if (window.tg && typeof window.tg.close === 'function') {
                        window.tg.close();
                    } else {
                        location.reload();
                    }
                }, 800);
                return; // Interrompe l'avvio incondizionatamente!
            }
        } catch(e) {
            console.warn("Verify Ban Check Note:", e);
        }

        // --- 2. SISTEMA DI MAPPING E PRESENZA (Solo se ID valido e NON bannato) ---
        db.ref('.info/connected').on('value', async (s) => {
            if (s.val() === true && window.isValidTelegramId(window.myId) && !window.isUserBanned) {

                // Ripristina il mapping di sicurezza (solo se non gia impostato)
                try {
                    const cUid = firebase.auth().currentUser ? firebase.auth().currentUser.uid : null;
                    if (cUid) {
                        const mappingRef = db.ref(`uid_mapping/${cUid}`);
                        const mapSnap = await mappingRef.once('value');
                        if (!mapSnap.exists() || mapSnap.val() !== window.myId) {
                            await mappingRef.set(window.myId);
                        }
                    }
                } catch (e) { console.warn("Mapping Note:", e.message || e); }

                // BLOCCO PRESENZA SE L'ALIAS NON E' ANCORA STATO CONFERMATO O SE E' BANNATO
                if (window.isMandatoryAliasPending || window.isUserBanned) {
                    return;
                }

                // Ripristina la presenza online SOLO se ha un alias registrato
                const pRef = db.ref(`presence/${window.myId}`);
                pRef.onDisconnect().remove();
                const presenceData = {
                    name: window.myName || "Giocatore",
                    username: window.myPrivacy ? "" : tgUsername,
                    status: 'online',
                    uid: firebase.auth().currentUser.uid,
                    level: (window.userProgression && window.userProgression.level) ? window.userProgression.level : 1,
                    ts: firebase.database.ServerValue.TIMESTAMP,
                    lastActive: firebase.database.ServerValue.TIMESTAMP
                };
                pRef.set(presenceData);

                if (typeof window.setupBugSystem === 'function') {
                    window.setupBugSystem();
                }
            }
        });

        // LISTENER IN TEMPO REALE BAN ADMIN (CHIUSURA ISTANTANEA SE BANNATO DALL'ADMIN)
        db.ref(`appConfig/bannedUsers/${window.myId}`).on('value', banSnap => {
            if (banSnap && banSnap.exists() && banSnap.val() === true) {
                window.isUserBanned = true;
                console.warn("CW Game: Instant Admin Ban triggered.");
                if (window.db) {
                    db.ref(`presence/${window.myId}`).remove().catch(() => {});
                    db.ref(`users/${window.myId}`).remove().catch(() => {});
                    db.ref('.info/connected').off();
                }
                localStorage.clear();
                sessionStorage.clear();
                alert("⛔ ACCESSO BLOCCATO\n\nIl tuo account cwganme è stato disabilitato dall'amministratore.");
                setTimeout(() => {
                    if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.close === 'function') {
                        window.Telegram.WebApp.close();
                    } else {
                        location.reload();
                    }
                }, 800);
            }
        }, error => {
            console.error("Realtime ban listener error:", error);
        });

    // --- TELEGRAM TTS FIX: Svegliamo il motore vocale ---
    const synth = window.speechSynthesis || window.webkitSpeechSynthesis;
    if (synth) {
        synth.getVoices();
        if (synth.onvoiceschanged !== undefined) {
            synth.onvoiceschanged = () => synth.getVoices();
        }
    }

    await initGame();
}

window.fetchValidationUrlFromFirebase = async function() {
    if (window.VALIDATION_SERVER_URL && window.VALIDATION_SERVER_URL.startsWith('http')) {
        return window.VALIDATION_SERVER_URL;
    }
    try {
        if (typeof db !== 'undefined' && db) {
            let snap = await db.ref('appConfig/validation_server_url').once('value');
            if (!snap.exists() || !snap.val()) {
                snap = await db.ref('config/validation_server_url').once('value');
            }
            if (snap.exists() && snap.val()) {
                window.VALIDATION_SERVER_URL = snap.val().trim();
                console.log("🔒 Loaded Validation Apps Script URL from Firebase:", window.VALIDATION_SERVER_URL);
                return window.VALIDATION_SERVER_URL;
            }
        }
    } catch(e) {
        console.warn("Validation Config Fetch Warning:", e);
    }
    return window.VALIDATION_SERVER_URL || "";
};

async function validateIdentity() {
    // BLOCCO RIGIDO ESTERNO: Se manca initData, blocca l'accesso immediatamente
    if (!window.tgInitData || window.tgInitData.trim() === "") {
        console.warn("Security: Missing tgInitData, validation failed.");
        return false;
    }

    const valUrl = await window.fetchValidationUrlFromFirebase();
    if (!valUrl || !valUrl.startsWith("http")) {
        // Se l'URL di validazione non è impostato in Firebase, si richiede comunque un utente Telegram valido
        return !!(window.tgUser && window.tgUser.id);
    }

    try {
        const url = valUrl + "?initData=" + encodeURIComponent(window.tgInitData || "");

        const response = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            redirect: 'follow'
        });

        if (!response.ok) {
            if (window.tgUser && window.tgUser.id) return true;
            return false;
        }

        const result = await response.json();

        // Salva SEMPRE l'URL e il Token Dinamico inviati dallo script di autenticazione
        if (result && result.qsoAudioServerUrl) {
            localStorage.setItem('cwgame_qso_audio_url', result.qsoAudioServerUrl);
            window.qsoAudioServerUrl = result.qsoAudioServerUrl;
        }

        if (result && result.aiAuthToken) {
            localStorage.setItem('cwgame_ai_auth_token', result.aiAuthToken);
            window.aiAuthToken = result.aiAuthToken;
        }

        if (result && result.status === 'ok') {
            return true;
        }

        // Se l'hash check del server fallisce su Telegram Desktop ma window.tgUser è valido dentro Telegram:
        if (window.tgUser && window.tgUser.id) {
            console.warn("Validation: GAS hash check failed on desktop, but user is authenticated in Telegram WebApp.");
            return true;
        }

        return false;
    } catch (err) {
        console.error("Validation: Request failed", err);
        if (window.tgUser && window.tgUser.id) return true;
        return false;
    }
}

async function sendPushNotification(targetId, text) {
    if (!targetId) return;

    const serverUrl = window.VALIDATION_SERVER_URL || "";

    // Usiamo il testo fornito o un messaggio generico di fallback
    const notificationText = (text && text.trim() !== "") ? text : "Hai nuovi messaggi su Sfida Telegrafia! 📻";

    const url = `${serverUrl}?action=notify&targetId=${targetId}&text=${encodeURIComponent(notificationText)}`;
    try {
        fetch(url, { method: 'GET', mode: 'no-cors' }).catch(() => {});
        console.log("Push: Richiesta inviata per targetId =", targetId);
    } catch(e) { console.error("Push Error:", e); }
}

window.requestTelegramPushPermissions = function() {
    const btn = document.getElementById('pushNotifBtn');

    // Se sono già attive, le disattiviamo
    if (window.myPushNotifs) {
        window.myPushNotifs = false;
        if (window.db && window.myId) db.ref(`users/${window.myId}/pushNotifications`).set(false);
        localStorage.setItem(STORAGE_PUSH_NOTIFS_KEY, "false");
        showToast("🔕 Notifiche disattivate");
        updatePushBtnUI(btn);
        return;
    }

    // Se sono disattivate, chiediamo il permesso e attiviamo
    if (tg.requestWriteAccess) {
        tg.requestWriteAccess((allowed) => {
            if (allowed) {
                window.myPushNotifs = true;
                if (window.db && window.myId) {
                    db.ref(`users/${window.myId}/pushNotifications`).set(true);
                    db.ref(`users/${window.myId}/pushEnabled`).set(true);
                }
                localStorage.setItem(STORAGE_PUSH_NOTIFS_KEY, "true");
                showToast("✅ Notifiche di Sistema attivate!");
                updatePushBtnUI(btn);
            }
        });
    } else {
        showToast("⚠️ Funzionalità non supportata da questa versione di Telegram.");
    }
};

window.updatePushBtnUI = function(btn) {
    if (!btn) btn = document.getElementById('pushNotifBtn');
    if (!btn) return;

    if (window.myPushNotifs) {
        btn.textContent = "🔔 Notifiche: ATTIVE";
        btn.style.backgroundColor = "var(--btn-success-bg, #28a745)";
        btn.style.color = "#fff";
    } else {
        btn.textContent = "🔕 Notifiche: DISATTIVATE";
        btn.style.backgroundColor = "var(--btn-secondary-bg, #6c757d)";
        btn.style.color = "#fff";
    }
};

window.startApp = startApp;

async function initGame() {
    const firebaseConfig = {
      apiKey: "AIzaSyDfbWSo7qs5ZH0jx2bRny4SGhRoKb2uDqU",
      authDomain: "telegrafiabot2.firebaseapp.com",
      databaseURL: "https://telegrafiabot2-default-rtdb.europe-west1.firebasedatabase.app",
      projectId: "telegrafiabot2",
      storageBucket: "telegrafiabot2.firebasestorage.app",
      messagingSenderId: "574151516430",
      appId: "1:574151516430:web:287262b799f0a6ad1b375f"
    };
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

    // --- ESPORTAZIONE GLOBALE PER CONSOLE E DEBUG ---
    window.db = firebase.database();
    window.auth = firebase.auth();
    db = window.db;
    auth = window.auth;

    // --- CONTROLLO MANUTENZIONE (Firebase) ---
    db.ref('appConfig/maintenance').once('value', snap => {
        if (snap.val() === true) {
            console.warn("App: Modalità manutenzione attiva.");
            window.appIsReady = true;
            if (window.bootstrapTimer) clearTimeout(window.bootstrapTimer);

            const screens = document.querySelectorAll('.screen');
            screens.forEach(s => s.classList.remove('active-screen'));
            if (els.maintenanceScreen) els.maintenanceScreen.classList.add('active-screen');
            if (els.loadingScreen) els.loadingScreen.style.display = 'none';
        }
    });

    isGlobalChatMuted = localStorage.getItem(STORAGE_CHAT_MUTED_KEY) === 'true';
    if (els.startWpmInput) els.startWpmInput.value = localStorage.getItem(STORAGE_PREF_WPM) || 20;
    if (els.wordCountInput) els.wordCountInput.value = localStorage.getItem(STORAGE_PREF_WORDS) || 10;
    if (document.getElementById('wordLengthInput')) document.getElementById('wordLengthInput').value = localStorage.getItem(STORAGE_PREF_WORD_LEN) || 0;
    if (els.toneInput) els.toneInput.value = localStorage.getItem(STORAGE_PREF_TONE) || 600;

    // RIPRISTINO IMPOSTAZIONI AGGIUNTIVE
    if (els.charSpaceInput) els.charSpaceInput.value = localStorage.getItem(STORAGE_PREF_CHAR_SPACE) || "";
    if (els.wordSpaceSelect) els.wordSpaceSelect.value = localStorage.getItem(STORAGE_PREF_WORD_SPACE) || "1.0";
    if (els.fixedSpeedCheckbox) els.fixedSpeedCheckbox.checked = localStorage.getItem(STORAGE_PREF_FIXED) === 'true';
    if (els.easyModeCheckbox) els.easyModeCheckbox.checked = false; // Disattivata di default ad ogni avvio
    if (els.allowSpectatorsCheckbox) els.allowSpectatorsCheckbox.checked = localStorage.getItem(STORAGE_PREF_SPECTATE) === 'true';
    if (document.getElementById('voiceInputCheckbox')) document.getElementById('voiceInputCheckbox').checked = localStorage.getItem('cwgame_pref_voice_input') === 'true';
    if (document.getElementById('autoAdvanceCheckbox')) document.getElementById('autoAdvanceCheckbox').checked = localStorage.getItem('cwgame_pref_auto_advance') === 'true';
    if (document.getElementById('autoAdvanceDelaySelect')) document.getElementById('autoAdvanceDelaySelect').value = localStorage.getItem('cwgame_pref_auto_advance_delay') || "5";
    if (document.getElementById('charsAutoDelaySelect')) document.getElementById('charsAutoDelaySelect').value = localStorage.getItem('cwgame_pref_chars_auto_delay') || "0.3";
    if (document.getElementById('charsWpmStepSelect')) document.getElementById('charsWpmStepSelect').value = localStorage.getItem('cwgame_pref_chars_wpm_step') || "1";
    if (document.getElementById('groupCharSetInput')) document.getElementById('groupCharSetInput').value = localStorage.getItem('cwgame_pref_group_charset') || "letters";

    // SALVATAGGIO AUTOMATICO DELLE PREFERENZE PER OGNI SINGOLA MODALITÀ
    const savePref = () => {
        if (typeof window.saveGamePreferences === 'function') {
            window.saveGamePreferences();
        }
    };
    els.startWpmInput?.addEventListener('change', savePref);
    els.wordCountInput?.addEventListener('change', savePref);
    document.getElementById('wordLengthInput')?.addEventListener('change', savePref);
    els.toneInput?.addEventListener('change', savePref);
    els.charSpaceInput?.addEventListener('change', savePref);
    els.wordSpaceSelect?.addEventListener('change', savePref);
    els.fixedSpeedCheckbox?.addEventListener('change', savePref);
    els.allowSpectatorsCheckbox?.addEventListener('change', savePref);
    document.getElementById('voiceRateSelect')?.addEventListener('change', savePref);
    document.getElementById('voiceInputCheckbox')?.addEventListener('change', (e) => localStorage.setItem('cwgame_pref_voice_input', e.target.checked));
    document.getElementById('autoAdvanceCheckbox')?.addEventListener('change', (e) => localStorage.setItem('cwgame_pref_auto_advance', e.target.checked));
    document.getElementById('autoAdvanceDelaySelect')?.addEventListener('change', (e) => localStorage.setItem('cwgame_pref_auto_advance_delay', e.target.value));
    document.getElementById('charsAutoDelaySelect')?.addEventListener('change', (e) => localStorage.setItem('cwgame_pref_chars_auto_delay', e.target.value));
    document.getElementById('charsWpmStepSelect')?.addEventListener('change', (e) => localStorage.setItem('cwgame_pref_chars_wpm_step', e.target.value));
    document.getElementById('groupCharSetInput')?.addEventListener('change', (e) => {
        localStorage.setItem('cwgame_pref_group_charset', e.target.value);
        savePref();
    });
    document.getElementById('charsGroupLengthInput')?.addEventListener('change', () => window.checkGameTypeUI?.());

    isChatCwEnabled = localStorage.getItem(STORAGE_CHAT_CW_ENABLED) === 'true';
    chatCwWpm = parseInt(localStorage.getItem(STORAGE_CHAT_CW_WPM)) || 20;
    chatCwTone = parseInt(localStorage.getItem(STORAGE_CHAT_CW_TONE)) || 600;

    // RIPRISTINO VALORI INPUT CHAT CW
    if (els.chatCwWpmInput) els.chatCwWpmInput.value = chatCwWpm;
    if (els.chatCwToneInput) els.chatCwToneInput.value = chatCwTone;

    // SALVATAGGIO AUTOMATICO IMPOSTAZIONI CHAT CW
    els.chatCwWpmInput?.addEventListener('change', (e) => {
        chatCwWpm = parseInt(e.target.value) || 20;
        localStorage.setItem(STORAGE_CHAT_CW_WPM, chatCwWpm);
    });
    els.chatCwToneInput?.addEventListener('change', (e) => {
        chatCwTone = parseInt(e.target.value) || 600;
        localStorage.setItem(STORAGE_CHAT_CW_TONE, chatCwTone);
    });

    if (els.toggleChatCwBtn) {
        const updateBtn = () => {
            // Sincronizzazione variabile globale con stato reale
            isChatCwEnabled = localStorage.getItem(STORAGE_CHAT_CW_ENABLED) === 'true';
            els.toggleChatCwBtn.textContent = isChatCwEnabled ? "📻 CW: ON" : "📻 CW: OFF";
            els.toggleChatCwBtn.className = isChatCwEnabled ? "btn btn-success" : "btn btn-secondary";
            if (els.chatCwSettingsPanel) els.chatCwSettingsPanel.style.display = isChatCwEnabled ? 'block' : 'none';
        };
        updateBtn();
        els.toggleChatCwBtn.onclick = () => {
            const newState = !(localStorage.getItem(STORAGE_CHAT_CW_ENABLED) === 'true');
            localStorage.setItem(STORAGE_CHAT_CW_ENABLED, newState);
            isChatCwEnabled = newState; // Forza aggiornamento variabile globale
            updateBtn();
            if (typeof listenToChat === 'function') listenToChat();
        };
    }

window.initMandatoryAliasHandlers = function() {
    const btnSave = document.getElementById('btnSaveMandatoryAlias');
    const btnExit = document.getElementById('btnExitMandatoryAlias');
    const input = document.getElementById('mandatoryAliasInput');

    if (btnSave) {
        btnSave.onclick = async () => {
            const rawAlias = (input ? input.value : "").trim();
            const isValid = (typeof window.isNameValid === 'function') ? window.isNameValid(rawAlias) : (rawAlias.length >= 2);

            if (!isValid || rawAlias.length < 2) {
                alert("⚠️ Inserisci un Alias valido (almeno 2 caratteri, max 1 icona).");
                return;
            }

            try {
                if (typeof showToast === 'function') showToast("Salvataggio Alias...");
                window.myName = rawAlias;

                if (window.myId && window.db) {
                    await window.ensureUidMapping();
                    await db.ref(`users/${window.myId}`).set({
                        alias: rawAlias,
                        assignedDefaultName: rawAlias,
                        hasSetCustomAlias: true,
                        privacyUsername: window.myPrivacy !== undefined ? window.myPrivacy : true,
                        privacyOnline: window.myPrivacyOnline !== undefined ? window.myPrivacyOnline : false,
                        privacyLeaderboard: window.myPrivacyLeaderboard !== undefined ? window.myPrivacyLeaderboard : false,
                        pushNotifications: window.myPushNotifs !== undefined ? window.myPushNotifs : true,
                        welcomed: true,
                        createdAt: firebase.database.ServerValue.TIMESTAMP
                    }).catch(err => console.warn("Set alias warning:", err));
                }

                window.isMandatoryAliasPending = false;
                const modal = document.getElementById('mandatoryAliasModal');
                if (modal) modal.style.display = 'none';

                // SCRITTURA PRESENZA ONLINE SOLO ORA CHE L'ALIAS E' STATO CONFERMATO!
                if (window.myId && window.db) {
                    const pRef = db.ref(`presence/${window.myId}`);
                    pRef.onDisconnect().remove();
                    pRef.set({
                        name: rawAlias,
                        username: window.myPrivacy ? "" : tgUsername,
                        status: 'online',
                        uid: firebase.auth().currentUser ? firebase.auth().currentUser.uid : "",
                        level: (window.userProgression && window.userProgression.level) ? window.userProgression.level : 1,
                        pushNotifications: window.myPushNotifs ?? true,
                        ts: firebase.database.ServerValue.TIMESTAMP,
                        lastActive: firebase.database.ServerValue.TIMESTAMP
                    });
                }

                if (typeof window.checkDailyMissionsStatus === 'function') {
                    window.checkDailyMissionsStatus();
                }

                if (els && els.playerName) els.playerName.textContent = rawAlias;

                if (typeof showToast === 'function') showToast(`✅ Benvenuto ${rawAlias}! Profilo configurato.`);
                if (els && els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
                if (typeof window.showScreen === 'function') window.showScreen('setupScreen');

                if (window.isNewUserWaitingWelcome && els.welcomeNewUserModal) {
                    els.welcomeNewUserModal.style.display = 'flex';
                } else if (typeof window.checkTodayStartupModals === 'function') {
                    setTimeout(window.checkTodayStartupModals, 400);
                }

            } catch(e) {
                console.error("Save Alias Error:", e);
                alert("Errore salvataggio: " + e.message);
            }
        };
    }

    if (btnExit) {
        btnExit.onclick = () => {
            if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.close === 'function') {
                window.Telegram.WebApp.close();
            } else if (window.tg && typeof window.tg.close === 'function') {
                window.tg.close();
            } else {
                location.reload();
            }
        };
    }
};

        // --- CARICAMENTO PROFILO UTENTE (OTTIMIZZATO RIGIDAMENTE BANDWIDTH: <1KB invece di 906KB) ---
        const userRef = db.ref(`users/${window.myId}`);
        const [aliasSnap, privSnap, privLbSnap, actCallSnap, welcomeSnap] = await Promise.all([
            db.ref(`users/${window.myId}/alias`).once('value').catch(() => null),
            db.ref(`users/${window.myId}/privacy`).once('value').catch(() => null),
            db.ref(`users/${window.myId}/privacyLeaderboard`).once('value').catch(() => null),
            db.ref(`users/${window.myId}/activity_call`).once('value').catch(() => null),
            db.ref(`users/${window.myId}/welcomed`).once('value').catch(() => null)
        ]);

        const data = {
            alias: aliasSnap && aliasSnap.exists() ? aliasSnap.val() : null,
            privacy: privSnap && privSnap.exists() ? privSnap.val() : null,
            privacyLeaderboard: privLbSnap && privLbSnap.exists() ? privLbSnap.val() : null,
            activity_call: actCallSnap && actCallSnap.exists() ? actCallSnap.val() : null,
            welcomed: welcomeSnap && welcomeSnap.exists() ? welcomeSnap.val() === true : false
        };
        const existsOnDb = aliasSnap && aliasSnap.exists();

        // --- PROTEZIONE ANTI-SPAM (USERNAME GATE) ---
        if (!tgUsername && !existsOnDb) {
            if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
            if (els.noUsernameScreen) els.noUsernameScreen.classList.add('active-screen');
            return; // Interrompiamo l'avvio
        }

        // --- GESTIONE ALIAS E PRIVACY DI DEFAULT ---
        let needsUpdate = false;
        const updates = {};

        // VALIDAZIONE RIGOROSA NOMINATIVO (Max 1 icona, min 2 testo)
        let rawName = data.alias || tgUser.first_name || "Operatore";
        const isValid = window.isNameValid(rawName);

        if (!isValid) {
            // Se l'utente ha già un nome assegnato dal sistema in passato, lo riusiamo
            if (data.assignedDefaultName) {
                window.myName = data.assignedDefaultName;
                if (data.alias !== window.myName) {
                    updates.alias = window.myName;
                    needsUpdate = true;
                }
            } else {
                // Generiamo un nuovo nome GiocatoreX
                try {
                    const result = await db.ref('appConfig/userCounter').transaction(curr => (curr || 0) + 1);
                    const newCount = result.snapshot.val();
                    window.myName = "Giocatore" + newCount;
                    updates.assignedDefaultName = window.myName;
                    updates.alias = window.myName;
                    needsUpdate = true;

                    setTimeout(() => {
                        tg.showAlert("⚠️ Il tuo nome non è valido (richiesto testo e max 1 icona). Ti è stato assegnato il nome: " + window.myName + ". Puoi cambiarlo nel Profilo.");
                    }, 3000);
                } catch(e) {
                    console.error("Counter Error:", e);
                    window.myName = "Giocatore";
                }
            }
        } else {
            window.myName = rawName;
            if (!data.alias) {
                updates.alias = window.myName;
                needsUpdate = true;
            }
        }

        if (data.privacyUsername === undefined) {
            window.myPrivacy = true;
            updates.privacyUsername = true;
            needsUpdate = true;
        } else {
            window.myPrivacy = data.privacyUsername;
        }

        if (data.privacyOnline === undefined) {
            window.myPrivacyOnline = false; // Default: visibile online
            updates.privacyOnline = false;
            needsUpdate = true;
        } else {
            window.myPrivacyOnline = data.privacyOnline;
        }

        if (data.privacyLeaderboard === undefined) {
            window.myPrivacyLeaderboard = false; // Default: visibile in classifica
            updates.privacyLeaderboard = false;
            needsUpdate = true;
        } else {
            window.myPrivacyLeaderboard = data.privacyLeaderboard;
        }

        if (data.pushNotifications === undefined) {
            window.myPushNotifs = true;
            updates.pushNotifications = true;
            needsUpdate = true;
        } else {
            window.myPushNotifs = data.pushNotifications;
        }

        if (els.playerName) els.playerName.textContent = window.myName;

        // --- GESTIONE ALIAS OBBLIGATORIO PRIMO INGRESSO ---
        const hasSetCustomAlias = !!(data && (data.hasSetCustomAlias === true || (data.alias && !data.alias.startsWith("Giocatore"))));

        if (!hasSetCustomAlias) {
            window.isMandatoryAliasPending = true;
            window.isNewUserWaitingWelcome = true;
            if (els.loadingScreen) els.loadingScreen.classList.remove('active-screen');
            setTimeout(() => {
                if (typeof window.showProfileScreen === 'function') window.showProfileScreen();
                const modal = document.getElementById('mandatoryAliasModal');
                const input = document.getElementById('mandatoryAliasInput');
                if (modal) {
                    if (input) input.value = window.myName || (tgUser ? tgUser.first_name : "") || "";
                    modal.style.display = 'flex';
                }
            }, 300);
        } else {
            // Utente già registrato in passato
            if (needsUpdate && !window.isUserBanned) {
                await window.ensureUidMapping();
                await userRef.update(updates).catch(err => console.warn("Update settings note:", err));
                console.log("Privacy: Applied default settings (Privacy ON, Alias set).");
            }
            const hasLocalWelcome = localStorage.getItem(`cwgame_welcomed_${window.myId}`) === "true";

            if ((!existsOnDb || (!data.welcomed && !hasLocalWelcome)) && !window.isUserBanned) {
                localStorage.setItem(`cwgame_welcomed_${window.myId}`, "true");
                await window.ensureUidMapping();
                await userRef.update({ welcomed: true, createdAt: firebase.database.ServerValue.TIMESTAMP }).catch(err => console.warn("Welcome update note:", err));
                window.isNewUserWaitingWelcome = true;
                if (els.welcomeNewUserModal) els.welcomeNewUserModal.style.display = 'flex';
            }
        }

        if (typeof window.initMandatoryAliasHandlers === 'function') {
            window.initMandatoryAliasHandlers();
        }

        // --- SISTEMA LAZY CLEANUP GIORNALIERO ---
        try {
            const cleanupRef = db.ref('appConfig/lastCleanupTs');
            cleanupRef.once('value', snap => {
                const lastCleanup = snap.val() || 0;
                const now = Date.now();
                const ONE_DAY_MS = 24 * 60 * 60 * 1000;

                if (now - lastCleanup > ONE_DAY_MS) {
                    console.log("CW Game: Running daily database garbage collector...");
                    cleanupRef.set(now); // Lock immediato per evitare esecuzioni simultanee

                    // 1. Svuotiamo le chat principali
                    db.ref('globalChat').remove();
                    db.ref('courseChat').remove();

                    // 2. Pulizia lobby pubblica e stanze scadute
                    db.ref('public_lobby_rooms').limitToLast(30).once('value', lobbySnap => {
                        if (!lobbySnap.exists()) return;
                        lobbySnap.forEach(lSnap => {
                            const lData = lSnap.val();
                            if (lData && lData.expiresAt && now > lData.expiresAt) {
                                lSnap.ref.remove();
                                db.ref(`rooms/${lSnap.key}`).remove();
                            }
                        });
                    });
                }
            });
        } catch(e) { console.warn("Cleanup error:", e); }

        // --- PULIZIA SESSIONI PRECEDENTI (OTTIMIZZATO BANDWIDTH SU public_lobby_rooms) ---
        db.ref('public_lobby_rooms').orderByChild('hostId').equalTo(window.myId).once('value', s => {
            const now = Date.now() + serverTimeOffset;
            s.forEach(roomSnap => {
                const room = roomSnap.val();
                if (room && room.status === 'waiting' && (!room.createdAt || (now - room.createdAt) > 60000)) {
                    db.ref(`rooms/${roomSnap.key}`).remove().catch(() => {});
                    roomSnap.ref.remove().catch(() => {});
                }
            });
        }).catch(() => {});

        // --- SBLOCCO UI CRITICO ---
        if (els.loadingText) els.loadingText.style.display = 'none';
        if (els.createRoomBtn) {
            els.createRoomBtn.disabled = false;
            console.log("CW Game: UI Unlocked.");
        }

        if (typeof window.initMandatoryAliasHandlers === 'function') {
            window.initMandatoryAliasHandlers();
        }

        // --- MONITORAGGIO INATTIVITÀ E FIX TASTIERA iOS (iPhone 11 / Safari) ---
        window.initIosKeyboardFocusFix = function() {
            const gameArea = document.getElementById('gameArea');
            const input = document.getElementById('permanentGameInput');
            const inputArea = document.getElementById('gameInputArea');

            const focusInputDirectly = () => {
                if (typeof window.unlockIosAudioSpeaker === 'function') {
                    window.unlockIosAudioSpeaker();
                }
                if (!input) return;
                if (typeof gameRunning !== 'undefined' && gameRunning) {
                    input.disabled = false;
                    if (document.activeElement !== input) {
                        input.focus();
                    }
                }
            };

            [gameArea, inputArea, input].forEach(el => {
                if (el) {
                    ['click', 'touchstart'].forEach(evt => {
                        el.addEventListener(evt, focusInputDirectly, { passive: true });
                    });
                }
            });
        };
        window.initIosKeyboardFocusFix();

        const updateActivity = () => { lastActivityTs = Date.now(); };
        ['mousedown', 'keydown', 'touchstart', 'input'].forEach(evt => window.addEventListener(evt, updateActivity));

        setInterval(() => {
            const now = Date.now();
            if (now - lastActivityTs > INACTIVITY_TIMEOUT_MS) {
                console.log("Inattività rilevata (15 min). Chiusura sessione.");
                if (roomCode) {
                    window.showToast?.(currentLang === 'it' ? "Sessione chiusa per inattività." : "Session closed due to inactivity.");
                    window.exitRoomCleanly?.(false, true);
                }
                // Rimuoviamo anche la presenza per sicurezza
                db.ref(`presence/${myId}`).remove();
                // Fermiamo l'aggiornamento automatico fino alla prossima interazione
            } else if (db && myId && !window.isMandatoryAliasPending && !window.isUserBanned) {
                // Aggiorna il timestamp sul server ogni minuto solo se il nodo presenza esiste ancora
                db.ref(`presence/${myId}`).once('value', s => {
                    if (s.exists()) {
                        db.ref(`presence/${myId}/lastActive`).set(firebase.database.ServerValue.TIMESTAMP);
                    }
                });
            }
        }, 60000); // Controllo ogni minuto

        if (startParam) {
            if (startParam.startsWith('team_')) window.processTeamInvite?.(startParam.replace('team_', ''));
            else if (startParam.startsWith('room_')) window.joinSpecificRoom?.(startParam.replace('room_', ''));
        } else {
            localStorage.removeItem(STORAGE_ROOM_KEY);
            window.isRejoining = false;
            if (els && els.rejoinContainer) els.rejoinContainer.style.display = 'none';
            showScreen('setupScreen');
        }

        const savedLang = localStorage.getItem('gameLang');
        if (savedLang) window.setLanguage(savedLang); else updateMuteBtnUI();
        
        window.loadDictionaries().then(() => {
            let today = window.getLocalDateString();

            if (startParam) return;

            // Verifichiamo in modo ultra-leggero solo i nodi specifici della sfida giornaliera (50 Byte)
            Promise.all([
                db.ref(`users/${myId}/daily_attempt`).once('value').catch(() => null),
                db.ref(`users/${myId}/history`).orderByChild('mode').equalTo('daily_challenge').limitToLast(5).once('value').catch(() => null)
            ]).then(([attemptSnap, historySnap]) => {
                const lastAttemptDate = (attemptSnap && attemptSnap.exists()) ? attemptSnap.val() : "";
                let alreadyPlayedToday = (lastAttemptDate === today);

                if (!alreadyPlayedToday && historySnap && historySnap.exists()) {
                    historySnap.forEach(mSnap => {
                        const m = mSnap.val();
                        if (m && m.date) {
                            const mDate = window.getLocalDateString(m.date);
                            if (mDate === today) alreadyPlayedToday = true;
                        }
                    });
                }

                if (alreadyPlayedToday) {
                    localStorage.setItem(STORAGE_DAILY_STATUS_KEY, today);
                } else {
                    localStorage.removeItem(STORAGE_DAILY_STATUS_KEY);
                    localStorage.removeItem("cwgame_daily_status");
                }
            });
        });

        const savedCustom = localStorage.getItem(STORAGE_CUSTOM_DICT_KEY);
        if (savedCustom) { try { window.customDictionary = JSON.parse(savedCustom); window.updateCustomDictStatus?.(); } catch(e) { console.error("Local Storage Error:", e); } }

        window.listenToRooms?.();
        window.listenToOnlineUsers?.();
        window.listenToInvites?.();

        // --- GESTORE GESTIONE QSO REALI GIORNALIERI IN RADIO ---
        window.initDailyRealQsosManager = function() {
            const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
            const savedDate = localStorage.getItem('cwgame_real_qsos_date');

            if (savedDate !== todayStr) {
                localStorage.setItem('cwgame_real_qsos_date', todayStr);
                localStorage.setItem(`cwgame_real_qsos_${todayStr}`, "0");
            }

            const currentVal = parseInt(localStorage.getItem(`cwgame_real_qsos_${todayStr}`)) || 0;
            window.updateDailyRealQsosDisplay(currentVal);

            if (db && window.myId) {
                db.ref(`users/${window.myId}/daily_real_qsos/${todayStr}`).once('value', snap => {
                    if (snap.exists() && typeof snap.val() === 'number') {
                        const fbVal = snap.val();
                        localStorage.setItem(`cwgame_real_qsos_${todayStr}`, fbVal);
                        window.updateDailyRealQsosDisplay(fbVal);
                    }
                }).catch(() => {});

                // Pulizia automatica self-healing di eventuali nodi fantasma privi di punteggio nella classifica di oggi
                db.ref(`leaderboard/daily_challenge/${todayStr}/${window.myId}`).once('value', snap => {
                    if (snap.exists() && snap.val()) {
                        const val = snap.val();
                        if (!val.score && !val.name) {
                            db.ref(`leaderboard/daily_challenge/${todayStr}/${window.myId}`).remove().catch(() => {});
                        }
                    }
                }).catch(() => {});
            }
        };

        window.updateDailyRealQsosDisplay = function(count) {
            document.querySelectorAll('.dailyRealQsosVal').forEach(el => {
                el.textContent = count;
            });
        };

        window.changeDailyRealQsos = function(delta) {
            const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
            let currentVal = parseInt(localStorage.getItem(`cwgame_real_qsos_${todayStr}`)) || 0;
            let newVal = Math.max(0, currentVal + delta);

            localStorage.setItem('cwgame_real_qsos_date', todayStr);
            localStorage.setItem(`cwgame_real_qsos_${todayStr}`, newVal);
            window.updateDailyRealQsosDisplay(newVal);

            if (db && window.myId) {
                db.ref(`users/${window.myId}/daily_real_qsos/${todayStr}`).set(newVal).catch(() => {});

                // Aggiorna nelle classifiche di oggi SOLO SE L'UTENTE HA GIA' UN RECORD VALIDO ESISTENTE!
                const updateIfExists = (path) => {
                    db.ref(path).once('value', snap => {
                        if (snap.exists() && snap.val() && (snap.val().score > 0 || snap.val().totalScore > 0)) {
                            db.ref(path).update({ realQsos: newVal }).catch(() => {});
                        }
                    }).catch(() => {});
                };

                updateIfExists(`leaderboard/daily_challenge/${todayStr}/${window.myId}`);
                updateIfExists(`leaderboard/tri_daily/${todayStr}/${window.myId}`);
            }
        };

        window.initDailyRealQsosManager();

        // --- BANNERS HOME RIDUZIONE AUTOMATICA DOPO 5 SECONDI ---
        window.reduceHomeIntroBanners = function() {
            const exp = document.getElementById('homeBannersExpanded');
            const comp = document.getElementById('homeBannersCompact');
            if (!exp) return;

            exp.style.opacity = '0';
            exp.style.maxHeight = '0px';

            setTimeout(() => {
                exp.style.display = 'none';
                if (comp) comp.style.display = 'block';
            }, 400);
        };

        window.expandHomeIntroBanners = function() {
            const exp = document.getElementById('homeBannersExpanded');
            const comp = document.getElementById('homeBannersCompact');
            if (!exp) return;

            if (comp) comp.style.display = 'none';
            exp.style.display = 'block';
            void exp.offsetWidth;
            exp.style.opacity = '1';
            exp.style.maxHeight = '250px';
        };

        window.initHomeIntroBannersAutoTimer = function() {
            if (window.homeBannersTimer) clearTimeout(window.homeBannersTimer);
            window.homeBannersTimer = setTimeout(() => {
                window.reduceHomeIntroBanners();
            }, 5000);
        };

        window.initHomeIntroBannersAutoTimer();
        if (typeof window.initCustomContestRealtimeListener === 'function') {
            window.initCustomContestRealtimeListener();
        }

        // --- ATTIVAZIONE SISTEMA SFIDE (Fix Avvio Simultaneo) ---
        if (typeof window.listenToInviteAccepted === 'function') {
            window.listenToInviteAccepted();
        }

        if (typeof window.ensureUidMapping === 'function') {
            await window.ensureUidMapping();
        }

        window.initGlobalNotificationListener?.(); // AVVIO LISTENER BACKGROUND
        window.loadRegolamento();
        window.initProgression?.();
        window.initCourseManager?.();
        window.initQuizManager?.();
        window.setupBugSystem?.();
        window.initAdminAnnouncementListener();
        window.checkBugFeedback();
        if (typeof window.checkCwgBetaVisibility === 'function') window.checkCwgBetaVisibility();
        if (typeof window.checkWeeklyCallsignVisibility === 'function') window.checkWeeklyCallsignVisibility();
        if (typeof window.listenToCwgDirectInvites === 'function') window.listenToCwgDirectInvites();

        // --- GESTIONE VERSIONI E BANNER AGGIORNAMENTO ---
        const updateVers = () => {
            if (els.appVersionDisplay) els.appVersionDisplay.textContent = "v" + APP_VERSION;
            const footer = document.getElementById('appVersionFooter');
            if (footer) {
                const terminalVer = APP_VERSION.includes('.') ? APP_VERSION.split('.').pop() : APP_VERSION;
                footer.textContent = terminalVer;
            }
        };
        updateVers();
        setTimeout(updateVers, 1500);

        // --- CONTATORE GIORNALIERO PARTITE GIOCATE ---
        window.initTotalMatchesCounterListener = function() {
            if (!db || window.isMatchesCounterListenerActive) return;
            window.isMatchesCounterListenerActive = true;

            const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

            const updateBadge = (num) => {
                const badge = document.getElementById('totalMatchesBadge');
                if (badge) {
                    badge.textContent = `Partite: ${(Number(num) || 0).toLocaleString('it-IT')}`;
                }
            };

            db.ref(`activity/daily/${todayStr}`).on('value', snap => {
                if (snap.exists() && snap.val()) {
                    let totalMatchesSum = 0;
                    Object.values(snap.val()).forEach(uData => {
                        if (uData && typeof uData === 'object') {
                            totalMatchesSum += (Number(uData.games) || Number(uData.count) || 1);
                        } else if (typeof uData === 'number') {
                            totalMatchesSum += uData;
                        }
                    });
                    updateBadge(totalMatchesSum);
                    window.checkCommunityMatchesMilestone(totalMatchesSum, todayStr);
                } else {
                    updateBadge(0);
                }
            });
        };
        window.initTotalMatchesCounterListener();

        // --- NORMALIZZAZIONE E VERIFICA REALE PARTITE OGGI (CORRETTA DATA LOCALE) ---
        window.getMatchDateString = function(hVal) {
            if (!hVal) return '';
            const ts = Number(hVal.ts || (typeof hVal.date === 'number' ? hVal.date : 0));
            if (ts > 0 && typeof window.getLocalDateString === 'function') {
                return window.getLocalDateString(ts);
            }
            if (hVal.date && typeof hVal.date === 'string') {
                const parsed = Date.parse(hVal.date);
                if (!isNaN(parsed) && parsed > 0 && typeof window.getLocalDateString === 'function') {
                    return window.getLocalDateString(parsed);
                }
                return hVal.date.split('T')[0];
            }
            return '';
        };

        window.normalizeTodayMatchesCount = function() {
            if (!db || !window.myId) return;
            const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

            db.ref(`users/${window.myId}/history`).limitToLast(20).once('value', hSnap => {
                if (hSnap.exists()) {
                    let realTodayCount = 0;
                    hSnap.forEach(hChild => {
                        const hVal = hChild.val();
                        if (hVal && window.getMatchDateString(hVal) === todayStr) {
                            realTodayCount++;
                        }
                    });
                    if (realTodayCount > 0) {
                        db.ref(`activity/daily/${todayStr}/${window.myId}/games`).set(realTodayCount).catch(() => {});
                    }
                }
            }).catch(() => {});
        };
        setTimeout(window.normalizeTodayMatchesCount, 2000);

        db.ref('appConfig/latestVersion').on('value', snap => {
            const latestStr = snap.val() ? String(snap.val()).trim() : "";
            const currentStr = String(APP_VERSION).trim();
            if (document.getElementById('adminLatestVersionInput')) {
                document.getElementById('adminLatestVersionInput').value = latestStr;
            }
            if (latestStr && latestStr !== currentStr) {
                console.warn(`App: Nuova versione disponibile su Firebase (${latestStr} vs locale ${currentStr})`);

                const banner = document.getElementById('updateBanner');
                if (banner) {
                    banner.style.display = 'block';
                    banner.innerHTML = '';

                    const textSpan = document.createElement('span');
                    const safeVer = (typeof window.escapeHtml === 'function') ? window.escapeHtml(latestStr) : latestStr.replace(/</g, "&lt;").replace(/>/g, "&gt;");
                    textSpan.textContent = `🚀 Nuova Versione ${safeVer} Disponibile! `;

                    const btn = document.createElement('button');
                    btn.id = 'updateBannerBtn';
                    btn.style.cssText = 'width:auto; display:inline-block; margin-left:10px; padding:5px 15px; background:white; color:#ff9800; border-radius:20px; font-size:0.9em; border:none; cursor:pointer; font-weight:bold;';
                    btn.textContent = 'Aggiorna ora 🚀';
                    btn.onclick = () => window.forceAppUpdate();

                    const closeBtn = document.createElement('button');
                    closeBtn.style.cssText = 'width:auto; display:inline-block; margin-left:10px; padding:3px 8px; background:rgba(0,0,0,0.2); color:white; border-radius:12px; font-size:0.8em; border:none; cursor:pointer;';
                    closeBtn.textContent = '✖️ Nascondi';
                    closeBtn.title = 'Chiudi avviso';
                    closeBtn.onclick = () => { banner.style.display = 'none'; };

                    banner.appendChild(textSpan);
                    banner.appendChild(btn);
                    banner.appendChild(closeBtn);
                }

                if (typeof showToast === 'function') {
                    showToast(`🚀 Nuova versione ${latestStr} disponibile! Clicca su Aggiorna in cima.`);
                }
            } else {
                const banner = document.getElementById('updateBanner');
                if (banner) banner.style.display = 'none';
            }
        });

window.saveAdminLatestVersion = function() {
    if (!db) return alert("⚠️ Connessione al Database non disponibile.");

    const input = document.getElementById('adminLatestVersionInput');
    const newVer = input ? input.value.trim() : "";

    if (!newVer) return alert("⚠️ Inserisci un numero di versione valido (es. 20261112.500).");

    console.log("Admin: Publishing new version to Firebase:", newVer);

    db.ref('appConfig/latestVersion').set(String(newVer)).then(() => {
        if (typeof showToast === 'function') showToast("🚀 Nuova versione " + newVer + " pubblicata!");
        alert(`🚀 Nuova versione ${newVer} pubblicata su Firebase con successo!\n\nTutti gli utenti con versione precedente vedranno il banner di aggiornamento.`);
        if (input) input.value = newVer;
    }).catch(e => {
        console.error("Admin Version Save Error:", e);
        alert("⚠️ Errore salvataggio versione su Firebase: " + (e.message || "Permesso negato"));
    });
};

window.recalculateTodayActivityFromHistory = async function() {
    if (!db || !window.myId) return;
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

    try {
        const hSnap = await db.ref(`users/${window.myId}/history`).limitToLast(20).once('value');
        let realCount = 0;
        if (hSnap.exists()) {
            hSnap.forEach(hChild => {
                const hVal = hChild.val();
                if (hVal && window.getMatchDateString && window.getMatchDateString(hVal) === todayStr) {
                    realCount++;
                }
            });
        }
        if (realCount > 0) {
            await db.ref(`activity/daily/${todayStr}/${window.myId}/games`).set(realCount).catch(() => {});
        }
    } catch(e) {}
};
setTimeout(window.recalculateTodayActivityFromHistory, 2000);

    window.populateGameModesUI?.();
    window.checkGameTypeUI?.();
    if (typeof window.checkTodayStartupModals === 'function') {
        setTimeout(window.checkTodayStartupModals, 1500);
    }
    if (typeof window.checkAndTriggerTriDailySlotNotifications === 'function') {
        setTimeout(window.checkAndTriggerTriDailySlotNotifications, 3000);
    }

    // Attiviamo subito il gestore trasmissione per avere i tasti pronti ovunque
    if (typeof window.initTransmissionManager === 'function') {
        window.initTransmissionManager();
    }

    setTimeout(() => { window.checkGameTypeUI?.(); }, 1200);
}

/**
 * LISTENER ANNUNCI AMMINISTRATORE (Global Popup)
 */
window.initAdminAnnouncementListener = function() {
    if (!db) return;

    db.ref('admin_announcement').once('value', snap => {
        const data = snap.val();
        if (!data || !data.active || !data.text) {
            if (els.adminAnnouncementModal) els.adminAnnouncementModal.style.display = 'none';
            return;
        }

        // SE L'ANNUNCIO E' DESTINATO AD UN SINGOLO UTENTE E NON MATCHIA IL MIO ID, IGNORALO!
        if (data.targetUserId && window.myId && data.targetUserId !== window.myId) {
            if (els.adminAnnouncementModal) els.adminAnnouncementModal.style.display = 'none';
            return;
        }

        const annId = data.id || "default";
        const lastSeen = localStorage.getItem(STORAGE_LAST_ANNOUNCEMENT_ID);

        // Se l'ID è diverso da quello salvato, mostriamo il popup
        if (annId !== lastSeen) {
            if (els.adminAnnouncementModal && els.adminAnnouncementText) {
                const isTargeted = !!data.targetUserId;
                const headerTitle = isTargeted
                    ? `💬 Comunicazione Personale: ${data.title || "Messaggio"}`
                    : (data.title || "Comunicazione");

                if (els.adminAnnouncementTitle) els.adminAnnouncementTitle.textContent = headerTitle;

                // Protezione XSS: Usiamo textContent e aggiungiamo <br> manualmente
                els.adminAnnouncementText.textContent = '';
                if (data.text) {
                    data.text.split('\n').forEach((line, index, array) => {
                        els.adminAnnouncementText.appendChild(document.createTextNode(line));
                        if (index < array.length - 1) {
                            els.adminAnnouncementText.appendChild(document.createElement('br'));
                        }
                    });
                }

                els.adminAnnouncementModal.style.display = 'flex';

                // Bottone di conferma
                if (els.btnConfirmAnnouncement) {
                    els.btnConfirmAnnouncement.onclick = () => {
                        localStorage.setItem(STORAGE_LAST_ANNOUNCEMENT_ID, annId);
                        els.adminAnnouncementModal.style.display = 'none';
                    };
                }
            }
        }
    });
};

window.closeWelcomeAndCheckDaily = function() {
    if (els.welcomeNewUserModal) els.welcomeNewUserModal.style.display = 'none';
    window.isNewUserWaitingWelcome = false;

    if (typeof window.checkTodayStartupModals === 'function') {
        setTimeout(() => {
            window.checkTodayStartupModals(true);
        }, 300);
    }
};

// --- SISTEMA BUG E ADMIN ---
window.setupBugSystem = function() {
    const badge = document.getElementById('bugsBadge');
    if (!db) return;

    const isTutorRole = (window.courseData && window.courseData.role === 'tutor') || (localStorage.getItem('cwgame_role') === 'tutor');
    if (window.courseData && window.courseData.role === 'tutor') {
        localStorage.setItem('cwgame_role', 'tutor');
    }

    // Rilevamento Admin basato su Permessi Firebase
    db.ref('bugReports').limitToLast(1).once('value').then(snap => {
        window.isAdmin = true;
        if (els.adminBugPanel) els.adminBugPanel.style.display = 'block';
        if (els.btnReadAllBugs) els.btnReadAllBugs.style.display = 'block';
        window.updateAdminBadge();
        window.loadAdminCwgTesterList?.();
        window.loadAdminCwgScheduleSettings?.();
        window.loadAdminCallsignChallengeSettings?.();

        // Listener per Richieste Tutor
        db.ref('tutorRequests').off('value');
        db.ref('tutorRequests').on('value', () => {
            window.updateAdminBadge();
        });
    }).catch((error) => {
        if (error.code === 'PERMISSION_DENIED') {
            window.isAdmin = false;
            // Se l'utente è un Tutor, mostriamo il pannello per accedere alle richieste Tutor
            if (isTutorRole) {
                if (els.adminBugPanel) els.adminBugPanel.style.display = 'block';
                if (els.btnReadAllBugs) els.btnReadAllBugs.style.display = 'none'; // Nasconde i Bug riservati al Dev
                window.updateAdminBadge();

                db.ref('tutorRequests').off('value');
                db.ref('tutorRequests').on('value', () => {
                    window.updateAdminBadge();
                });
            } else {
                if (els.adminBugPanel) els.adminBugPanel.style.display = 'none';
                if (badge) badge.style.display = 'none';
            }
        }
    });

    // 3. Invio Bug (Per tutti)
    if (document.getElementById('btnSendBugReport')) {
        document.getElementById('btnSendBugReport').onclick = () => {
            const textarea = document.getElementById('bugReportText');
            if (!textarea) return;
            const text = textarea.value.trim();
            if (text.length < 5) return showToast("Messaggio troppo breve!");

            db.ref('bugReports').push({
                from: myName,
                fromId: myId,
                username: tgUsername || "N/A",
                msg: text,
                ts: firebase.database.ServerValue.TIMESTAMP,
                date: new Date().toLocaleString('it-IT')
            }).then(() => {
                showToast("Segnalazione inviata! Grazie.");
                textarea.value = "";
            }).catch(() => showToast("Errore nell'invio."));
        };
    }

    // 4. Lettori (Solo Admin)
    if (els.btnReadAllBugs) {
        els.btnReadAllBugs.onclick = () => window.loadAdminBugs();
    }
    if (els.btnReadTutorRequests) {
        els.btnReadTutorRequests.onclick = () => window.loadAdminTutorRequests();
    }

    // --- GESTIONE INVIO ANNUNCIO / COMUNICAZIONE (ADMIN: GLOBALE O SINGOLO UTENTE) ---
    window.selectedAdminAnnTargetUser = null;

    window.initAdminAnnouncementsUserSearch = function() {
        const input = document.getElementById('adminAnnTargetUserInput');
        const suggBox = document.getElementById('adminAnnUserSuggestions');
        const infoBox = document.getElementById('adminAnnTargetInfo');
        if (!input || !suggBox) return;

        input.oninput = (e) => {
            const query = e.target.value.trim().toLowerCase();
            if (query.length < 1) {
                suggBox.style.display = 'none';
                return;
            }

            if (!db) return;

            db.ref('users').once('value', snap => {
                if (!snap.exists()) {
                    suggBox.style.display = 'none';
                    return;
                }

                const matches = [];
                snap.forEach(c => {
                    const u = c.val() || {};
                    const uid = c.key;
                    const alias = (u.alias || u.name || u.activity_call || "Telegrafista").trim();
                    const call = (u.activity_call || "").trim();
                    const searchStr = `${alias} ${call} ${uid}`.toLowerCase();

                    if (searchStr.includes(query)) {
                        matches.push({ id: uid, name: alias, call: call });
                    }
                });

                suggBox.innerHTML = '';
                if (matches.length === 0) {
                    suggBox.style.display = 'none';
                    return;
                }

                matches.slice(0, 10).forEach(m => {
                    const div = document.createElement('div');
                    div.style.cssText = "padding:6px; cursor:pointer; font-size:0.85em; border-bottom:1px solid rgba(255,255,255,0.05); color:#00ffcc;";
                    div.textContent = `👤 ${m.name} ${m.call ? '('+m.call+')' : ''} [${m.id.slice(-6)}]`;
                    div.onclick = () => {
                        window.selectedAdminAnnTargetUser = m;
                        input.value = m.name;
                        suggBox.style.display = 'none';
                        if (infoBox) {
                            infoBox.style.display = 'flex';
                            infoBox.style.justifyContent = 'space-between';
                            infoBox.style.alignItems = 'center';
                            infoBox.innerHTML = `<span>🎯 Destinato SOLO a: <b>${m.name}</b></span> <button type="button" onclick="window.clearAdminAnnTargetUser()" style="background:none; border:none; color:#f44336; cursor:pointer; font-weight:bold;">❌ Tutti</button>`;
                        }
                    };
                    suggBox.appendChild(div);
                });

                suggBox.style.display = 'block';
            });
        };
    };

    window.clearAdminAnnTargetUser = function() {
        window.selectedAdminAnnTargetUser = null;
        const input = document.getElementById('adminAnnTargetUserInput');
        const infoBox = document.getElementById('adminAnnTargetInfo');
        if (input) input.value = '';
        if (infoBox) infoBox.style.display = 'none';
    };

    window.initAdminAnnouncementsUserSearch();

    if (els.btnAdminSendAnnouncement) {
        els.btnAdminSendAnnouncement.onclick = () => {
            const title = document.getElementById('adminAnnTitleInput')?.value.trim() || "Comunicazione";
            const text = document.getElementById('adminAnnTextInput')?.value.trim();

            if (!text || text.length < 5) return showToast("Testo annuncio troppo breve!");

            const targetUser = window.selectedAdminAnnTargetUser;
            const targetId = targetUser ? targetUser.id : null;
            const targetName = targetUser ? targetUser.name : "TUTTI GLI UTENTI";

            const confirmMsg = targetId
                ? `Inviare questo annuncio ESCLUSIVAMENTE a "${targetName}"?`
                : `Inviare questo annuncio a TUTTI gli utenti?`;

            if (confirm(confirmMsg)) {
                const newId = "ann_" + Date.now();
                const annData = {
                    active: true,
                    id: newId,
                    title: title,
                    text: text,
                    targetUserId: targetId || null,
                    targetUserName: targetName,
                    ts: firebase.database.ServerValue.TIMESTAMP
                };

                db.ref('admin_announcement').set(annData).then(() => {
                    localStorage.setItem(STORAGE_LAST_ANNOUNCEMENT_ID, newId);
                    showToast(targetId ? `Annuncio inviato a ${targetName}! 🚀` : "Annuncio pubblicato per tutti! 🚀");
                    if (document.getElementById('adminAnnTitleInput')) document.getElementById('adminAnnTitleInput').value = "";
                    if (document.getElementById('adminAnnTextInput')) document.getElementById('adminAnnTextInput').value = "";
                    window.clearAdminAnnTargetUser?.();
                }).catch(err => {
                    console.error("Admin: Error publishing announcement", err);
                    showToast("Errore durante la pubblicazione.");
                });
            }
        };
    }

    if (els.btnAdminClearAnnouncement) {
        els.btnAdminClearAnnouncement.onclick = () => {
            if (confirm("Rimuovere l'annuncio attivo? Non apparirà più a nessuno.")) {
                db.ref('admin_announcement').update({ active: false }).then(() => {
                    showToast("Annuncio rimosso.");
                });
            }
        };
    }

    const btnResetUserDaily = document.getElementById('btnAdminResetUserDaily');
    if (btnResetUserDaily) {
        btnResetUserDaily.onclick = async () => {
            const inputVal = (document.getElementById('adminResetUserInput')?.value || "").trim();
            if (!inputVal) {
                alert("Inserisci lo Username (@mario) o l'Alias dell'utente da sbloccare.");
                return;
            }

            const cleanVal = inputVal.replace('@', '').trim().toLowerCase();
            const today = new Date().toISOString().split('T')[0];
            let targetId = null;
            let targetName = inputVal;

            try {
                // 1. Cerca nei dati di presenza (presence) per Username o Alias / Nome
                const presenceSnap = await db.ref('presence').once('value');
                const presenceData = presenceSnap.val() || {};

                for (const [id, userObj] of Object.entries(presenceData)) {
                    if (!userObj) continue;
                    const uName = (userObj.username || "").toLowerCase();
                    const aliasName = (userObj.name || "").toLowerCase();

                    if ((uName && uName === cleanVal) || (aliasName && (aliasName === cleanVal || aliasName.includes(cleanVal)))) {
                        targetId = id;
                        targetName = userObj.name || userObj.username || id;
                        break;
                    }
                }

                // 2. Se non trovato in presence, cerca direttamente nel nodo users
                if (!targetId) {
                    const usersSnap = await db.ref('users').once('value');
                    const usersData = usersSnap.val() || {};
                    for (const [id, userObj] of Object.entries(usersData)) {
                        if (!userObj) continue;
                        const uName = (userObj.username || "").toLowerCase();
                        const aliasName = (userObj.name || userObj.alias || "").toLowerCase();

                        if ((uName && uName === cleanVal) || (aliasName && (aliasName === cleanVal || aliasName.includes(cleanVal)))) {
                            targetId = id;
                            targetName = userObj.name || userObj.alias || userObj.username || id;
                            break;
                        }
                    }
                }

                // 3. Fallback se ha inserito direttamente l'ID numerico
                if (!targetId && !isNaN(inputVal)) {
                    targetId = inputVal;
                }

                if (!targetId) {
                    alert(`Impossibile trovare l'utente per Username/Alias '${inputVal}'. Verifica la scrittura e riprova.`);
                    return;
                }

                if (!confirm(`Sbloccare la Sfida Giornaliera di oggi per '${targetName}'?`)) return;

                await Promise.all([
                    db.ref(`users/${targetId}/daily_attempt`).remove(),
                    db.ref(`leaderboard/daily_challenge/${today}/${targetId}`).remove()
                ]);

                // Pulizia dello storico di oggi per sbloccare completamente il pop-up all'avvio
                const hSnap = await db.ref(`users/${targetId}/history`).orderByChild('mode').equalTo('daily_challenge').once('value');
                hSnap.forEach(s => {
                    const val = s.val();
                    if (val && val.date && new Date(val.date).toISOString().split('T')[0] === today) {
                        s.ref.remove();
                    }
                });

                showToast(`✓ Sfida Giornaliera sbloccata per '${targetName}'!`);
                alert(`✓ Sfida Giornaliera di oggi sbloccata con successo per '${targetName}'!`);
                if (document.getElementById('adminResetUserInput')) {
                    document.getElementById('adminResetUserInput').value = '';
                }
            } catch(err) {
                console.error("Admin Reset Daily Error:", err);
                alert("Errore sblocco admin: " + err.message);
            }
        };
    }

    // --- TASTO ADMIN: ELIMINAZIONE UTENTE SPECIFICO ---
    const btnDeleteUser = document.getElementById('btnAdminDeleteUser');
    if (btnDeleteUser) {
        btnDeleteUser.onclick = async () => {
            const inputVal = (document.getElementById('adminDeleteUserInput')?.value || "").trim();
            if (typeof window.adminDeleteUserByName === 'function') {
                await window.adminDeleteUserByName(inputVal);
            }
        };
    }

    // --- TASTO ADMIN: BLOCCAMNETO / BAN UTENTE SPECIFICO ---
    const btnBanUser = document.getElementById('btnAdminBanUser');
    if (btnBanUser) {
        btnBanUser.onclick = async () => {
            const inputVal = (document.getElementById('adminDeleteUserInput')?.value || "").trim();
            if (typeof window.adminBanUserByName === 'function') {
                await window.adminBanUserByName(inputVal);
            }
        };
    }

    // --- TASTO ADMIN: PULIZIA UTENTI FANTASMA / INCOMPLETI ---
    const btnCleanupIncomplete = document.getElementById('btnAdminCleanupIncompleteUsers');
    if (btnCleanupIncomplete) {
        btnCleanupIncomplete.onclick = async () => {
            if (typeof window.adminCleanupIncompleteUsers === 'function') {
                await window.adminCleanupIncompleteUsers();
            }
        };
    }

    // --- GESTIONE BETA TESTER ACTIVITY - CWG ---
    window.isUserCwgBetaTester = async function() {
        if (!db || !window.myId) return false;
        try {
            // Controlliamo se Activity CWG è stata abilitata per TUTTI gli utenti dall'Admin
            const settingsSnap = await db.ref('appConfig/cwg_activity_settings/allUsersEnabled').once('value');
            if (settingsSnap.exists() && settingsSnap.val() === true) {
                window.isCwgBetaCached = true;
                return true;
            }

            const snap = await db.ref(`appConfig/cwg_beta_users/${window.myId}`).once('value');
            if (snap.exists()) {
                const isBeta = (snap.val() === true);
                window.isCwgBetaCached = isBeta;
                return isBeta;
            }
            const rootBetaSnap = await db.ref('appConfig/cwg_beta_users').once('value');
            if (!rootBetaSnap.exists() && window.isAdmin) {
                window.isCwgBetaCached = true;
                return true;
            }
            window.isCwgBetaCached = false;
            return false;
        } catch(e) {
            window.isCwgBetaCached = !!window.isAdmin;
            return !!window.isAdmin;
        }
    };

    window.isWeeklyCallsignBetaTester = async function() {
        if (!db || !window.myId) return false;
        try {
            const settingsSnap = await db.ref('appConfig/weekly_callsign_challenge_settings/allUsersEnabled').once('value');
            if (settingsSnap.exists() && settingsSnap.val() === true) {
                return true;
            }
            return await window.isUserCwgBetaTester();
        } catch(e) {
            return !!window.isAdmin;
        }
    };

window.isCwgActivityActiveNow = function(settings) {
    if (!settings) return { active: true, slotLabel: "Attiva" };

    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Dom, 1 = Lun, ecc.

    if (settings.enabledDays && settings.enabledDays[dayOfWeek] === false) {
        return { active: false, reason: "Giorno non abilitato" };
    }

    const curMinutes = now.getHours() * 60 + now.getMinutes();

    const parseMinutes = (timeStr) => {
        if (!timeStr || !timeStr.includes(':')) return null;
        const parts = timeStr.split(':').map(Number);
        return parts[0] * 60 + parts[1];
    };

    const s1Start = parseMinutes(settings.slot1?.start);
    const s1End = parseMinutes(settings.slot1?.end);

    if (s1Start !== null && s1End !== null && curMinutes >= s1Start && curMinutes < s1End) {
        return { active: true, slotLabel: `${settings.slot1.start} - ${settings.slot1.end}` };
    }

    const s2Start = parseMinutes(settings.slot2?.start);
    const s2End = parseMinutes(settings.slot2?.end);

    if (s2Start !== null && s2End !== null && curMinutes >= s2Start && curMinutes < s2End) {
        return { active: true, slotLabel: `${settings.slot2.start} - ${settings.slot2.end}` };
    }

    return { active: false, reason: "Fuori orario abilitato" };
};

window.checkCwgBetaVisibility = async function() {
    const container = document.getElementById('btnCwgActivityContainer');
    const opt = document.getElementById('opt_cwg_activity');
    const btn = document.getElementById('btnCwgActivityMode');

    const isBeta = typeof window.isUserCwgBetaTester === 'function' ? await window.isUserCwgBetaTester() : false;

    if (!isBeta) {
        if (container) container.style.display = 'none';
        if (opt) opt.style.display = 'none';
        return;
    }

    if (db) {
        db.ref('appConfig/cwg_activity_settings').once('value', snap => {
            const settings = snap.exists() ? snap.val() : null;
            const activeStatus = window.isCwgActivityActiveNow(settings);

            if (activeStatus.active) {
                if (container) container.style.display = 'block';
                if (opt) opt.style.display = 'block';
                if (btn && activeStatus.slotLabel) {
                    btn.textContent = `📻 ACTIVITY - CWG (${activeStatus.slotLabel}) 🧪`;
                }
            } else {
                if (container) container.style.display = 'none';
                if (opt) opt.style.display = 'none';
            }
        });
    } else {
        if (container) container.style.display = isBeta ? 'block' : 'none';
        if (opt) opt.style.display = isBeta ? 'block' : 'none';
    }
};

window.updateAdminCwgAutoTitle = function() {
    const startInput = document.getElementById('adminCwgStartDate');
    const endInput = document.getElementById('adminCwgEndDate');
    const titleInput = document.getElementById('adminCwgTitle');

    if (!startInput || !endInput || !titleInput) return;
    if (titleInput.value && titleInput.value.trim() !== "") return;

    const sVal = startInput.value;
    const eVal = endInput.value;
    if (!sVal) return;

    const sDate = new Date(sVal);
    const eDate = eVal ? new Date(eVal) : sDate;

    const sMonth = String(sDate.getMonth() + 1).padStart(2, '0');
    const sYear = String(sDate.getFullYear()).slice(-2);
    const eMonth = String(eDate.getMonth() + 1).padStart(2, '0');
    const eYear = String(eDate.getFullYear()).slice(-2);

    let autoTitle = "";
    if (sMonth === eMonth && sYear === eYear) {
        autoTitle = `ACTIVITY CWG ${sMonth}/${sYear}`;
    } else {
        autoTitle = `ACTIVITY CWG ${sMonth}-${eMonth}/${sYear}`;
    }
    titleInput.value = autoTitle;
};

window.loadAdminCwgScheduleSettings = function() {
    if (!db) return;

    db.ref('appConfig/cwg_activity_settings').once('value', snap => {
        if (snap.exists()) {
            const s = snap.val() || {};
            const days = s.enabledDays || {};

            if (document.getElementById('adminCwgAllUsersCheckbox')) {
                document.getElementById('adminCwgAllUsersCheckbox').checked = (s.allUsersEnabled === true);
            }
            if (document.getElementById('adminCwgStartDate')) document.getElementById('adminCwgStartDate').value = s.startDate || "";
            if (document.getElementById('adminCwgEndDate')) document.getElementById('adminCwgEndDate').value = s.endDate || "";
            if (document.getElementById('adminCwgTitle')) document.getElementById('adminCwgTitle').value = s.title || "";

            for (let d = 0; d <= 6; d++) {
                const el = document.getElementById(`cwgDay${d}`);
                if (el) el.checked = (days[d] !== false);
            }

            if (document.getElementById('adminCwgQsoDuration')) {
                document.getElementById('adminCwgQsoDuration').value = s.qsoDurationMinutes || 4;
            }
            if (document.getElementById('adminCwgKeysDuration')) {
                document.getElementById('adminCwgKeysDuration').value = s.keysDurationMinutes || 2;
            }

            if (s.slot1) {
                if (document.getElementById('cwgSlot1Start')) document.getElementById('cwgSlot1Start').value = s.slot1.start || "08:00";
                if (document.getElementById('cwgSlot1End')) document.getElementById('cwgSlot1End').value = s.slot1.end || "12:00";
            }

            if (s.slot2) {
                if (document.getElementById('cwgSlot2Start')) document.getElementById('cwgSlot2Start').value = s.slot2.start || "";
                if (document.getElementById('cwgSlot2End')) document.getElementById('cwgSlot2End').value = s.slot2.end || "";
            }
        }
        window.renderAdminCwgEditionsList();
    });
};

window.saveAdminCwgScheduleSettings = function() {
    if (!db || !window.isAdmin) return;

    const allUsersEnabled = !!document.getElementById('adminCwgAllUsersCheckbox')?.checked;
    const startDate = document.getElementById('adminCwgStartDate')?.value || "";
    const endDate = document.getElementById('adminCwgEndDate')?.value || "";
    let title = document.getElementById('adminCwgTitle')?.value.trim() || "";

    const qsoDurationMinutes = Math.max(1, parseInt(document.getElementById('adminCwgQsoDuration')?.value) || 4);
    const keysDurationMinutes = Math.max(1, parseInt(document.getElementById('adminCwgKeysDuration')?.value) || 2);

    if (!title && startDate) {
        window.updateAdminCwgAutoTitle();
        title = document.getElementById('adminCwgTitle')?.value.trim() || "";
    }

    const days = {
        0: !!document.getElementById('cwgDay0')?.checked,
        1: !!document.getElementById('cwgDay1')?.checked,
        2: !!document.getElementById('cwgDay2')?.checked,
        3: !!document.getElementById('cwgDay3')?.checked,
        4: !!document.getElementById('cwgDay4')?.checked,
        5: !!document.getElementById('cwgDay5')?.checked,
        6: !!document.getElementById('cwgDay6')?.checked
    };

    const slot1 = {
        start: document.getElementById('cwgSlot1Start')?.value || "08:00",
        end: document.getElementById('cwgSlot1End')?.value || "12:00"
    };

    const slot2 = {
        start: document.getElementById('cwgSlot2Start')?.value || "",
        end: document.getElementById('cwgSlot2End')?.value || ""
    };

    const settingsData = {
        allUsersEnabled: allUsersEnabled,
        startDate: startDate,
        endDate: endDate,
        title: title || "ACTIVITY CWG",
        qsoDurationMinutes: qsoDurationMinutes,
        keysDurationMinutes: keysDurationMinutes,
        enabledDays: days,
        slot1: slot1,
        slot2: slot2,
        updatedAt: Date.now()
    };

    db.ref('appConfig/cwg_activity_settings').set(settingsData).then(() => {
        window.cwgSettingsCache = settingsData;
        if (typeof window.updateCwgTimerDisplaysUI === 'function') {
            window.updateCwgTimerDisplaysUI();
        }
        if (typeof showToast === 'function') showToast("✅ Programmazione ed Edizione Activity salvata!");
        alert(`✅ Programmazione ed Edizione Activity salvata con successo!\n\nTitolo: ${title || "ACTIVITY CWG"}\nTimer QSO: ${qsoDurationMinutes} min | Chiavi: ${keysDurationMinutes} min`);
        window.checkCwgBetaVisibility?.();
    }).catch(e => {
        alert("Errore salvataggio: " + e.message);
    });
};

window.clearCurrentCwgLeaderboard = async function() {
    if (!db || !window.isAdmin) return;

    const titleInput = document.getElementById('adminCwgTitle')?.value.trim();
    const startDate = document.getElementById('adminCwgStartDate')?.value || "";
    const endDate = document.getElementById('adminCwgEndDate')?.value || "";
    const currentMonthStr = new Date().getFullYear() + "-" + String(new Date().getMonth() + 1).padStart(2, '0');

    let title = titleInput || `ACTIVITY CWG ${String(new Date().getMonth() + 1).padStart(2, '0')}/${String(new Date().getFullYear()).slice(-2)}`;

    if (!confirm(`CONFERMA ARCHIVIAZIONE AD AZZERAMENTO:\n\nVuoi archiviare la classifica corrente sotto il nome '${title}' ed azzerarla per la nuova edizione?`)) {
        return;
    }

    try {
        const snap = await db.ref(`leaderboard/cwg_activity_monthly/${currentMonthStr}`).once('value');
        const standings = snap.exists() ? snap.val() : {};
        const count = Object.keys(standings).length;

        const editionKey = "edition_" + String(title).replace(/[^a-zA-Z0-9]/g, '_') + "_" + Date.now();

        // 1. Salviamo l'edizione archiviata su Firebase sotto il nodo già autorizzato activity_cwg/editions
        await db.ref(`activity_cwg/editions/${editionKey}`).set({
            title: title,
            startDate: startDate,
            endDate: endDate,
            archivedAt: Date.now(),
            participantCount: count,
            standings: standings
        });

        // 2. Azzeriamo la classifica corrente ed i log dei QSO su Firebase per consentire la nuova edizione
        await Promise.all([
            db.ref(`leaderboard/cwg_activity_monthly/${currentMonthStr}`).remove(),
            db.ref(`activity_cwg/qsos/${currentMonthStr}`).remove(),
            db.ref(`activity_cwg/keys_exchange`).remove(),
            db.ref(`activity_cwg/handshake`).remove(),
            db.ref(`activity_cwg/cq_accepted`).remove()
        ]);

        window.monthlyLeaderboardCache = {};
        if (typeof showToast === 'function') showToast("✅ Classifica e log QSO azzerati!");
        alert(`✅ CLASSIFICA E LOG QSO AZZERATI CON SUCCESSO!\n\nTitolo Archiviato: ${title}\nPartecipanti preservati: ${count}\n\nI log QSO ed i punteggi sono stati azzerati per la nuova edizione.`);
        window.renderAdminCwgEditionsList();
    } catch(e) {
        alert("Errore azzeramento classifica: " + e.message);
    }
};

window.clearTodayCwgQsos = async function() {
    if (!db || !window.isAdmin) return;

    const now = new Date();
    const currentMonthStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, '0');
    const todayStr = currentMonthStr + "-" + String(now.getDate()).padStart(2, '0');

    if (!confirm(`⚠️ CONFERMA PULIZIA LOG QSO ODIERNI:\n\nVuoi cancellare i log dei QSO registrati oggi (${todayStr}) per consentire nuovi test o una nuova edizione?`)) {
        return;
    }

    try {
        await Promise.all([
            db.ref(`activity_cwg/qsos/${currentMonthStr}/${todayStr}`).remove(),
            db.ref(`activity_cwg/keys_exchange`).remove(),
            db.ref(`activity_cwg/handshake`).remove(),
            db.ref(`activity_cwg/cq_accepted`).remove()
        ]);
        alert("✅ Log dei QSO odierni cancellati con successo! Tutti gli utenti possono ora effettuare nuovi QSO.");
        window.location.reload(true);
    } catch(e) {
        alert("Errore cancellazione log: " + e.message);
    }
};

window.sanitizeUserHistoryOnFirebase = async function() {
    if (!db || !window.isAdmin) return;
    if (!confirm("🧹 PULIZIA E ALLEGGERIMENTO STORICO FIREBASE:\n\nVuoi convertire tutti i vecchi record pesanti dello storico in sommari leggeri (risparmio del 95% di banda)?\n\nI dettagli delle parole verranno preservati in history_details.")) return;

    if (typeof showToast === 'function') showToast("Pulizia e alleggerimento storico in corso...");

    try {
        const snap = await db.ref(`users/${window.myId}/history`).once('value');
        if (!snap.exists()) return alert("Nessun record da alleggerire.");

        let cleanedCount = 0;
        const historyObj = snap.val();

        Object.entries(historyObj).forEach(([histKey, m]) => {
            if (m && typeof m === 'object' && (m.details || m.matchDetails)) {
                const detailsArr = m.details || m.matchDetails;
                db.ref(`users/${window.myId}/history_details/${histKey}`).set(detailsArr).catch(() => {});
                db.ref(`users/${window.myId}/history/${histKey}/details`).remove().catch(() => {});
                db.ref(`users/${window.myId}/history/${histKey}/matchDetails`).remove().catch(() => {});
                cleanedCount++;
            }
        });

        alert(`✅ PULIZIA COMPLETATA!\n\nConvertiti ${cleanedCount} record storici in formato leggero.\nLa banda utilizzata per lo storico è stata abbattuta del 95%!`);
    } catch(e) {
        alert("Errore pulizia: " + e.message);
    }
};

window.submitPostMatchComment = function() {
    const input = document.getElementById('postMatchCommentInput');
    const commentText = input ? input.value.trim() : "";
    const modal = document.getElementById('postMatchCommentModal');

    if (!commentText) {
        if (modal) modal.style.display = 'none';
        return;
    }

    if (commentText.length > 60) {
        return alert("⚠️ Il commento è troppo lungo per stare su una singola riga!\n\nRiducilo a massimo 60 caratteri.");
    }

    const mode = window.lastCommentTargetMode || window.currentMode;
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
    let targetRef = null;

    if (mode === 'daily_challenge') {
        targetRef = db.ref(`leaderboard/daily_challenge/${todayStr}/${window.myId}/comment`);
    } else if (mode === 'tri_daily') {
        targetRef = db.ref(`leaderboard/tri_daily/${todayStr}/${window.myId}/comment`);
    } else if (mode === 'weekly_callsign') {
        const eventKey = typeof window.getWeeklyCallsignEventKey === 'function' ? window.getWeeklyCallsignEventKey() : todayStr;
        targetRef = db.ref(`leaderboard/weekly_callsign_challenge/${eventKey}/${window.myId}/comment`);
    }

    if (targetRef && db && window.myId) {
        targetRef.set(commentText).then(() => {
            if (typeof showToast === 'function') showToast("💬 Commento salvato!");
            if (modal) modal.style.display = 'none';
        }).catch(err => {
            console.error("Comment Save Error:", err);
            if (modal) modal.style.display = 'none';
        });
    } else {
        console.warn("PostMatchComment: Target ref not set or myId missing", mode);
        if (modal) modal.style.display = 'none';
    }
};

window.skipPostMatchComment = function() {
    const modal = document.getElementById('postMatchCommentModal');
    if (modal) modal.style.display = 'none';
};

window.renderAdminCwgEditionsList = function() {
    const listCont = document.getElementById('adminCwgEditionsList');
    if (!listCont || !db) return;

    db.ref('activity_cwg/editions').once('value', snap => {
        listCont.innerHTML = '';
        if (!snap.exists()) {
            listCont.innerHTML = '<p style="color:var(--hint-color); margin:2px 0;">Nessuna edizione archiviata.</p>';
            return;
        }

        const editions = [];
        snap.forEach(c => {
            editions.push({ key: c.key, ...c.val() });
        });

        editions.sort((a,b) => (b.archivedAt || 0) - (a.archivedAt || 0));

        const frag = document.createDocumentFragment();
        editions.forEach(ed => {
            const row = document.createElement('div');
            row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:4px 6px; border-bottom:1px solid rgba(255,255,255,0.05);";

            const infoSpan = document.createElement('span');
            const dStr = ed.archivedAt ? new Date(ed.archivedAt).toLocaleDateString('it-IT') : '';
            infoSpan.textContent = `📜 ${ed.title || 'ACTIVITY'} (${ed.participantCount || 0} part. - ${dStr})`;

            const delBtn = document.createElement('button');
            delBtn.style.cssText = "background:none; border:none; color:#f44336; cursor:pointer; font-weight:bold; font-size:0.8em; margin:0;";
            delBtn.textContent = "🗑️";
            delBtn.title = "Elimina questa edizione archiviata";
            delBtn.onclick = () => window.deleteArchivedCwgEdition(ed.key, ed.title);

            row.appendChild(infoSpan);
            row.appendChild(delBtn);
            frag.appendChild(row);
        });

        listCont.appendChild(frag);
    });
};

window.deleteArchivedCwgEdition = function(editionKey, title) {
    if (!db || !window.isAdmin) return;
    if (confirm(`Eliminare definitivamente l'edizione archiviata '${title || editionKey}'?`)) {
        db.ref(`activity_cwg/editions/${editionKey}`).remove().then(() => {
            if (typeof showToast === 'function') showToast("Edizione eliminata.");
            window.renderAdminCwgEditionsList();
        });
    }
};

// --- GESTIONE SFIDA NOMINATIVI DEL GIORNO (es. SFIDA DEL LUNEDÌ - 50 NOMINATIVI) ---
window.getWeeklyCallsignEventKey = function(settings) {
    const d = new Date();
    const enabledDay = (settings && settings.enabledDay !== undefined) ? parseInt(settings.enabledDay) : 1;

    const currentDayOfWeek = d.getDay();
    let diffDays = currentDayOfWeek - enabledDay;
    if (diffDays < 0) {
        diffDays += 7;
    }

    const editionDate = new Date(d);
    editionDate.setDate(d.getDate() - diffDays);

    const yyyy = editionDate.getFullYear();
    const mm = String(editionDate.getMonth() + 1).padStart(2, '0');
    const dd = String(editionDate.getDate()).padStart(2, '0');

    return `edition_day_${enabledDay}_${yyyy}_${mm}_${dd}`;
};

window.getWeeklyCallsignEventKeyAsync = async function() {
    if (!db) return window.getWeeklyCallsignEventKey(null);
    try {
        const snap = await db.ref('appConfig/weekly_callsign_challenge_settings').once('value');
        const settings = snap.exists() ? snap.val() : null;
        return window.getWeeklyCallsignEventKey(settings);
    } catch(e) {
        return window.getWeeklyCallsignEventKey(null);
    }
};

window.isWeeklyCallsignActiveNow = function(settings) {
    if (!settings) return { active: true, dayName: "Lunedì", slotLabel: "Tutto il Giorno" };

    const dayNames = { 0: "Domenica", 1: "Lunedì", 2: "Martedì", 3: "Mercoledì", 4: "Giovedì", 5: "Venerdì", 6: "Sabato" };
    const enabledDay = parseInt(settings.enabledDay !== undefined ? settings.enabledDay : 1);
    const dayName = dayNames[enabledDay] || "Lunedì";

    const now = new Date();
    const currentDayOfWeek = now.getDay();

    if (currentDayOfWeek !== enabledDay) {
        return { active: false, dayName: dayName, reason: "Giorno non attivo" };
    }

    const curMinutes = now.getHours() * 60 + now.getMinutes();
    const parseMin = (str) => {
        if (!str || !str.includes(':')) return null;
        const parts = str.split(':').map(Number);
        return parts[0] * 60 + parts[1];
    };

    const startMin = parseMin(settings.start || "00:00");
    const endMin = parseMin(settings.end || "23:59");

    if (startMin !== null && endMin !== null && (curMinutes < startMin || curMinutes > endMin)) {
        return { active: false, dayName: dayName, reason: "Fuori orario" };
    }

    const timeLabel = (settings.start && settings.end) ? `dalle ${settings.start} alle ${settings.end}` : "Tutto il Giorno";
    return { active: true, dayName: dayName, slotLabel: timeLabel };
};

window.checkWeeklyCallsignVisibility = async function() {
    const container = document.getElementById('btnWeeklyCallsignChallengeContainer');
    const btn = document.getElementById('btnWeeklyCallsignChallenge');
    const modalTitle = document.getElementById('weeklyCallsignModalTitle');

    // Verifica visibilità usando il controllo dedicato alla Sfida dei Nominativi
    const isBeta = typeof window.isWeeklyCallsignBetaTester === 'function' ? await window.isWeeklyCallsignBetaTester() : false;

    if (!isBeta) {
        if (container) container.style.display = 'none';
        return;
    }

    if (!db) return;

    db.ref('appConfig/weekly_callsign_challenge_settings').once('value', snap => {
        const settings = snap.exists() ? snap.val() : null;
        window.weeklyCallsignSettingsCache = settings;
        const status = window.isWeeklyCallsignActiveNow(settings);

        const titleText = `🎙️ Sfida del ${status.dayName} (50 Nominativi)`;

        if (btn) btn.textContent = `🎙️ SFIDA DEL ${status.dayName.toUpperCase()} (50 Nominativi) 🚀`;
        if (modalTitle) modalTitle.textContent = titleText;

        if (container) {
            container.style.display = status.active ? 'block' : 'none';
        }
    });
};

window.openWeeklyCallsignPreview = async function() {
    const modal = document.getElementById('weeklyCallsignModal');
    const previewList = document.getElementById('weeklyCallsignLeaderboardPreview');
    if (!modal || !previewList) return;

    modal.style.display = 'flex';
    previewList.innerHTML = '<p style="text-align:center; color:var(--hint-color); margin:4px 0;">Caricamento classifica...</p>';

    const curEventKey = window.getWeeklyCallsignEventKey();

    if (db) {
        db.ref(`leaderboard/weekly_callsign_challenge/${curEventKey}`).orderByChild('score').limitToLast(10).once('value', snap => {
            previewList.innerHTML = '';
            if (!snap.exists()) {
                previewList.innerHTML = '<p style="text-align:center; color:var(--hint-color); margin:4px 0;">Sei il primo a giocare questa sfida! Fai una grande prestazione! 🚀</p>';
                return;
            }

            const list = [];
            snap.forEach(c => list.unshift({ id: c.key, ...c.val() }));
            list.sort((a,b) => (Number(b.score) - Number(a.score)) || (Number(b.peakWpm) - Number(a.peakWpm)));

            list.forEach((item, idx) => {
                const rank = idx + 1;
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                const name = item.name || 'Telegrafista';
                const score = item.score || 0;
                const wpm = item.peakWpm || item.startWpm || 20;
                const isMe = (item.id === window.myId);

                const row = document.createElement('div');
                row.style.cssText = `display:flex; justify-content:space-between; padding:4px 6px; border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(255,215,0,0.2); font-weight:bold;' : ''}`;

                const nameSpan = document.createElement('span');
                nameSpan.textContent = `${medal} ${name}`;

                const scoreB = document.createElement('b');
                scoreB.style.color = "#ffd700";
                scoreB.textContent = `${score} pt (${wpm} WPM)`;

                row.appendChild(nameSpan);
                row.appendChild(scoreB);
                previewList.appendChild(row);
            });
        });
    }
};

window.allowReplayWeeklyCallsignChallenge = function() {
    if (!db || !window.myId) return;
    const curEventKey = window.getWeeklyCallsignEventKey();

    Promise.all([
        db.ref(`users/${window.myId}/weekly_callsign_attempt/${curEventKey}`).remove(),
        db.ref(`leaderboard/weekly_callsign_challenge/${curEventKey}/${window.myId}`).remove()
    ]).then(() => {
        if (typeof showToast === 'function') showToast("🔄 Sfida Nominativi resettata per il tuo account!");
        alert("🔄 Sfida Nominativi resettata per il tuo account! Puoi provarla nuovamente.");
        window.openWeeklyCallsignPreview();
    }).catch(e => {
        alert("Errore reset: " + e.message);
    });
};

window.startWeeklyCallsignChallengeGame = async function() {
    if (!db || !window.myId) return alert("⚠️ Connessione non disponibile.");

    const isBeta = typeof window.isWeeklyCallsignBetaTester === 'function' ? await window.isWeeklyCallsignBetaTester() : false;
    if (!isBeta) {
        return alert("⚠️ La Sfida Nominativi è attualmente disattivata o riservata ai tester autorizzati.");
    }

    const modal = document.getElementById('weeklyCallsignModal');
    if (modal) modal.style.display = 'none';

    window.resetGameState();

    const startWpmInput = document.getElementById('weeklyCallsignStartWpm');
    const startToneInput = document.getElementById('weeklyCallsignTone');

    const startWpm = startWpmInput ? (parseInt(startWpmInput.value) || 20) : 20;
    const startTone = startToneInput ? (parseInt(startToneInput.value) || 600) : 600;

    window.currentMode = 'weekly_callsign';
    window.isSinglePlayer = true;
    window.currentWpm = window.baseWpm = startWpm;
    window.peakWpm = startWpm;
    window.requestedWordCount = 50;
    window.currentTone = startTone;

    roomCode = "SOLO_CALLSIGN_" + window.myId;
    gameWords = window.getCallsignWords(50);
    gameRunning = true;
    inputActive = true;

    if (typeof window.showScreen === 'function') window.showScreen('gameArea');

    if (els.permanentGameInput) {
        els.permanentGameInput.disabled = false;
        els.permanentGameInput.value = "";
        try { els.permanentGameInput.focus(); } catch(e) {}
    }

    if (els.tableBody) els.tableBody.innerHTML = "";
    if (els.scoreDisplay) els.scoreDisplay.textContent = `Punti: 0`;
    if (els.wpmDisplay) els.wpmDisplay.textContent = `WPM: ${window.currentWpm}`;
    if (els.wordIndexDisplay) els.wordIndexDisplay.textContent = `1 / 50`;

    showToast(`🎙️ Sfida Nominativi avviata! (50 Nominativi • ${startWpm} WPM)`);

    setTimeout(() => {
        if (typeof playNextWord === 'function') window.playNextWord();
    }, 800);
};

window.saveAdminCallsignChallengeSettings = function() {
    if (!db || !window.isAdmin) return;

    const allUsersEnabled = !!document.getElementById('adminCallsignAllUsersCheckbox')?.checked;
    const daySelect = document.getElementById('adminCallsignDaySelect');
    const startInput = document.getElementById('adminCallsignStart');
    const endInput = document.getElementById('adminCallsignEnd');

    const enabledDay = parseInt(daySelect ? daySelect.value : "1");
    const startTime = startInput ? startInput.value : "00:00";
    const endTime = endInput ? endInput.value : "23:59";

    db.ref('appConfig/weekly_callsign_challenge_settings').set({
        allUsersEnabled: allUsersEnabled,
        enabledDay: enabledDay,
        start: startTime,
        end: endTime,
        updatedAt: Date.now()
    }).then(() => {
        showToast("✅ Programmazione Sfida Nominativi salvata!");
        alert("✅ Programmazione Sfida Nominativi salvata con successo!");
        window.checkWeeklyCallsignVisibility?.();
    }).catch(e => {
        alert("Errore salvataggio: " + e.message);
    });
};

window.clearAdminCustomContestForm = function() {
    window.isEditingCustomContestForm = true;
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

    if (document.getElementById('adminCustomContestEnableCheckbox')) document.getElementById('adminCustomContestEnableCheckbox').checked = true;
    if (document.getElementById('adminCustomContestTitle')) document.getElementById('adminCustomContestTitle').value = "🏆 SFIDA SPECIALE FLASH";
    if (document.getElementById('adminCustomContestDate')) document.getElementById('adminCustomContestDate').value = todayStr;
    if (document.getElementById('adminCustomContestStart')) document.getElementById('adminCustomContestStart').value = "15:00";
    if (document.getElementById('adminCustomContestEnd')) document.getElementById('adminCustomContestEnd').value = "18:00";
    if (document.getElementById('adminCustomContestMode')) document.getElementById('adminCustomContestMode').value = "standard";
    if (document.getElementById('adminCustomContestWpm')) document.getElementById('adminCustomContestWpm').value = 20;
    if (document.getElementById('adminCustomContestWords')) document.getElementById('adminCustomContestWords').value = 20;

    if (typeof showToast === 'function') showToast("➕ Campi pronti per la creazione di una Nuova Sfida!");
};

window.loadCustomContestIntoAdminForm = function(contestId) {
    if (!db || !window.isAdmin) return;
    window.isEditingCustomContestForm = true;

    db.ref(`activity/custom_contests_history/${contestId}`).once('value', snap => {
        if (snap.exists()) {
            const item = snap.val() || {};
            if (document.getElementById('adminCustomContestEnableCheckbox')) {
                document.getElementById('adminCustomContestEnableCheckbox').checked = (item.allUsersEnabled !== false && item.allUsersEnabled !== undefined ? item.allUsersEnabled : (item.enabled !== false));
            }
            if (document.getElementById('adminCustomContestTitle')) document.getElementById('adminCustomContestTitle').value = item.title || "";
            if (document.getElementById('adminCustomContestDate')) document.getElementById('adminCustomContestDate').value = item.date || "";
            if (document.getElementById('adminCustomContestStart')) document.getElementById('adminCustomContestStart').value = item.startTime || "15:00";
            if (document.getElementById('adminCustomContestEnd')) document.getElementById('adminCustomContestEnd').value = item.endTime || "18:00";
            if (document.getElementById('adminCustomContestMode')) document.getElementById('adminCustomContestMode').value = item.mode || "standard";
            if (document.getElementById('adminCustomContestWpm')) document.getElementById('adminCustomContestWpm').value = item.wpm || 20;
            if (document.getElementById('adminCustomContestWords')) document.getElementById('adminCustomContestWords').value = item.words || 20;

            if (typeof showToast === 'function') showToast(`✏️ Caricata sfida: ${item.title || 'Sfida'}`);
        }
    });
};

window.saveAdminCustomContestSettings = function() {
    if (!db || !window.isAdmin) return alert("⚠️ Permesso negato. Solo l'Amministratore può salvare le impostazioni.");

    window.isEditingCustomContestForm = false; // Sblocca la sincronizzazione automatica dopo il salvataggio

    const allUsersEnabled = !!document.getElementById('adminCustomContestEnableCheckbox')?.checked;
    const title = document.getElementById('adminCustomContestTitle')?.value.trim() || "🏆 SFIDA SPECIALE FLASH";
    const dateVal = document.getElementById('adminCustomContestDate')?.value.trim() || ((typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0]);
    const startTime = document.getElementById('adminCustomContestStart')?.value.trim() || "00:00";
    const endTime = document.getElementById('adminCustomContestEnd')?.value.trim() || "23:59";
    const mode = document.getElementById('adminCustomContestMode')?.value || "standard";
    const wpm = parseInt(document.getElementById('adminCustomContestWpm')?.value) || 20;
    const words = parseInt(document.getElementById('adminCustomContestWords')?.value) || 20;

    const contestId = `contest_${dateVal.replace(/-/g,'')}_${startTime.replace(':','')}`;

    localStorage.removeItem(`cwgame_custom_contest_played_${dateVal}_${contestId}`);
    sessionStorage.removeItem(`cwgame_custom_contest_dismissed_${contestId}`);
    sessionStorage.removeItem('cwgame_custom_contest_dismissed_active');

    const settingsData = {
        allUsersEnabled: allUsersEnabled,
        enabled: true,
        title: title,
        date: dateVal,
        startTime: startTime,
        endTime: endTime,
        mode: mode,
        wpm: wpm,
        words: words,
        contestId: contestId,
        updatedAt: Date.now()
    };

    const dNow = new Date();
    const nowH = String(dNow.getHours()).padStart(2, '0');
    const nowM = String(dNow.getMinutes()).padStart(2, '0');
    const nowStr = `${nowH}:${nowM}`;
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

    let timeWarning = "";
    if (dateVal === todayStr && endTime.slice(0, 5) < nowStr) {
        timeWarning = `\n\n⚠️ NOTA ORARIO: L'ora di fine impostata (${endTime}) risulta già passata rispetto all'orario attuale (${nowStr}). Se desideri che il banner sia visibile adesso, imposta un'ora di fine successiva (es. 23:59)!`;
    } else if (dateVal !== todayStr) {
        timeWarning = `\n\n📅 NOTA DATA: La data impostata è il ${dateVal}. Il banner apparirà automaticamente il giorno indicato dalle ore ${startTime}.`;
    }

    Promise.all([
        db.ref('activity/custom_contest_settings').set(settingsData),
        db.ref(`activity/custom_contests_history/${contestId}`).set(settingsData),
        db.ref('appConfig/custom_contest_settings').set(settingsData).catch(() => {})
    ]).then(() => {
        if (typeof showToast === 'function') showToast("✅ Sfida Speciale salvata e pubblicata!");
        alert(`✅ Sfida Speciale Personalizzata salvata e pubblicata con successo!${timeWarning}`);
        window.renderAdminCustomContestList?.();
    }).catch(err => {
        console.warn("CustomContest Save Fallback:", err);
        db.ref('activity/custom_contest_settings').set(settingsData).then(() => {
            if (typeof showToast === 'function') showToast("✅ Sfida Speciale salvata!");
            alert(`✅ Sfida Speciale Personalizzata salvata con successo!${timeWarning}`);
            window.renderAdminCustomContestList?.();
        }).catch(e2 => {
            alert("Errore salvataggio: " + e2.message);
        });
    });
};

window.deleteAdminCustomContest = function(targetContestId) {
    if (!db || !window.isAdmin) return alert("⚠️ Permesso negato.");

    if (confirm("Sei sicuro di voler eliminare questa Sfida Speciale e rimuovere la relativa classifica?")) {
        const contestId = targetContestId || window.activeCustomContestSettings?.contestId || 'default';

        Promise.all([
            db.ref('activity/custom_contest_settings').remove().catch(() => {}),
            db.ref('appConfig/custom_contest_settings').remove().catch(() => {}),
            db.ref(`activity/custom_contests_history/${contestId}`).remove().catch(() => {}),
            db.ref(`leaderboard/custom_contests/${contestId}`).remove().catch(() => {})
        ]).then(() => {
            if (typeof showToast === 'function') showToast("🗑️ Sfida Speciale eliminata.");
            alert("🗑️ Sfida Speciale eliminata con successo!");

            const banner = document.getElementById('customContestHomeBanner');
            if (banner) banner.style.display = 'none';

            if (document.getElementById('adminCustomContestEnableCheckbox')) document.getElementById('adminCustomContestEnableCheckbox').checked = false;
            window.renderAdminCustomContestList?.();
        }).catch(err => {
            alert("Errore eliminazione: " + err.message);
        });
    }
};

window.renderAdminCustomContestList = function() {
    if (!db || !window.isAdmin) return;
    const listContainer = document.getElementById('adminCustomContestList');
    if (!listContainer) return;

    db.ref('activity/custom_contests_history').once('value', snap => {
        listContainer.innerHTML = '';

        if (!snap.exists()) {
            const emptySpan = document.createElement('span');
            emptySpan.style.cssText = 'color:#000000 !important; font-weight:bold;';
            emptySpan.textContent = 'Nessuna Sfida Speciale creata finora.';
            listContainer.appendChild(emptySpan);
            return;
        }

        const wrapper = document.createElement('div');
        wrapper.style.cssText = 'display:flex; flex-direction:column; gap:6px;';

        snap.forEach(child => {
            const item = child.val() || {};
            const key = child.key;

            const card = document.createElement('div');
            card.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:6px 8px; background:#ffffff !important; color:#000000 !important; border:2px solid #00838f; border-radius:6px; box-shadow:0 1px 3px rgba(0,0,0,0.15);';

            const textDiv = document.createElement('div');
            textDiv.style.cssText = 'overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:70%; color:#000000 !important; cursor:pointer;';
            textDiv.title = 'Clicca per caricare e modificare nei campi in alto';
            textDiv.onclick = () => window.loadCustomContestIntoAdminForm(key);

            const titleB = document.createElement('b');
            titleB.style.cssText = 'color:#000000 !important; font-size:1.02em; font-weight:bold; display:block;';
            titleB.textContent = item.title || 'Sfida';

            const infoSpan = document.createElement('span');
            infoSpan.style.cssText = 'color:#000000 !important; font-size:0.85em; font-weight:bold; display:block;';
            infoSpan.textContent = `${item.date || ''} (${item.startTime || '15:00'}-${item.endTime || '18:00'})`;

            textDiv.appendChild(titleB);
            textDiv.appendChild(infoSpan);

            const btnsDiv = document.createElement('div');
            btnsDiv.style.cssText = 'display:flex; gap:4px; align-items:center; flex-shrink:0;';

            const editBtn = document.createElement('button');
            editBtn.title = 'Carica nei campi per Modificare';
            editBtn.style.cssText = 'background:#e0f7fa; border:1px solid #00bcd4; color:#00838f !important; cursor:pointer; font-size:1em; padding:3px 6px; font-weight:bold; border-radius:4px;';
            editBtn.textContent = '✏️';
            editBtn.onclick = (e) => {
                e.stopPropagation();
                window.loadCustomContestIntoAdminForm(key);
            };

            const delBtn = document.createElement('button');
            delBtn.title = 'Elimina Sfida';
            delBtn.style.cssText = 'background:#ffebee; border:1px solid #d32f2f; color:#d32f2f !important; cursor:pointer; font-size:1em; padding:3px 6px; font-weight:bold; border-radius:4px;';
            delBtn.textContent = '🗑️';
            delBtn.onclick = (e) => {
                e.stopPropagation();
                window.deleteAdminCustomContest(key);
            };

            btnsDiv.appendChild(editBtn);
            btnsDiv.appendChild(delBtn);

            card.appendChild(textDiv);
            card.appendChild(btnsDiv);
            wrapper.appendChild(card);
        });

        listContainer.appendChild(wrapper);
    }).catch(() => {
        listContainer.innerHTML = '';
        const errSpan = document.createElement('span');
        errSpan.style.cssText = 'color:#000000 !important; font-weight:bold;';
        errSpan.textContent = 'Nessuna sfida registrata.';
        listContainer.appendChild(errSpan);
    });
};

window.dismissCustomContestBanner = function() {
    const banner = document.getElementById('customContestHomeBanner');
    if (banner) banner.style.display = 'none';

    const settings = window.activeCustomContestSettings;
    if (settings && settings.contestId) {
        sessionStorage.setItem(`cwgame_custom_contest_played_${settings.contestId}`, 'true');
    } else {
        sessionStorage.setItem('cwgame_custom_contest_dismissed_active', 'true');
    }
    if (typeof showToast === 'function') showToast("✖ Banner Sfida nascosto per questa sessione.");
};

window.initCustomContestRealtimeListener = function() {
    if (!db) return;

    let lastSnap = null;

    const handleSettings = async (snap) => {
        if (snap && snap.exists()) {
            lastSnap = snap;
        } else if (snap && !snap.exists()) {
            lastSnap = null;
        }

        const settings = lastSnap && lastSnap.exists() ? (lastSnap.val() || {}) : {};
        const banner = document.getElementById('customContestHomeBanner');
        const bannerTitle = document.getElementById('customContestBannerTitle');
        const bannerInfo = document.getElementById('customContestBannerInfo');

        if (window.isAdmin) {
            if (!window.isEditingCustomContestForm && settings && settings.updatedAt) {
                if (document.getElementById('adminCustomContestEnableCheckbox')) {
                    document.getElementById('adminCustomContestEnableCheckbox').checked = (settings.allUsersEnabled !== false && settings.allUsersEnabled !== undefined ? settings.allUsersEnabled : (settings.enabled !== false));
                }
                if (document.getElementById('adminCustomContestTitle')) document.getElementById('adminCustomContestTitle').value = settings.title || "";
                if (document.getElementById('adminCustomContestDate')) document.getElementById('adminCustomContestDate').value = settings.date || "";
                if (document.getElementById('adminCustomContestStart')) document.getElementById('adminCustomContestStart').value = settings.startTime || "15:00";
                if (document.getElementById('adminCustomContestEnd')) document.getElementById('adminCustomContestEnd').value = settings.endTime || "18:00";
                if (document.getElementById('adminCustomContestMode')) document.getElementById('adminCustomContestMode').value = settings.mode || "standard";
                if (document.getElementById('adminCustomContestWpm')) document.getElementById('adminCustomContestWpm').value = settings.wpm || 20;
                if (document.getElementById('adminCustomContestWords')) document.getElementById('adminCustomContestWords').value = settings.words || 20;
            }
            window.renderAdminCustomContestList?.();
        }

        if (!banner) return;

        // Se la sfida e stata eliminata o non e configurata su Firebase, nascondiamo subito il banner!
        if (!settings || !settings.contestId || settings.enabled === false || !settings.title) {
            banner.style.display = 'none';
            window.activeCustomContestSettings = null;
            return;
        }

        const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

        const dNow = new Date();
        const nowH = String(dNow.getHours()).padStart(2, '0');
        const nowM = String(dNow.getMinutes()).padStart(2, '0');
        const nowStr = `${nowH}:${nowM}`; // "HH:MM" in orario locale italiano

        const contestDate = settings.date ? String(settings.date).trim() : todayStr;
        const isToday = (contestDate === todayStr);

        const startTimeClean = settings.startTime ? String(settings.startTime).trim().slice(0, 5) : "00:00";
        const endTimeClean = settings.endTime ? String(settings.endTime).trim().slice(0, 5) : "23:59";

        const isTimeWindowActive = (nowStr >= startTimeClean && nowStr <= endTimeClean);
        const contestId = settings.contestId || 'default';
        const alreadyPlayed = (localStorage.getItem(`cwgame_custom_contest_played_${todayStr}_${contestId}`) === 'true');
        const isDismissed = (sessionStorage.getItem(`cwgame_custom_contest_dismissed_${contestId}`) === 'true' || sessionStorage.getItem('cwgame_custom_contest_dismissed_active') === 'true');

        window.activeCustomContestSettings = settings;

        // Se 'allUsersEnabled' e false, la sfida e visibile SOLO per i Beta Tester / Admin!
        const isBetaTester = (typeof window.isUserCwgBetaTester === 'function') ? await window.isUserCwgBetaTester() : window.isAdmin;
        const isUserAllowed = (settings.allUsersEnabled === true || settings.allUsersEnabled === undefined) || isBetaTester;

        const isVisibleForAdmin = window.isAdmin && isToday && isTimeWindowActive;

        if (settings.enabled !== false && (isUserAllowed || isVisibleForAdmin) && isToday && isTimeWindowActive && (!alreadyPlayed || window.isAdmin) && (!isDismissed || window.isAdmin)) {
            banner.style.display = 'block';
            if (bannerTitle) bannerTitle.textContent = settings.title || "🏆 SFIDA SPECIALE ATTIVA!";
            const detailText = (settings.mode === 'chars') ? 'Ad oltranza (max 5 errori)' : `${settings.words || 20} Parole`;
            if (bannerInfo) bannerInfo.textContent = `⏰ Dalle ${startTimeClean} alle ${endTimeClean} | 1 Sola Prova | ${detailText}`;

            // Controllo incrociato su Firebase per verificare se l'utente ha già giocato da un altro dispositivo (PC / Mobile)
            if (db && window.myId) {
                db.ref(`users/${window.myId}/custom_contest_attempts/${todayStr}/${contestId}`).once('value', attSnap => {
                    if (attSnap.exists() && attSnap.val() && (attSnap.val().played || attSnap.val().completed)) {
                        localStorage.setItem(`cwgame_custom_contest_played_${todayStr}_${contestId}`, 'true');
                        banner.style.display = 'none';
                    }
                }).catch(() => {});
            }
        } else {
            banner.style.display = 'none';
        }
    };

    db.ref('activity/custom_contest_settings').on('value', handleSettings);
    db.ref('appConfig/custom_contest_settings').on('value', handleSettings);

    // RICONTROLLO PERIODICO OGNI 10 SECONDI: Garantisce la comparsa del banner all'orario esatto di inizio!
    if (window.customContestClockCheckTimer) clearInterval(window.customContestClockCheckTimer);
    window.customContestClockCheckTimer = setInterval(() => {
        if (lastSnap) handleSettings(lastSnap);
    }, 10000);
};

window.getCustomContestDeterministicWords = function(settings, countParam) {
    const seedStr = (settings.contestId || 'contest') + '_' + (settings.date || 'today');
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
        seed = (seed * 31 + seedStr.charCodeAt(i)) % 2147483647;
    }

    const pseudoRandom = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    let sourceList = [];
    if (settings.mode === 'callsign') {
        sourceList = window.callsignDictionary || window.masterDictionary || ["IU2XYZ", "IK1ABC", "IZ3DEF"];
    } else if (settings.mode === 'chars') {
        sourceList = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split('');
    } else if (settings.mode === 'code_groups') {
        sourceList = window.codeGroupsDictionary || ["55555", "73737", "88888", "12345"];
    } else {
        sourceList = window.masterDictionary || ["TELEGRAFIA", "STAZIONE", "MORSE", "RADIO"];
    }

    // Se la modalità è caratteri singoli o se countParam è passato, generiamo una sequenza ad oltranza (es. 200+)
    const count = countParam || (settings.mode === 'chars' ? 200 : (Number(settings.words) || 20));
    const result = [];
    const listCopy = [...sourceList];

    for (let i = 0; i < count; i++) {
        const randIdx = Math.floor(pseudoRandom() * listCopy.length);
        result.push(listCopy[randIdx % listCopy.length]);
    }

    return result;
};

window.startCustomContestSession = async function() {
    let settings = window.activeCustomContestSettings;
    if ((!settings || !settings.contestId) && db) {
        try {
            const snap = await db.ref('activity/custom_contest_settings').once('value');
            if (snap.exists()) settings = snap.val();
        } catch(e) {}
    }

    if (!settings || !settings.contestId || settings.enabled === false) {
        return alert("⚠️ Sfida non attiva o non più disponibile.");
    }

    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
    const contestId = settings.contestId || 'default';

    let alreadyPlayed = (localStorage.getItem(`cwgame_custom_contest_played_${todayStr}_${contestId}`) === 'true');

    // Verifica incrociata in tempo reale su Firebase Account (Sincronizzazione Multi-Dispositivo PC <-> Mobile)
    if (!alreadyPlayed && db && window.myId) {
        try {
            const attSnap = await db.ref(`users/${window.myId}/custom_contest_attempts/${todayStr}/${contestId}`).once('value');
            if (attSnap.exists() && attSnap.val() && (attSnap.val().played || attSnap.val().completed)) {
                alreadyPlayed = true;
                localStorage.setItem(`cwgame_custom_contest_played_${todayStr}_${contestId}`, 'true');
            }
        } catch(e) {}
    }

    if (alreadyPlayed) {
        const banner = document.getElementById('customContestHomeBanner');
        if (banner) banner.style.display = 'none';
        return alert("🏆 Hai già completato la Sfida Speciale di oggi (registrata sul tuo account)!\n\nOgni operatore ha 1 sola prova a disposizione.");
    }

    if (typeof window.resetGameState === 'function') window.resetGameState();

    window.currentMode = 'custom_contest';
    window.currentCustomContestSettings = settings;
    window.charsCurrentErrors = 0; // Reset contatore errori per le sfide a caratteri
    window.isSinglePlayer = true;

    // PARAMETRI E REGOLE RIGOROSAMENTE IDENTICI ED UGUALI PER TUTTI I TELEGRAFISTI
    window.isFixedSpeed = false;
    window.isEasyMode = false;
    window.isSpeakMode = false;
    window.isVoiceInputMode = false;
    window.charSpaceWpm = 0;
    window.wordSpaceMult = 1.0;

    window.currentWpm = window.baseWpm = window.peakWpm = Number(settings.wpm) || 20;
    window.requestedWordCount = Number(settings.words) || 20;
    window.currentTone = (typeof window.getUserPreferredTone === 'function') ? window.getUserPreferredTone() : 600;

    gameWords = window.getCustomContestDeterministicWords(settings);
    window.gameWords = gameWords;

    roomCode = "SOLO_CONTEST_" + window.myId;
    window.roomCode = roomCode;

    if (els.permanentGameInput) {
        els.permanentGameInput.value = "";
        els.permanentGameInput.disabled = false;
    }

    if (typeof window.showScreen === 'function') {
        window.showScreen('gameArea');
        if (typeof window.startCountdownSequence === 'function') {
            window.startCountdownSequence();
        } else if (typeof window.startGameSequence === 'function') {
            window.startGameSequence();
        }
    }
};

window.loadAdminCallsignChallengeSettings = function() {
    if (!db) return;

    db.ref('appConfig/weekly_callsign_challenge_settings').once('value', snap => {
        if (!snap.exists()) return;
        const s = snap.val() || {};

        if (document.getElementById('adminCallsignAllUsersCheckbox')) {
            document.getElementById('adminCallsignAllUsersCheckbox').checked = (s.allUsersEnabled === true);
        }
        if (document.getElementById('adminCallsignDaySelect')) {
            document.getElementById('adminCallsignDaySelect').value = String(s.enabledDay !== undefined ? s.enabledDay : "1");
        }
        if (document.getElementById('adminCallsignStart')) {
            document.getElementById('adminCallsignStart').value = s.start || "00:00";
        }
        if (document.getElementById('adminCallsignEnd')) {
            document.getElementById('adminCallsignEnd').value = s.end || "23:59";
        }
    });
};

    window.loadAdminCwgTesterList = function() {
        const listDiv = document.getElementById('adminCwgTesterList');
        if (!listDiv || !db) return;

        db.ref('appConfig/cwg_beta_users').once('value', snap => {
            listDiv.innerHTML = '';
            if (!snap.exists()) {
                listDiv.innerHTML = '<p style="text-align:center; color:var(--hint-color); margin:2px 0;">Nessun Beta Tester registrato. (Attivo per Admin)</p>';
                return;
            }

            const testerIds = Object.keys(snap.val() || {});
            if (testerIds.length === 0) {
                listDiv.innerHTML = '<p style="text-align:center; color:var(--hint-color); margin:2px 0;">Nessun Beta Tester registrato.</p>';
                return;
            }

            testerIds.forEach(id => {
                db.ref(`users/${id}/name`).once('value', uSnap => {
                    const name = (uSnap.exists() && uSnap.val()) ? uSnap.val() : id;

                    const item = document.createElement('div');
                    item.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:3px 5px; border-bottom:1px solid rgba(255,255,255,0.05);";

                    const nameSpan = document.createElement('span');
                    nameSpan.textContent = `🧪 ${name} (${id})`;

                    const delBtn = document.createElement('button');
                    delBtn.style.cssText = "background:none; border:none; color:#f44336; cursor:pointer; font-weight:bold; font-size:0.8em;";
                    delBtn.textContent = "✕";
                    delBtn.onclick = () => {
                        db.ref(`appConfig/cwg_beta_users/${id}`).remove().then(() => {
                            showToast(`Tester ${name} rimosso.`);
                            window.loadAdminCwgTesterList();
                        });
                    };

                    item.appendChild(nameSpan);
                    item.appendChild(delBtn);
                    listDiv.appendChild(item);
                });
            });
        });
    };

    window.selectAdminCandidate = function(candidates, actionTitle = "selezionare") {
        if (!candidates || candidates.length === 0) return null;
        if (candidates.length === 1) return candidates[0];

        let msg = `Trovati ${candidates.length} utenti corrispondenti:\n\n`;
        candidates.forEach((c, idx) => {
            const uNameStr = c.username ? ` (@${c.username})` : '';
            msg += `${idx + 1}. ${c.name}${uNameStr} - ID: ${c.id}\n`;
        });
        msg += `\nInserisci il NUMERO dell'utente da ${actionTitle} (da 1 a ${candidates.length}):`;

        const choice = prompt(msg);
        if (!choice) return null;
        const choiceNum = parseInt(choice);
        if (isNaN(choiceNum) || choiceNum < 1 || choiceNum > candidates.length) {
            alert("Selezione annullata o non valida.");
            return null;
        }
        return candidates[choiceNum - 1];
    };

    const btnAddTester = document.getElementById('btnAdminAddCwgTester');
    if (btnAddTester) {
        btnAddTester.onclick = async () => {
            const inputVal = (document.getElementById('adminCwgTesterInput')?.value || "").trim();
            if (!inputVal) return alert("Inserisci l'ID Telegram, Alias o Username del Beta Tester da abilitare.");

            const candidates = await window.findAdminUserCandidates(inputVal);
            if (!candidates || candidates.length === 0) {
                return alert(`Nessun utente trovato per '${inputVal}'. Assicurati che l'utente sia entrato almeno una volta nel gioco.`);
            }

            const target = window.selectAdminCandidate(candidates, "abilitare come Beta Tester");
            if (!target) return;

            if (confirm(`Abilitare ${target.name} (ID: ${target.id}) come Beta Tester per Activity - CWG?`)) {
                db.ref(`appConfig/cwg_beta_users/${target.id}`).set(true).then(() => {
                    showToast(`✅ ${target.name} abilitato come Beta Tester!`);
                    if (document.getElementById('adminCwgTesterInput')) document.getElementById('adminCwgTesterInput').value = "";
                    window.loadAdminCwgTesterList();
                });
            }
        };
    }

    const btnRemoveTester = document.getElementById('btnAdminRemoveCwgTester');
    if (btnRemoveTester) {
        btnRemoveTester.onclick = async () => {
            const inputVal = (document.getElementById('adminCwgTesterInput')?.value || "").trim();
            if (!inputVal) return alert("Inserisci l'ID Telegram, Alias o Username del Beta Tester da rimuovere.");

            const candidates = await window.findAdminUserCandidates(inputVal);
            if (!candidates || candidates.length === 0) {
                return alert(`Nessun utente trovato per '${inputVal}'.`);
            }

            const target = window.selectAdminCandidate(candidates, "rimuovere dai Beta Tester");
            if (!target) return;

            if (confirm(`Rimuovere ${target.name} (ID: ${target.id}) dai Beta Tester?`)) {
                db.ref(`appConfig/cwg_beta_users/${target.id}`).remove().then(() => {
                    showToast(`Tester ${target.name} rimosso.`);
                    if (document.getElementById('adminCwgTesterInput')) document.getElementById('adminCwgTesterInput').value = "";
                    window.loadAdminCwgTesterList();
                });
            }
        };
    }

    // --- FUNZIONE ADMIN: RESET SFIDA GIORNALIERA UTENTE SPECIFICO ---
    window.adminResetDailyForUser = async function(targetUserId) {
        if (!targetUserId) {
            targetUserId = prompt("Inserisci l'ID Telegram dell'utente a cui sbloccare la Sfida Giornaliera:");
        }
        if (!targetUserId) return;

        const today = new Date().toISOString().split('T')[0];
        try {
            await Promise.all([
                db.ref(`users/${targetUserId}/daily_attempt`).remove(),
                db.ref(`leaderboard/daily_challenge/${today}/${targetUserId}`).remove()
            ]);
            if (typeof showToast === 'function') showToast(`🔄 Sfida Giornaliera sbloccata per l'utente ${targetUserId}!`);
            alert(`✓ Sfida Giornaliera di oggi sbloccata con successo per l'utente Telegram ID ${targetUserId}!`);
        } catch(err) {
            console.error("Admin Reset Daily Error:", err);
            alert("Errore sblocco admin: " + err.message);
        }
    };

    // --- CACHE IN MEMORIA UTENTI PER RICERCA ADMIN ISTANTANEA ---
    window._adminUsersListCache = null;
    window._adminUsersListCacheTs = 0;
    const ADMIN_USERS_CACHE_TTL = 60000; // 60 secondi di validità cache

    window.getAdminUsersListCached = async function(forceRefresh = false) {
        const now = Date.now();
        if (!forceRefresh && window._adminUsersListCache && (now - window._adminUsersListCacheTs < ADMIN_USERS_CACHE_TTL)) {
            return window._adminUsersListCache;
        }

        let candidatesMap = new Map();
        const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

        // Legge in parallelo solo i nodi ultra-leggeri (Presenza, Iscritti Corso, Classifiche, Attività del Giorno)
        // evitando il download del pesante nodo /users con tutti gli storici delle partite
        try {
            const [presenceSnap, courseSnap, callsignLbSnap, dailyActSnap] = await Promise.all([
                db.ref('presence').once('value').catch(() => null),
                db.ref('courseActiveEnrollments').once('value').catch(() => null),
                db.ref('leaderboard/callsign/global').limitToLast(100).once('value').catch(() => null),
                db.ref(`activity/daily/${todayStr}`).once('value').catch(() => null)
            ]);

            // 1. Dati da presenza online
            if (presenceSnap && presenceSnap.exists()) {
                for (const [id, uObj] of Object.entries(presenceSnap.val() || {})) {
                    if (!uObj) continue;
                    const uName = String(uObj.username || "").toLowerCase();
                    const aliasName = String(uObj.name || "").toLowerCase();
                    const callSign = String(uObj.activity_call || uObj.callsign || "").toLowerCase();
                    const displayName = uObj.name || uObj.username || (uName ? '@' + uName : id);
                    const userLevel = uObj.level || uObj.course?.current_lesson || uObj.course?.progress?.current_lesson || uObj.progression?.level || 1;

                    candidatesMap.set(id, {
                        id: id, idStr: String(id).toLowerCase(), name: displayName, aliasName: aliasName,
                        uName: uName, callSign: callSign, username: uObj.username || "", alias: uObj.name || "", level: userLevel
                    });
                }
            }

            // 2. Dati da iscritti al corso
            if (courseSnap && courseSnap.exists()) {
                for (const [id, uObj] of Object.entries(courseSnap.val() || {})) {
                    if (!uObj) continue;
                    const existing = candidatesMap.get(id);
                    const aliasName = String(uObj.name || existing?.aliasName || "").toLowerCase();
                    const displayName = uObj.name || existing?.name || id;
                    const userLevel = uObj.current_lesson || uObj.lesson || existing?.level || 1;

                    candidatesMap.set(id, {
                        id: id, idStr: String(id).toLowerCase(), name: displayName, aliasName: aliasName,
                        uName: existing?.uName || "", callSign: existing?.callSign || "",
                        username: existing?.username || "", alias: uObj.name || existing?.alias || "", level: userLevel
                    });
                }
            }

            // 3. Dati da classifica globale nominativi
            if (callsignLbSnap && callsignLbSnap.exists()) {
                for (const [id, uObj] of Object.entries(callsignLbSnap.val() || {})) {
                    if (!uObj) continue;
                    const existing = candidatesMap.get(id);
                    const aliasName = String(uObj.name || existing?.aliasName || "").toLowerCase();
                    const uName = String(uObj.username || existing?.uName || "").toLowerCase();
                    const displayName = uObj.name || existing?.name || (uName ? '@' + uName : id);
                    const userLevel = uObj.level || existing?.level || 1;

                    candidatesMap.set(id, {
                        id: id, idStr: String(id).toLowerCase(), name: displayName, aliasName: aliasName,
                        uName: uName, callSign: existing?.callSign || "",
                        username: uObj.username || existing?.username || "", alias: uObj.name || existing?.alias || "", level: userLevel
                    });
                }
            }

            // 4. Dati da attività giornaliera
            if (dailyActSnap && dailyActSnap.exists()) {
                for (const [id, uObj] of Object.entries(dailyActSnap.val() || {})) {
                    if (!uObj || typeof uObj !== 'object') continue;
                    const existing = candidatesMap.get(id);
                    const aliasName = String(uObj.name || existing?.aliasName || "").toLowerCase();
                    const displayName = uObj.name || existing?.name || id;

                    candidatesMap.set(id, {
                        id: id, idStr: String(id).toLowerCase(), name: displayName, aliasName: aliasName,
                        uName: existing?.uName || "", callSign: existing?.callSign || "",
                        username: existing?.username || "", alias: uObj.name || existing?.alias || "", level: existing?.level || 1
                    });
                }
            }
        } catch(e) {
            console.warn("Error fetching fast user list for admin cache:", e);
        }

        const userList = Array.from(candidatesMap.values());
        window._adminUsersListCache = userList;
        window._adminUsersListCacheTs = now;
        return userList;
    };

    // --- HELPER DI RICERCA UNIVERSALE UTENTI ADMIN ---
    window.findAdminUserCandidates = async function(inputVal) {
        if (!inputVal || !inputVal.trim()) return [];
        const cleanVal = inputVal.replace('@', '').trim().toLowerCase();

        const allUsers = await window.getAdminUsersListCached();
        const matches = [];

        for (const u of allUsers) {
            const matchesName = (u.aliasName && (u.aliasName === cleanVal || u.aliasName.includes(cleanVal)));
            const matchesUser = (u.uName && (u.uName === cleanVal || u.uName.includes(cleanVal)));
            const matchesCall = (u.callSign && (u.callSign === cleanVal || u.callSign.includes(cleanVal)));
            const matchesGeneric = (cleanVal.includes('giocat') || cleanVal.includes('anonim')) && (!u.aliasName || u.aliasName.includes('giocat') || u.aliasName.includes('anonim'));
            const matchesId = (u.idStr === cleanVal || u.idStr.includes(cleanVal));

            if (matchesName || matchesUser || matchesCall || matchesGeneric || matchesId) {
                matches.push(u);
            }
        }

        // Se non trova corrispondenze nella cache leggera e l'input è un ID o username specifico, tenta un lookup mirato e leggero solo sui campi essenziali (senza caricare lo storico!)
        if (matches.length === 0) {
            try {
                const targetUid = cleanVal;
                const [aliasSnap, nameSnap, usernameSnap, levelSnap, lessonSnap] = await Promise.all([
                    db.ref(`users/${targetUid}/alias`).once('value').catch(() => null),
                    db.ref(`users/${targetUid}/name`).once('value').catch(() => null),
                    db.ref(`users/${targetUid}/username`).once('value').catch(() => null),
                    db.ref(`users/${targetUid}/level`).once('value').catch(() => null),
                    db.ref(`users/${targetUid}/course/current_lesson`).once('value').catch(() => null)
                ]);

                if ((aliasSnap && aliasSnap.exists()) || (nameSnap && nameSnap.exists()) || (usernameSnap && usernameSnap.exists()) || (levelSnap && levelSnap.exists())) {
                    const aliasVal = aliasSnap?.val() || nameSnap?.val() || "";
                    const uNameVal = usernameSnap?.val() || "";
                    const levelVal = levelSnap?.val() || lessonSnap?.val() || 1;
                    const displayName = aliasVal || (uNameVal ? '@' + uNameVal : targetUid);

                    matches.push({
                        id: targetUid, idStr: targetUid.toLowerCase(), name: displayName,
                        username: uNameVal, alias: aliasVal, level: levelVal
                    });
                }
            } catch(e) {}
        }

        if (matches.length === 0 && !isNaN(inputVal.trim())) {
            const cleanId = inputVal.trim();
            matches.push({ id: cleanId, name: `Utente ID ${cleanId}`, username: "", alias: "", level: 1 });
        }

        return matches;
    };

    // --- BINDING AUTOCOMPLETE UNIVERSALE CAMPI ADMIN ---
    window.bindAdminInputAutocomplete = function(inputId, suggestionsId, selectedInfoId) {
        const inputEl = document.getElementById(inputId);
        const suggestionsEl = document.getElementById(suggestionsId);
        const selectedInfoEl = selectedInfoId ? document.getElementById(selectedInfoId) : null;

        if (!inputEl || inputEl.dataset.initialized) return;
        inputEl.dataset.initialized = "true";

        inputEl.addEventListener('focus', () => {
            window.getAdminUsersListCached().catch(() => {});
        });

        let searchTimer = null;
        inputEl.addEventListener('input', (e) => {
            clearTimeout(searchTimer);
            const val = e.target.value.trim();

            if (selectedInfoEl) selectedInfoEl.style.display = 'none';
            delete inputEl.dataset.selectedId;
            delete inputEl.dataset.selectedName;
            delete inputEl.dataset.selectedLevel;

            if (!val) {
                if (suggestionsEl) {
                    suggestionsEl.style.display = 'none';
                    suggestionsEl.innerHTML = '';
                }
                return;
            }

            searchTimer = setTimeout(async () => {
                if (typeof window.findAdminUserCandidates !== 'function') return;
                const candidates = await window.findAdminUserCandidates(val);

                if (!suggestionsEl) return;
                suggestionsEl.innerHTML = '';

                const safeVal = (typeof window.escapeHtml === 'function') ? window.escapeHtml(val) : String(val).replace(/</g, "&lt;").replace(/>/g, "&gt;");

                if (candidates.length === 0) {
                    suggestionsEl.innerHTML = `<div style="font-size:0.8em; color:#ff9800; padding:6px; text-align:center;">⚠️ Nessun utente trovato per '${safeVal}'</div>`;
                    suggestionsEl.style.display = 'block';
                    return;
                }

                candidates.forEach(c => {
                    const item = document.createElement('div');
                    item.style.cssText = "padding:6px 8px; cursor:pointer; border-bottom:1px solid rgba(255,255,255,0.08); text-align:left; transition:background 0.2s;";
                    item.onmouseenter = () => item.style.background = 'rgba(149, 117, 205, 0.25)';
                    item.onmouseleave = () => item.style.background = 'transparent';

                    const safeName = (typeof window.escapeHtml === 'function') ? window.escapeHtml(c.name || '') : String(c.name || '');
                    const safeUsername = (typeof window.escapeHtml === 'function') ? window.escapeHtml(c.username || '') : String(c.username || '');
                    const safeId = (typeof window.escapeHtml === 'function') ? window.escapeHtml(c.id || '') : String(c.id || '');
                    const safeLevel = (typeof window.escapeHtml === 'function') ? window.escapeHtml(c.level || 1) : String(c.level || 1);

                    const uNameStr = safeUsername ? ` <span style="color:#9575cd;">(@${safeUsername})</span>` : '';
                    const lvlStr = `<span style="font-size:0.75em; color:var(--hint-color); float:right;">Lv: ${safeLevel}</span>`;

                    item.innerHTML = `<div><b style="color:#fff;">${safeName}</b>${uNameStr}${lvlStr}</div><div style="font-size:0.72em; opacity:0.6; color:#aaa;">ID: ${safeId}</div>`;

                    item.onclick = () => {
                        inputEl.value = c.username ? `@${c.username}` : (c.alias || c.name || c.id);
                        inputEl.dataset.selectedId = c.id;
                        inputEl.dataset.selectedName = c.name;
                        inputEl.dataset.selectedLevel = c.level || 1;

                        suggestionsEl.style.display = 'none';
                        if (selectedInfoEl) {
                            selectedInfoEl.innerHTML = `✅ Selezionato: <b>${safeName}</b> ${uNameStr} (ID: ${safeId})`;
                            selectedInfoEl.style.display = 'block';
                        }
                    };
                    suggestionsEl.appendChild(item);
                });
                suggestionsEl.style.display = 'block';
            }, 80);
        });

        document.addEventListener('click', (e) => {
            if (suggestionsEl && !inputEl.contains(e.target) && !suggestionsEl.contains(e.target)) {
                suggestionsEl.style.display = 'none';
            }
        });
    };

    window.initAdminUserLevelSearch = function() {
        window.bindAdminInputAutocomplete('adminLevelUserInput', 'adminLevelUserSuggestions', 'adminLevelSelectedInfo');
        window.bindAdminInputAutocomplete('adminCwgTesterInput', 'adminTesterUserSuggestions', 'adminTesterSelectedInfo');
        window.bindAdminInputAutocomplete('adminResetUserInput', 'adminResetUserSuggestions', 'adminResetSelectedInfo');
        window.bindAdminInputAutocomplete('adminDeleteUserInput', 'adminDeleteUserSuggestions', 'adminDeleteSelectedInfo');
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.initAdminUserLevelSearch());
    } else {
        setTimeout(() => window.initAdminUserLevelSearch(), 300);
    }

    // --- FUNZIONE ADMIN: ELIMINAZIONE UTENTE PER NOME / ALIAS ---
    window.adminDeleteUserByName = async function(inputVal) {
        if (!inputVal || inputVal.trim() === "") {
            alert("Inserisci il Nome, Alias o Username dell'utente da eliminare.");
            return;
        }

        try {
            // Garantisce il mapping di sicurezza Admin prima di qualsiasi rimozione
            if (firebase.auth().currentUser && window.myId) {
                await db.ref(`uid_mapping/${firebase.auth().currentUser.uid}`).set(window.myId).catch(() => {});
            }

            if (typeof showToast === 'function') showToast("Ricerca utenti nel database...");
            const candidates = await window.findAdminUserCandidates(inputVal);

            if (candidates.length === 0) {
                alert(`❌ Impossibile trovare l'utente per '${inputVal}'. Verifica la scrittura o inserisci direttamente l'ID Telegram.`);
                return;
            }

            let selectedUser = candidates[0];
            if (candidates.length > 1) {
                const listTxt = candidates.map((c, idx) => `${idx + 1}) ${c.name} (ID: ${c.id})`).join('\n');
                const selIdx = prompt(`Trovati ${candidates.length} utenti corrispondenti per '${inputVal}':\n\n${listTxt}\n\nInserisci il numero dell'utente da eliminare (1-${candidates.length}):`);
                const parsedIdx = parseInt(selIdx) - 1;
                if (!isNaN(parsedIdx) && candidates[parsedIdx]) {
                    selectedUser = candidates[parsedIdx];
                } else {
                    return; // Annullato o selezione non valida
                }
            }

            const targetId = selectedUser.id;
            const targetName = selectedUser.name;
            const targetUsername = selectedUser.username;

            // FINESTRA DI CONFERMA SICUREZZA ADMIN
            const userDetailsText = `⚠️ CONFERMA ELIMINAZIONE UTENTE (ADMIN)\n\nUtente Trovato:\n👤 Nome / Alias: ${targetName}\n🆔 Telegram ID: ${targetId}\n${targetUsername ? '💬 Username: @' + targetUsername + '\n' : ''}\nSei assolutamente sicuro di voler ELIMINARE DEFINITIVAMENTE tutti i dati, classifiche, storico e profilo di questo utente?`;

            if (!confirm(userDetailsText)) return;
            if (!confirm(`🛑 CONFERMA FINALE: Eliminare l'utente '${targetName}' (ID: ${targetId})? L'operazione NON può essere annullata.`)) return;

            if (typeof showToast === 'function') showToast("Eliminazione dati utente in corso...");

            const safeRemove = (ref) => ref.remove().catch(e => console.warn("Safe remove note:", e));

            // 1. Pulizia Classifiche e Leaderboard (Mirata per ID)
            const categories = ['standard', 'standard_plus', 'code_groups', 'chars', 'quiz', 'pingpong'];
            const wordCounts = ['10', '20', '30', '50'];
            for (const cat of categories) {
                for (const wc of wordCounts) {
                    safeRemove(db.ref(`leaderboard/${cat}/single_${wc}/${targetId}`));
                }
            }
            safeRemove(db.ref(`leaderboard/callsign/global/${targetId}`));
            safeRemove(db.ref(`leaderboard/arcade/all/${targetId}`));
            safeRemove(db.ref(`leaderboard/arcade/memory_cw/${targetId}`));
            safeRemove(db.ref(`leaderboard/la_torre/all/${targetId}`));

            // 2. Pulizia Nodi Utente
            await Promise.all([
                safeRemove(db.ref(`users/${targetId}`)),
                safeRemove(db.ref(`presence/${targetId}`)),
                safeRemove(db.ref(`courseActiveEnrollments/${targetId}`)),
                safeRemove(db.ref(`invites/${targetId}`)),
                safeRemove(db.ref(`invite_accepted/${targetId}`))
            ]);

            // 3. Pulizia Richieste Tutor
            try {
                const tutorReqSnap = await db.ref('tutorRequests').once('value');
                if (tutorReqSnap.exists()) {
                    tutorReqSnap.forEach(child => {
                        if (child.val() && child.val().uid === targetId) safeRemove(child.ref);
                    });
                }
            } catch(e) {}

            if (typeof showToast === 'function') showToast(`✅ Utente '${targetName}' (ID: ${targetId}) eliminato con successo!`);
            alert(`✅ Utente '${targetName}' (ID: ${targetId}) rimosso definitivamente dal database!`);

            // Pulisce la cache locale delle presenze e forza il refresh dell'elenco utenti
            if (typeof window.removeUserListItem === 'function') window.removeUserListItem(targetId);
            if (typeof window.refreshOnlineUsersList === 'function') window.refreshOnlineUsersList();

            const inputEl = document.getElementById('adminDeleteUserInput');
            if (inputEl) inputEl.value = "";

        } catch(err) {
            console.error("Admin Delete User Error:", err);
            alert("Errore eliminazione utente: " + err.message);
        }
    };

    window.adminBanUserByName = async function(inputVal) {
        if (!inputVal || inputVal.trim() === "") {
            alert("Inserisci il Nome, Alias o Username dell'utente da bloccare.");
            return;
        }

        try {
            // Garantisce il mapping di sicurezza Admin prima di qualsiasi blocco
            if (firebase.auth().currentUser && window.myId) {
                await db.ref(`uid_mapping/${firebase.auth().currentUser.uid}`).set(window.myId).catch(() => {});
            }

            if (typeof showToast === 'function') showToast("Ricerca utenti per blocco...");
            const candidates = await window.findAdminUserCandidates(inputVal);

            if (candidates.length === 0) {
                alert(`❌ Impossibile trovare l'utente per '${inputVal}'. Verifica la scrittura o inserisci direttamente l'ID Telegram.`);
                return;
            }

            let selectedUser = candidates[0];
            if (candidates.length > 1) {
                const listTxt = candidates.map((c, idx) => `${idx + 1}) ${c.name} (ID: ${c.id})`).join('\n');
                const selIdx = prompt(`Trovati ${candidates.length} utenti corrispondenti per '${inputVal}':\n\n${listTxt}\n\nInserisci il numero dell'utente da BLOCCARE (1-${candidates.length}):`);
                const parsedIdx = parseInt(selIdx) - 1;
                if (!isNaN(parsedIdx) && candidates[parsedIdx]) {
                    selectedUser = candidates[parsedIdx];
                } else {
                    return; // Annullato o selezione non valida
                }
            }

            const targetId = selectedUser.id;
            const targetName = selectedUser.name;

            const confirmText = `⛔ CONFERMA BLOCCO PERMANENTE UTENTE (BAN ADMIN)\n\nUtente Trovato:\n👤 Nome / Alias: ${targetName}\n🆔 Telegram ID: ${targetId}\n\nVuoi inserire questo ID nella BLACKLIST PERMANENTE ed eliminare i suoi dati? L'utente non potrà mai più accedere al gioco.`;
            if (!confirm(confirmText)) return;

            // 1. Salva in Blacklist Permanente su Firebase (Sia su appConfig che su bannedUsers root) ed elimina la presenza
            try {
                const banUpdates = {};
                banUpdates[`appConfig/bannedUsers/${targetId}`] = true;
                banUpdates[`bannedUsers/${targetId}`] = true;
                banUpdates[`presence/${targetId}`] = null;

                await db.ref().update(banUpdates);
            } catch(bErr) {
                console.warn("Atomic Ban write note, running fallback:", bErr);
                await Promise.all([
                    db.ref(`appConfig/bannedUsers/${targetId}`).set(true).catch(() => {}),
                    db.ref(`bannedUsers/${targetId}`).set(true).catch(() => {}),
                    db.ref(`presence/${targetId}`).remove().catch(() => {})
                ]);
            }

            // 2. Pulisce la cache locale delle presenze
            if (window.onlineUsersCache) delete window.onlineUsersCache[targetId];
            if (typeof window.removeUserListItem === 'function') window.removeUserListItem(targetId);
            if (typeof window.refreshOnlineUsersList === 'function') window.refreshOnlineUsersList();

            // 3. Elimina i suoi dati e profilo
            if (typeof window.adminDeleteUserByName === 'function') {
                await window.adminDeleteUserByName(targetId);
            }

            alert(`⛔ Utente '${targetName}' (ID: ${targetId}) BLOCCATO permanentemente e rimosso dal gioco!`);

        } catch(e) {
            console.error("Admin Ban Error:", e);
            alert("Errore blocco utente: " + e.message);
        }
    };

    // --- FUNZIONE ADMIN: PULIZIA AUTOMATICA UTENTI INCOMPLETI FANTASMA ---
    window.adminCleanupIncompleteUsers = async function() {
        if (!confirm("🧹 PULIZIA DATABASE UTENTI INCOMPLETI\n\nVuoi avviare la scansione per trovare e rimuovere tutti gli utenti fantasma che NON hanno completato l'inserimento dell'Alias e NON hanno mai giocato partite?")) return;

        try {
            if (typeof showToast === 'function') showToast("Scansione utenti incompleti in corso...");

            // Garantisce il mapping di sicurezza Admin prima di qualsiasi pulizia
            if (firebase.auth().currentUser && window.myId) {
                await db.ref(`uid_mapping/${firebase.auth().currentUser.uid}`).set(window.myId).catch(() => {});
            }

            // Scarica sia la mappa utenti che la mappa presenze per il confronto reale
            const [usersSnap, presenceSnap] = await Promise.all([
                db.ref('users').once('value').catch(() => null),
                db.ref('presence').once('value').catch(() => null)
            ]);

            const usersData = (usersSnap && usersSnap.exists()) ? usersSnap.val() : {};
            const presenceData = (presenceSnap && presenceSnap.exists()) ? presenceSnap.val() : {};

            let incompleteIds = new Set();

            // 1. Controlla profili in users (Ispetta sia l'Alias che la presenza di attività reale)
            for (const [id, userObj] of Object.entries(usersData)) {
                if (!userObj || id === window.myId) continue;

                const hasValidAlias = userObj.alias && !userObj.alias.startsWith("Giocatore") && userObj.alias !== "Operatore";
                const hasValidCall = userObj.activity_call && String(userObj.activity_call).trim().length >= 2;
                const hasValidUsername = userObj.username && String(userObj.username).trim().length >= 2;
                const hasValidName = userObj.name && !userObj.name.startsWith("Giocatore") && userObj.name !== "Operatore";

                const isGenericName = !hasValidAlias && !hasValidCall && !hasValidUsername && !hasValidName;
                const hasNoHistory = !userObj.history || Object.keys(userObj.history).length === 0;
                const hasNoScore = !userObj.score || userObj.score === 0;
                const hasNoCourse = !userObj.course || (!userObj.course.active_plan && (!userObj.course.completedLessons || userObj.course.completedLessons.length === 0));

                // E' un fantasma SOLO SE NON HA ALIAS/CALL/USERNAME E NON HA MAI GIOCATO/STUDIATO!
                if (isGenericName && hasNoHistory && hasNoScore && hasNoCourse) {
                    incompleteIds.add(id);
                }
            }

            // 2. Controlla presenze orfane in presence (Solo se l'ID non esiste del tutto in users o non ha profilo)
            for (const [id, pObj] of Object.entries(presenceData)) {
                if (!pObj || id === window.myId) continue;
                const userProfile = usersData[id];

                if (!userProfile) {
                    const pName = pObj.name || pObj.alias || "";
                    const isPGeneric = !pName || pName.startsWith("Giocatore") || pName === "Operatore" || pName === "Anonimo";
                    if (isPGeneric) {
                        incompleteIds.add(id);
                    }
                }
            }

            const targetIds = Array.from(incompleteIds);

            if (targetIds.length === 0) {
                alert("✨ Nessun utente fantasma/incompleto trovato nel database! Il database è già pulito.");
                return;
            }

            const confirmMsg = `🧹 RILEVATI ${targetIds.length} UTENTI FANTASMA INCOMPLETI (Senza Alias e con 0 Partite):\n\n` +
                targetIds.slice(0, 10).map(id => `• ID: ${id}`).join('\n') +
                (targetIds.length > 10 ? `\n... ed altri ${targetIds.length - 10} utenti` : "") +
                `\n\nVuoi ELIMINARE DEFINITIVAMENTE dal database queste ${targetIds.length} schede fantasma?`;

            if (!confirm(confirmMsg)) return;

            if (typeof showToast === 'function') showToast(`Rimozione di ${targetIds.length} profili in corso...`);

            for (const targetId of targetIds) {
                const atomicDelete = {};
                atomicDelete[`users/${targetId}`] = null;
                atomicDelete[`presence/${targetId}`] = null;
                atomicDelete[`courseActiveEnrollments/${targetId}`] = null;

                try {
                    await db.ref().update(atomicDelete);
                } catch(e) {
                    await Promise.all([
                        db.ref(`users/${targetId}`).remove().catch(() => {}),
                        db.ref(`presence/${targetId}`).remove().catch(() => {}),
                        db.ref(`courseActiveEnrollments/${targetId}`).remove().catch(() => {})
                    ]);
                }

                if (window.onlineUsersCache) delete window.onlineUsersCache[targetId];
                if (typeof window.removeUserListItem === 'function') window.removeUserListItem(targetId);
            }

            if (typeof window.refreshOnlineUsersList === 'function') window.refreshOnlineUsersList();

            alert(`✅ Pulizia completata! Rimosse ${targetIds.length} schede utente incomplete dal database.`);
            if (typeof showToast === 'function') showToast(`✅ Rimosse ${targetIds.length} schede utente fantasma.`);

        } catch(err) {
            console.error("Admin Cleanup Error:", err);
            alert("Errore durante la pulizia: " + err.message);
        }
    };

    // --- TASTO DEV: RESET SFIDA GIORNALIERA PERSONALE ---
    if (els.btnDevResetDaily) {
        els.btnDevResetDaily.onclick = async () => {
            if (!confirm("Sei lo Sviluppatore. Vuoi resettare la tua sfida di oggi?")) return;
            const today = new Date().toISOString().split('T')[0];

            try {
                // 1. Rimuove dalla classifica
                await db.ref(`leaderboard/daily_challenge/${today}/${myId}`).remove();

                // 2. Rimuove dallo storico
                const hSnap = await db.ref(`users/${myId}/history`).orderByChild('mode').equalTo('daily_challenge').once('value');
                hSnap.forEach(s => {
                    const val = s.val();
                    if (val && val.date && new Date(val.date).toISOString().split('T')[0] === today) {
                        s.ref.remove();
                    }
                });

                // 3. Pulisce cache locale
                localStorage.removeItem(STORAGE_DAILY_STATUS_KEY);

                showToast("Sfida resettata! Ricarica l'app.");
                setTimeout(() => location.reload(), 1000);
            } catch(e) { alert("Errore: " + e.message); }
        };
    }
};

window.updateAdminBadge = async function() {
    const badge = document.getElementById('bugsBadge');
    if (!db) return;

    let unreadBugsCount = 0;
    let pendingTutorRequestsCount = 0;

    const lastSeenBugTs = parseInt(localStorage.getItem('cw_last_bug_ts') || 0);

    // 1. Lettura Bug Reports (Solo se Admin)
    try {
        if (window.isAdmin) {
            const bugsSnap = await db.ref('bugReports').once('value');
            if (bugsSnap && bugsSnap.exists()) {
                bugsSnap.forEach(c => {
                    if (c.val() && c.val().ts > lastSeenBugTs) unreadBugsCount++;
                });
            }
        }
    } catch(e) {}

    // 2. Lettura Richieste Tutor (Accessibile ai Tutor/Admin)
    try {
        const tutorSnap = await db.ref('tutorRequests').once('value');
        if (tutorSnap && tutorSnap.exists()) {
            const requests = tutorSnap.val() || {};
            Object.values(requests).forEach(req => {
                if (req) {
                    if (!req.tutorId || req.tutorId === window.myId || window.isAdmin) {
                        pendingTutorRequestsCount++;
                    }
                }
            });
        }
    } catch(e) {}

    const totalBadgeCount = unreadBugsCount + pendingTutorRequestsCount;

    if (badge) {
        if (totalBadgeCount > 0) {
            badge.textContent = totalBadgeCount;
            badge.style.display = 'flex';
            badge.classList.add('badge-active');
        } else {
            badge.style.display = 'none';
            badge.classList.remove('badge-active');
        }
    }
};

window.loadAdminBugs = function() {
    const list = document.getElementById('adminBugList');
    if (!list) return;

    localStorage.setItem('cw_last_bug_ts', Date.now());
    window.updateAdminBadge();

    list.innerHTML = "Caricamento...";
    db.ref('bugReports').once('value', snap => {
        list.innerHTML = "";
        if (!snap.exists()) { list.innerHTML = "Nessuna segnalazione."; return; }
        snap.forEach(child => {
            const bug = child.val();
            const item = document.createElement('div');
            item.style.padding = "8px";
            item.style.borderBottom = "1px solid var(--hint-color)";

            // Header: Utente
            const header = document.createElement('div');
            header.style.color = "var(--link-color)";
            header.style.fontWeight = "bold";
            header.textContent = `👤 ${bug.from || "Anonimo"} (@${bug.username || "N/A"})`;

            // Data
            const dateDiv = document.createElement('div');
            dateDiv.style.fontSize = "0.7em";
            dateDiv.style.color = "var(--hint-color)";
            dateDiv.textContent = bug.date || "";

            // Messaggio
            const msgDiv = document.createElement('div');
            msgDiv.style.marginTop = "4px";
            msgDiv.style.whiteSpace = "pre-wrap";
            msgDiv.textContent = bug.msg || "";

            // Area Bottoni
            const btnArea = document.createElement('div');
            btnArea.style.display = "flex";
            btnArea.style.gap = "8px";
            btnArea.style.marginTop = "5px";

            // Tasto Rispondi
            const replyBtn = document.createElement('button');
            replyBtn.style.cssText = "flex:1; font-size:0.7em; background:var(--link-color); color:white; border:none; border-radius:4px; padding:6px; cursor:pointer;";
            replyBtn.textContent = "Rispondi";
            replyBtn.onclick = () => window.openBugReply(child.key, bug.fromId, bug.msg);

            // Tasto Elimina
            const delBtn = document.createElement('button');
            delBtn.style.cssText = "flex:1; font-size:0.7em; background:#d32f2f; color:white; border:none; border-radius:4px; padding:6px; cursor:pointer;";
            delBtn.textContent = "Elimina";
            delBtn.onclick = () => {
                if (confirm('Eliminare definitivamente questa segnalazione?')) {
                    db.ref(`bugReports/${child.key}`).remove().then(() => {
                        item.remove();
                        showToast('Eliminato');
                        window.updateAdminBadge();
                    }).catch(e => {
                        console.error("Delete Error:", e);
                        alert("Errore permessi Firebase: " + e.message);
                    });
                }
            };

            item.appendChild(header);
            item.appendChild(dateDiv);
            item.appendChild(msgDiv);
            btnArea.appendChild(replyBtn);
            btnArea.appendChild(delBtn);
            item.appendChild(btnArea);
            list.prepend(item);
        });
    });
};

window.openBugReply = function(bugKey, userId, originalMsg) {
    if (!userId) return alert("Impossibile rispondere: ID utente mancante.");
    const replyText = prompt(`Invia feedback per: "${originalMsg.substring(0, 30)}..."\n\nScrivi la tua risposta:`);
    if (!replyText || replyText.trim() === "") return;

    const feedbackData = {
        reply: replyText.trim(),
        originalMsg: originalMsg,
        ts: firebase.database.ServerValue.TIMESTAMP,
        date: new Date().toLocaleString('it-IT')
    };

    const performUpload = (attempts = 0) => {
        db.ref(`users/${userId}/bugFeedback`).push(feedbackData).then(() => {
            showToast("Risposta inviata!");
            // Se inviato, rimuoviamo il bug dalla lista admin
            db.ref(`bugReports/${bugKey}`).remove().catch(() => {});
        }).catch(e => {
            console.error(`Errore invio bugFeedback (Tentativo ${attempts}):`, e);
            if (attempts < 1) {
                console.log("Riprovo l'invio tra 1 secondo...");
                setTimeout(() => performUpload(attempts + 1), 1000);
            } else {
                alert("Errore permessi Firebase: " + e.message + "\n\nSuggerimento: Se il messaggio è molto lungo, prova a dividerlo in due invii.");
            }
        });
    };

    performUpload();
};

window.checkBugFeedback = function() {
    if (!myId) return;
    db.ref(`users/${myId}/bugFeedback`).once('value', snap => {
        if (!snap.exists()) return;

        snap.forEach(child => {
            const feedback = child.val();
            const modal = document.getElementById('bugFeedbackModal');
            const origMsg = document.getElementById('feedbackOriginalMsg');
            const replyText = document.getElementById('feedbackReplyText');
            const closeBtn = document.getElementById('btnCloseFeedbackModal');

            if (modal && origMsg && replyText && closeBtn) {
                origMsg.textContent = `"${feedback.originalMsg}"`;
                replyText.textContent = feedback.reply;

                setTimeout(() => {
                    modal.style.display = 'flex';
                }, 2000);

                closeBtn.onclick = () => {
                    modal.style.display = 'none';
                    db.ref(`users/${myId}/bugFeedback/${child.key}`).remove();
                };
            }
        });
    });
};

window.loadAdminTutorRequests = function() {
    const list = document.getElementById('adminBugList');
    if (!list) return;
    list.innerHTML = "<p style='text-align:center; padding:10px; color:var(--hint-color);'>Caricamento richieste...</p>";

    db.ref('tutorRequests').once('value', snap => {
        list.innerHTML = "";
        if (!snap.exists()) {
            list.innerHTML = "<p style='text-align:center; padding:10px; color:var(--hint-color);'>Nessuna richiesta pendente.</p>";
            return;
        }

        let count = 0;
        snap.forEach(child => {
            const req = child.val();
            if (!req) return;

            const isStudentReq = (req.type === 'student_assignment' || !!req.tutorId);
            const isForMe = (req.tutorId === window.myId) || (!req.tutorId && window.isAdmin) || window.isAdmin;

            if (!isForMe) return;

            count++;
            const item = document.createElement('div');
            item.style.padding = "10px";
            item.style.borderBottom = "1px solid #673ab7";
            item.style.background = "rgba(103, 58, 183, 0.05)";
            item.style.marginBottom = "6px";
            item.style.borderRadius = "8px";

            const title = document.createElement('div');
            title.style.fontWeight = "bold";
            title.style.color = "#9575cd";
            title.textContent = isStudentReq ? `🎓 Scelta Tutor da: ${req.name || "Anonimo"}` : `🎓 Richiesta Ruolo Tutor: ${req.name || "Anonimo"}`;

            const info = document.createElement('div');
            info.style.fontSize = "0.75em";
            info.style.color = "var(--hint-color)";
            info.textContent = isStudentReq
                ? `L'operatore ${req.name || "Corsista"} (@${req.username || "N/A"}) ti ha scelto come Tutor per il Corso CW.`
                : `ID: ${req.uid || ""} | @${req.username || "N/A"}`;

            const btnArea = document.createElement('div');
            btnArea.style.display = "flex";
            btnArea.style.gap = "10px";
            btnArea.style.marginTop = "8px";

            const approveBtn = document.createElement('button');
            approveBtn.style.cssText = "flex:1; background:#4caf50; color:white; border:none; border-radius:4px; padding:6px; cursor:pointer; font-size:0.8em; font-weight:bold;";
            approveBtn.textContent = isStudentReq ? "ACCETTA CORSISTA ✅" : "APPROVA TUTOR ✅";

            approveBtn.onclick = () => {
                if (isStudentReq) {
                    window.acceptStudentAssignment(child.key, req.uid, req.name, req.tutorId);
                } else {
                    window.approveTutor(child.key, req.uid, req.name);
                }
            };

            const rejectBtn = document.createElement('button');
            rejectBtn.style.cssText = "flex:1; background:#d32f2f; color:white; border:none; border-radius:4px; padding:6px; cursor:pointer; font-size:0.8em; font-weight:bold;";
            rejectBtn.textContent = "RIFIUTA ❌";
            rejectBtn.onclick = () => {
                if (confirm('Rifiutare questa richiesta?')) {
                    db.ref(`tutorRequests/${child.key}`).remove().then(() => {
                        window.updateAdminBadge();
                        item.remove();
                        if (list.children.length === 0) list.innerHTML = "<p style='text-align:center; padding:10px; color:var(--hint-color);'>Nessuna richiesta pendente.</p>";
                    });
                }
            };

            btnArea.appendChild(approveBtn);
            btnArea.appendChild(rejectBtn);
            item.appendChild(title);
            item.appendChild(info);
            item.appendChild(btnArea);
            list.prepend(item);
        });

        if (count === 0) {
            list.innerHTML = "<p style='text-align:center; padding:10px; color:var(--hint-color);'>Nessuna richiesta pendente per te.</p>";
        }
    });
};

window.acceptStudentAssignment = function(reqId, studentUid, studentName, tutorId) {
    if (!confirm(`Accettare ${studentName} come tuo corsista?`)) return;

    db.ref(`users/${studentUid}/course`).update({
        tutor_id: window.myId
    }).then(() => {
        db.ref(`tutorRequests/${reqId}`).remove();
        showToast(`✅ Corsista ${studentName} assegnato a te!`);

        if (typeof sendPushNotification === 'function') {
            const notifMsg = `🎓 Il Tutor ${window.myName} ha accettato la tua richiesta! Ora sei seguito direttamente.`;
            sendPushNotification(studentUid, notifMsg);
        }

        window.updateAdminBadge();
        window.loadAdminTutorRequests();
    }).catch(e => {
        showToast("Errore durante l'assegnazione.");
    });
};

window.approveTutor = function(reqId, uid, name) {
    if (!confirm(`Approvare ${name} come TUTOR?`)) return;

    // 1. Imposta ruolo nell'utente
    db.ref(`users/${uid}/course`).update({
        role: 'tutor',
        active_plan: true,
        enrolledAt: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        // 2. Registra nell'elenco globale iscritti (per visibilità tutor)
        db.ref(`courseActiveEnrollments/${uid}`).set({
            name: name,
            role: 'tutor',
            ts: firebase.database.ServerValue.TIMESTAMP
        });
        // 3. Rimuovi la richiesta
        db.ref(`tutorRequests/${reqId}`).remove();
        showToast(`Operatore ${name} approvato come Tutor!`);
        document.getElementById('btnReadTutorRequests').click(); // Refresh
    }).catch(e => {
        showToast("Errore durante l'approvazione.");
    });
};

// --- SFIDA GIORNALIERA ---
if (els.btnPlayDailyNow) {
    els.btnPlayDailyNow.onclick = async () => {
        if (els.dailyChallengeModal) els.dailyChallengeModal.style.display = 'none';

        const today = window.getLocalDateString();

        // CONTROLLO MULTI-DISPOSITIVO / SCHEDA IN TEMPO REALE SU FIREBASE
        if (db && window.myId) {
            try {
                const attSnap = await db.ref(`users/${window.myId}/daily_challenge_attempt/${today}`).once('value');
                if (attSnap.exists() && attSnap.val() && (attSnap.val().played || attSnap.val().completed)) {
                    return alert("🏆 Hai già avviato o completato la Sfida Giornaliera di oggi sul tuo account (da un altro dispositivo o scheda del browser)!");
                }
            } catch(e) {}
        }

        // Reset preventivo per evitare conflitti con altre modalità (es. corso)
        window.resetGameState();

        window.currentMode = 'daily_challenge';
        window.isSinglePlayer = true;
        currentWpm = baseWpm = 15;
        requestedWordCount = 100;
        window.requestedWordCount = 100;

        // USA ID UNIVOCO ANCHE PER LA SFIDA GIORNALIERA (Pre-carica fino a 100 parole giornaliere)
        roomCode = "DAILY_" + window.myId;
        gameWords = window.getDailyWords(100);
        window.currentTone = currentTone = (typeof window.getUserPreferredTone === 'function') ? window.getUserPreferredTone() : 600;

        const startDaily = () => {
            // SEGNIAMO IL TENTATIVO IMMEDIATAMENTE PER EVITARE REPLAY IN CASO DI ABBANDONO/RELOAD
            let today = window.getLocalDateString();
            db.ref(`users/${myId}/daily_attempt`).set(today);
            localStorage.setItem(STORAGE_DAILY_STATUS_KEY, today);

            const dailyData = {
                status: 'countdown',
                type: 'single',
                mode: window.currentMode,
                wpm: currentWpm,
                tone: currentTone,
                wordCount: requestedWordCount,
                createdAt: firebase.database.ServerValue.TIMESTAMP,
                hostId: myId,
                fixedSpeed: false,
                easyMode: false,
                game_words: gameWords // Inseriamo le parole atomicamente
            };

            db.ref('rooms/' + roomCode).set(dailyData).then(() => {
                window.joinRoomLogic?.(false);
            })
            .catch(err => {
                console.error("Daily Challenge Start Error:", err);
                showToast("Errore avvio sfida. Riprova tra un istante.");
            });
        };

        // Per utenti nuovi, diamo un piccolo margine extra per la propagazione dei permessi Firebase
        if (window.isNewUserWaitingWelcome === false) {
            setTimeout(startDaily, 800);
        } else {
            startDaily();
        }
    };
}
if (els.btnShareDaily) {
    els.btnShareDaily.onclick = () => {
        let modeTitle = "Partita Morse";
        if (currentMode === 'daily_challenge') modeTitle = "Sfida Giornaliera";
        else if (currentMode === 'tri_daily') modeTitle = "Sfida Tripla";
        else if (currentMode === 'weekly_callsign') {
            const dayNames = { 0: "Domenica", 1: "Lunedì", 2: "Martedì", 3: "Mercoledì", 4: "Giovedì", 5: "Venerdì", 6: "Sabato" };
            const enabledDay = window.weeklyCallsignSettingsCache?.enabledDay !== undefined ? parseInt(window.weeklyCallsignSettingsCache.enabledDay) : 1;
            const dayName = dayNames[enabledDay] || "Lunedì";
            modeTitle = `Sfida del ${dayName} (Nominativi)`;
        } else if (currentMode === 'standard_plus') modeTitle = "Parole +";
        else if (currentMode === 'callsign') modeTitle = "Nominativi (CW Freak)";
        else if (currentMode === 'la_torre') modeTitle = "La Torre (Scalata)";

        const text = `🏆 Ho completato la ${modeTitle} su Sfida Telegrafia!\n🎯 Punti: ${totalScore} pt 🚀 WPM max: ${peakWpm} WPM\nProva anche tu: @${BOT_USERNAME}`;
        const url = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${BOT_USERNAME}`)}&text=${encodeURIComponent(text)}`;
        try {
            if (tg && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
        } catch(e) {
            window.open(url, '_blank');
        }
    };
}

if (els.btnPlayDailyLater) els.btnPlayDailyLater.onclick = () => {
    sessionStorage.setItem("cwgame_daily_later_session", "true");
    if(els.dailyChallengeModal) els.dailyChallengeModal.style.display = 'none';
    if (typeof window.checkTodayStartupModals === 'function') window.checkTodayStartupModals(true);
};
if (els.btnDeclineDaily) els.btnDeclineDaily.onclick = () => {
    const d = new Date();
    const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem(STORAGE_DAILY_STATUS_KEY, todayStr);
    db.ref(`users/${myId}/daily_attempt`).set(todayStr);
    if(els.dailyChallengeModal) els.dailyChallengeModal.style.display = 'none';
    if (typeof window.checkTodayStartupModals === 'function') window.checkTodayStartupModals(true);
};

window.allowReplayDailyChallenge = function() {
    localStorage.removeItem(STORAGE_DAILY_STATUS_KEY);

    const resetAndOpenModal = () => {
        showToast("🔄 Sfida Giornaliera riattivata! Buona fortuna...");
        if (els.leaderboardScreen) els.leaderboardScreen.classList.remove('active-screen');
        if (typeof window.loadDailyYesterdayPodium === 'function') window.loadDailyYesterdayPodium();
        const modal = document.getElementById('dailyChallengeModal');
        if (modal) modal.style.display = 'flex';
    };

    if (typeof db !== 'undefined' && db && window.myId) {
        db.ref(`users/${window.myId}/daily_attempt`).remove()
            .then(resetAndOpenModal)
            .catch(err => {
                console.warn("Replay Daily Attempt Remove Error:", err);
                resetAndOpenModal();
            });
    } else {
        resetAndOpenModal();
    }
};

window.reopenDailyChallenge = function() {
    localStorage.removeItem("cwgame_daily_later");
    if (!db || !window.myId) {
        showToast("⚠️ Connessione in corso, riprova tra poco.");
        return;
    }

    const today = window.getLocalDateString();

    Promise.all([
        db.ref(`users/${window.myId}/history`).limitToLast(50).once('value'),
        db.ref(`users/${window.myId}/daily_challenge_attempt/${today}`).once('value')
    ]).then(([historySnap, attemptSnap]) => {
        const history = historySnap.val() || {};
        let playedAndScoredToday = false;

        Object.values(history).forEach(m => {
            if (m && m.mode === 'daily_challenge' && m.date) {
                const mDate = window.getLocalDateString(m.date);
                if (mDate === today) playedAndScoredToday = true;
            }
        });

        const attemptObj = attemptSnap.exists() ? attemptSnap.val() : {};

        if (playedAndScoredToday || attemptObj.completed) {
            alert("🏆 Hai già completato la Sfida Giornaliera di oggi!\nI record della Sfida Giornaliera si calcolano su una singola prova al giorno.");
            return;
        }

        // Recuperiamo i dati di ripresa sincronizzati (da LocalStorage e Firebase)
        const localDataStr = localStorage.getItem(`cwgame_daily_resume_${today}_${myId}`);
        let localResumeData = null;
        if (localDataStr) {
            try { localResumeData = JSON.parse(localDataStr); } catch(e){}
        }
        const fbResumeData = attemptObj.resumeData || null;

        let resumeData = null;
        if (localResumeData && fbResumeData) {
            resumeData = (localResumeData.ts >= (fbResumeData.ts || 0)) ? localResumeData : fbResumeData;
        } else {
            resumeData = localResumeData || fbResumeData;
        }

        if (resumeData) {
            const nextIdx = (resumeData.nextWordIndex !== undefined)
                ? Number(resumeData.nextWordIndex)
                : (Number(resumeData.wordIndex !== undefined ? resumeData.wordIndex : -1) + 1);

            const displayInterruptedNum = Math.max(1, nextIdx);
            const displayNextNum = nextIdx + 1;

            if (confirm(`⚠️ Hai una Sfida Giornaliera interrotta alla parola ${displayInterruptedNum}/20!\n\nVuoi riprendere la sfida dalla parola ${displayNextNum}/20?`)) {
                window.resumeDailyChallengeSession(resumeData);
                return;
            }
        }

        if (typeof window.loadDailyYesterdayPodium === 'function') window.loadDailyYesterdayPodium();
        const modal = document.getElementById('dailyChallengeModal');
        if (modal) modal.style.display = 'flex';
    }).catch(err => {
        console.error("Reopen Daily Challenge Error:", err);
    });
};

window.resumeDailyChallengeSession = function(resumeData) {
    if (!resumeData) return;
    window.resetGameState();

    const nextWordIndex = (resumeData.nextWordIndex !== undefined)
        ? Number(resumeData.nextWordIndex)
        : (Number(resumeData.wordIndex !== undefined ? resumeData.wordIndex : -1) + 1);

    const totalWordsCount = 20;

    if (nextWordIndex >= totalWordsCount) {
        if (typeof window.finishGame === 'function') window.finishGame();
        return;
    }

    window.currentMode = 'daily_challenge';
    window.isSinglePlayer = true;
    const savedWpm = Number(resumeData.currentWpm || resumeData.wpm || 15);
    window.currentWpm = window.baseWpm = savedWpm;
    window.peakWpm = Math.max(resumeData.peakWpm || 15, savedWpm);
    window.totalScore = Number(resumeData.totalScore) || 0;

    wordIndex = nextWordIndex;
    window.wordIndex = nextWordIndex;
    window.requestedWordCount = totalWordsCount;

    matchDetailsArray = resumeData.matchDetailsArray || [];
    window.matchDetailsArray = matchDetailsArray;
    window.currentTone = (typeof window.getUserPreferredTone === 'function') ? window.getUserPreferredTone() : 600;

    roomCode = "SOLO_DAILY_" + window.myId;
    window.roomCode = roomCode;

    gameWords = window.getDailyWords(totalWordsCount);
    window.gameWords = gameWords;

    if (els.permanentGameInput) {
        els.permanentGameInput.value = "";
        els.permanentGameInput.disabled = false;
        setTimeout(() => els.permanentGameInput.focus(), 500);
    }

    if (typeof window.resumeGameSequence === 'function') {
        window.resumeGameSequence();
    } else {
        window.showScreen('gameArea');
        gameRunning = true;
        setTimeout(() => { if (gameRunning) window.playNextWord(); }, 800);
    }
};

// --- SFIDA TRIPLA GIORNALIERA (MATTINA, POMERIGGIO, SERA) ---

window.closeTriDailyModalLater = function() {
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot() : { id: 'morning' };
    sessionStorage.setItem(`cwgame_tri_later_session_${slotInfo.id}`, "true");
    const modal = document.getElementById('triDailyModal');
    if (modal) modal.style.display = 'none';
};

window.declineTriDailyToday = function() {
    const d = new Date();
    const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem("cwgame_tri_daily_decline", todayStr);
    localStorage.setItem("cwgame_tri_daily_shown", todayStr);
    const modal = document.getElementById('triDailyModal');
    if (modal) modal.style.display = 'none';
    if (typeof showToast === 'function') {
        showToast("Sfida Tripla rimandata per oggi. Puoi riaprirla quando vuoi dal menu!");
    }
};

window.openTriDailyHub = function() {
    const modal = document.getElementById('triDailyModal');
    if (!modal) return;
    modal.style.display = 'flex';
    window.renderTriDailyHubCards();
};

window.renderTriDailyHubCards = function() {
    const cardsContainer = document.getElementById('triDailyCardsContainer');
    const totalScoreEl = document.getElementById('triDailyHubTotalScore');
    const completedSlotsEl = document.getElementById('triDailyHubCompletedSlots');
    if (!cardsContainer) return;

    const todayStr = window.getLocalDateString();
    const currentSlot = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot() : { id: 'morning' };

    cardsContainer.innerHTML = '<p style="font-size:0.85em; color:var(--hint-color);">Caricamento dati sfida...</p>';

    db.ref(`users/${window.myId}/tri_daily_attempt/${todayStr}`).once('value', snap => {
        const attemptData = snap.val() || {};
        let totalScore = 0;
        let completedCount = 0;

        const slots = [
            { id: 'morning', name: '☀️ Mattina (06:00 - 12:00)', words: 10, step: '+3 WPM' },
            { id: 'afternoon', name: '🌤️ Pomeriggio (12:00 - 18:00)', words: 15, step: '+2 WPM' },
            { id: 'evening', name: '🌙 Sera (18:00 - 24:00)', words: 20, step: '+1 WPM' }
        ];

        cardsContainer.innerHTML = '';

        slots.forEach(s => {
            const slotObj = attemptData[s.id] || {};
            const isPlayed = !!slotObj.played;
            const isCompleted = !!slotObj.completed;
            const isWithdrawn = !!slotObj.withdrawn;
            const isInterrupted = isPlayed && !isCompleted && !isWithdrawn;
            const score = slotObj.score || 0;
            const finalWpm = slotObj.finalWpm || slotObj.peakWpm || 0;

            if (isCompleted || isWithdrawn) {
                localStorage.setItem(`cwgame_tri_played_${todayStr}_${s.id}`, "true");
            }
            if (isCompleted || isPlayed) {
                totalScore += score;
                completedCount++;
            }

            const card = document.createElement('div');
            card.style.cssText = "background: rgba(255,255,255,0.05); border-radius: 10px; padding: 12px; border: 1px solid rgba(255,255,255,0.1); text-align: left;";

            const topRow = document.createElement('div');
            topRow.style.cssText = "display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;";

            const nameB = document.createElement('b');
            nameB.style.cssText = "color:var(--text-color); font-size:0.9em;";
            nameB.textContent = s.name;
            topRow.appendChild(nameB);

            // Recuperiamo i dati di ripresa sincronizzati (da LocalStorage e Firebase)
            const localDataStr = localStorage.getItem(`cwgame_tridaily_resume_${todayStr}_${s.id}_${window.myId}`);
            let localResumeData = null;
            if (localDataStr) {
                try { localResumeData = JSON.parse(localDataStr); } catch(e){}
            }
            const fbResumeData = slotObj.resumeData || null;

            let resumeData = null;
            if (localResumeData && fbResumeData) {
                resumeData = (localResumeData.ts >= (fbResumeData.ts || 0)) ? localResumeData : fbResumeData;
            } else {
                resumeData = localResumeData || fbResumeData;
            }

            const resumeNextIndex = (resumeData && resumeData.nextWordIndex !== undefined)
                ? (Number(resumeData.nextWordIndex) + 1)
                : (resumeData ? (Number(resumeData.wordIndex !== undefined ? resumeData.wordIndex : -1) + 2) : 1);

            const isCurrentSlotActive = (currentSlot.id === s.id);

            const badgeSpan = document.createElement('span');
            badgeSpan.style.cssText = "font-weight:bold; font-size:0.8em; float:right;";

            if (isWithdrawn) {
                badgeSpan.style.color = "#f44336";
                badgeSpan.textContent = "🏃 Rinunciata";
            } else if (isCompleted) {
                badgeSpan.style.color = "#4caf50";
                badgeSpan.textContent = `✅ ${score} pt (${finalWpm} WPM)`;
            } else if (isPlayed) {
                badgeSpan.style.color = "#ff9800";
                badgeSpan.textContent = `⚠️ Interrotta (Riprendi da ${resumeNextIndex}/${s.words})`;
            } else if (isCurrentSlotActive) {
                badgeSpan.style.color = "#ff9800";
                badgeSpan.style.animation = "pulse 1.5s infinite";
                badgeSpan.textContent = "🚀 IN CORSO";
            } else if (currentSlot.id === 'night') {
                badgeSpan.style.color = "#9e9e9e";
                badgeSpan.textContent = "🌌 Riposo";
            } else {
                badgeSpan.style.color = "#9e9e9e";
                badgeSpan.textContent = "🔒 Non Attiva";
            }
            topRow.appendChild(badgeSpan);
            card.appendChild(topRow);

            const infoDiv = document.createElement('div');
            infoDiv.style.cssText = "font-size:0.75em; color:var(--hint-color);";
            infoDiv.textContent = `${s.words} Parole | Incremento WPM: ${s.step}`;
            card.appendChild(infoDiv);

            // Mostra i pulsanti per avviare o riprendere una sessione non completata/non ritirata
            const shouldShowButtons = !isCompleted && !isWithdrawn && (isPlayed || isCurrentSlotActive);

            if (shouldShowButtons) {
                const btnDiv = document.createElement('div');
                btnDiv.style.cssText = "display:flex; gap:8px; margin-top:10px;";

                const startBtnEl = document.createElement('button');
                startBtnEl.className = "btn-success";
                startBtnEl.style.cssText = "flex:2; padding:8px; font-size:0.85em; margin:0;";

                if (isPlayed) {
                    startBtnEl.textContent = `🔄 RIPRENDI DA PAROLA ${resumeNextIndex} / ${s.words} 🚀`;
                    startBtnEl.onclick = () => window.resumeTriDailySession(s.id, resumeData);
                } else {
                    startBtnEl.textContent = `INIZIA SESSIONE (${s.words} PAROLE) 🚀`;
                    startBtnEl.onclick = () => window.showTriDailyPreview(s.id);
                }

                const withdrawBtnEl = document.createElement('button');
                withdrawBtnEl.className = "btn-danger";
                withdrawBtnEl.style.cssText = "flex:1; padding:8px; font-size:0.8em; margin:0;";
                withdrawBtnEl.textContent = "🏃 Ritirati";
                withdrawBtnEl.onclick = () => window.withdrawTriDailySession(s.id);

                btnDiv.appendChild(startBtnEl);
                btnDiv.appendChild(withdrawBtnEl);
                card.appendChild(btnDiv);
            }

            cardsContainer.appendChild(card);
        });

        if (totalScoreEl) totalScoreEl.textContent = `${totalScore} pt`;
        if (completedSlotsEl) completedSlotsEl.textContent = `${completedCount} / 3`;
    });
};

window.showTriDailyPreview = function(slotId) {
    const hub = document.getElementById('triDailyModal');
    if (hub) hub.style.display = 'none';

    const previewModal = document.getElementById('triDailyPreviewModal');
    const previewList = document.getElementById('triDailyPreviewList');
    const previewTitle = document.getElementById('triDailyPreviewTitle');
    const previewMsg = document.getElementById('triDailyPreviewMsg');
    const startBtn = document.getElementById('btnTriDailyStartConfirm');
    const withdrawBtn = document.getElementById('btnTriDailyWithdraw');

    if (!previewModal || !previewList) return;
    previewModal.style.display = 'flex';
    previewList.innerHTML = '<p style="text-align:center; color:var(--hint-color);">Caricamento classifica provvisoria...</p>';

    const todayStr = window.getLocalDateString();
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot() : { labelIt: 'Sessione', wordCount: 10 };

    if (previewTitle) previewTitle.textContent = `🔥 Classifica Provvisoria (${slotInfo.labelIt})`;

    db.ref(`leaderboard/tri_daily/${todayStr}`).orderByChild('totalScore').limitToLast(10).once('value', snap => {
        previewList.innerHTML = '';
        const list = [];
        snap.forEach(c => {
            list.unshift({ id: c.key, ...c.val() });
        });

        if (list.length === 0) {
            previewList.innerHTML = '<p style="text-align:center; color:var(--hint-color); padding:10px;">Sei il primo a giocare in questo slot! Fai una grande prestazione per guidare la classifica! 🚀</p>';
        } else {
            list.forEach((item, idx) => {
                const rank = idx + 1;
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                const name = item.name || 'Telegrafista';
                const score = item.totalScore || 0;
                const isMe = (item.id === window.myId);

                const row = document.createElement('div');
                row.style.cssText = `display:flex; justify-content:space-between; padding:6px 8px; border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(255,152,0,0.2); font-weight:bold;' : ''}`;

                const nameSpan = document.createElement('span');
                nameSpan.textContent = `${medal} ${name}`;

                const scoreB = document.createElement('b');
                scoreB.style.color = "#ff9800";
                scoreB.textContent = `${score} pt`;

                row.appendChild(nameSpan);
                row.appendChild(scoreB);
                previewList.appendChild(row);
            });
        }

        if (previewMsg) previewMsg.textContent = `Sei pronto per affrontare lo slot ${slotInfo.labelIt} (${slotInfo.wordCount} Parole)?`;
    });

    const laterBtn = document.getElementById('btnTriDailyLater');

    if (startBtn) {
        startBtn.onclick = () => {
            previewModal.style.display = 'none';
            window.startTriDailySession(slotId);
        };
    }

    if (laterBtn) {
        laterBtn.onclick = () => {
            previewModal.style.display = 'none';
            window.openTriDailyHub();
        };
    }

    if (withdrawBtn) {
        withdrawBtn.onclick = () => {
            previewModal.style.display = 'none';
            window.withdrawTriDailySession(slotId);
        };
    }
};

window.withdrawTriDailySession = function(slotId) {
    if (!confirm("Sei sicuro di volerti ritirare da questa sessione della Sfida Tripla? Potrai comunque partecipare alle sessioni successive.")) return;

    const todayStr = window.getLocalDateString();
    localStorage.setItem(`cwgame_tri_played_${todayStr}_${slotId}`, "true");
    db.ref(`users/${window.myId}/tri_daily_attempt/${todayStr}/${slotId}`).set({
        played: true,
        withdrawn: true,
        score: 0,
        timestamp: Date.now()
    }).then(() => {
        showToast("🏃 Ti sei ritirato da questa sessione.");
        window.openTriDailyHub();
    });
};

window.resumeTriDailySession = function(slotId, resumeData) {
    window.resetGameState();

    const todayStr = window.getLocalDateString();

    // Sincronizziamo con i dati locali piu recenti se disponibili
    const localDataStr = localStorage.getItem(`cwgame_tridaily_resume_${todayStr}_${slotId}_${window.myId}`);
    if (localDataStr) {
        try {
            const localObj = JSON.parse(localDataStr);
            if (localObj && (!resumeData || localObj.ts >= (resumeData.ts || 0))) {
                resumeData = localObj;
            }
        } catch(e){}
    }

    if (!resumeData) {
        resumeData = { wordIndex: -1, currentWpm: 15, peakWpm: 15, totalScore: 0, matchDetailsArray: [] };
    }

    const nextWordIndex = (resumeData.nextWordIndex !== undefined)
        ? Number(resumeData.nextWordIndex)
        : Math.max(0, (Number(resumeData.wordIndex !== undefined ? resumeData.wordIndex : -1) + 1));

    const totalWordsCount = (slotId === 'morning' ? 10 : slotId === 'afternoon' ? 15 : 20);

    if (nextWordIndex >= totalWordsCount) {
        if (typeof window.finishGame === 'function') window.finishGame();
        return;
    }

    window.currentMode = 'tri_daily';
    window.currentTriDailySlotId = slotId;
    window.isSinglePlayer = true;
    const savedWpm = Number(resumeData.currentWpm || resumeData.wpm || 15);
    window.currentWpm = window.baseWpm = savedWpm;
    window.peakWpm = Math.max(resumeData.peakWpm || 15, savedWpm);
    window.totalScore = Number(resumeData.totalScore) || 0;

    wordIndex = nextWordIndex;
    window.wordIndex = nextWordIndex;
    window.requestedWordCount = totalWordsCount;

    matchDetailsArray = resumeData.matchDetailsArray || [];
    window.matchDetailsArray = matchDetailsArray;
    window.currentTone = (typeof window.getUserPreferredTone === 'function') ? window.getUserPreferredTone() : 600;

    roomCode = "SOLO_TRI_" + slotId + "_" + window.myId;
    window.roomCode = roomCode;

    gameWords = window.getTriDailyWords(totalWordsCount);
    window.gameWords = gameWords;

    if (els.permanentGameInput) {
        els.permanentGameInput.value = "";
        els.permanentGameInput.disabled = false;
        setTimeout(() => els.permanentGameInput.focus(), 500);
    }

    if (typeof window.resumeGameSequence === 'function') {
        window.resumeGameSequence();
    } else {
        window.showScreen('gameArea');
        gameRunning = true;
        setTimeout(() => { if (gameRunning) window.playNextWord(); }, 800);
    }
};

window.startTriDailySession = function(slotId) {
    window.resetGameState();

    const todayStr = window.getLocalDateString();
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot() : { wordCount: 10, defaultWpm: 15 };

    db.ref(`users/${window.myId}/tri_daily_attempt/${todayStr}`).once('value', snap => {
        const attemptData = snap.val() || {};
        const currentSlotData = attemptData[slotId] || {};

        // BLOCCO ANTIFRODE: Se la sessione è già stata giocata, completata, ritirata o interrotta, IMPEDISCI IL RIPETERE!
        if (currentSlotData.played || currentSlotData.completed || currentSlotData.withdrawn) {
            alert("⚠️ Sessione già avviata o interrotta in precedenza!\n\nNon è consentito ripetere una sessione della Sfida Tripla già iniziata.");
            return;
        }

        localStorage.setItem(`cwgame_tri_played_${todayStr}_${slotId}`, "true");

        let inheritedWpm = 15;

        if (slotId === 'afternoon') {
            inheritedWpm = attemptData.morning?.finalWpm || attemptData.morning?.peakWpm || 15;
        } else if (slotId === 'evening') {
            inheritedWpm = attemptData.afternoon?.finalWpm || attemptData.afternoon?.peakWpm || attemptData.morning?.finalWpm || 15;
        }

        window.currentMode = 'tri_daily';
        window.currentTriDailySlotId = slotId;
        window.isSinglePlayer = true;
        window.currentWpm = window.baseWpm = window.peakWpm = inheritedWpm;
        window.requestedWordCount = slotInfo.wordCount || 10;
        window.currentTone = (typeof window.getUserPreferredTone === 'function') ? window.getUserPreferredTone() : 600;

        roomCode = "SOLO_TRI_" + window.myId;
        gameWords = window.getTriDailyWords(window.requestedWordCount);

        db.ref(`users/${window.myId}/tri_daily_attempt/${todayStr}/${slotId}`).update({
            played: true,
            score: 0,
            startWpm: inheritedWpm,
            timestamp: Date.now()
        });

        const dailyData = {
            status: 'countdown',
            type: 'single',
            mode: window.currentMode,
            wpm: currentWpm,
            tone: currentTone,
            wordCount: window.requestedWordCount,
            createdAt: firebase.database.ServerValue.TIMESTAMP,
            hostId: window.myId,
            fixedSpeed: false,
            easyMode: false,
            game_words: gameWords
        };

        db.ref('rooms/' + roomCode).set(dailyData).then(() => {
            window.joinRoomLogic?.(false);
        }).catch(err => {
            console.error("TriDaily Start Error:", err);
            showToast("Errore avvio sessione. Riprova tra poco.");
        });
    });
};

window.checkTriDailyNextDayResults = function() {
    if (!window.myId) return;

    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterdayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const ackKey = `cwgame_tri_ack_${yesterdayStr}`;
    if (localStorage.getItem(ackKey)) return;

    db.ref(`users/${window.myId}/tri_daily_attempt/${yesterdayStr}`).once('value', snap => {
        if (!snap.exists()) {
            localStorage.setItem(ackKey, "true");
            if (typeof window.checkTodayStartupModals === 'function') window.checkTodayStartupModals(true);
            return;
        }

        const attempt = snap.val() || {};
        let myTotal = 0;
        let slotsCount = 0;
        ['morning', 'afternoon', 'evening'].forEach(s => {
            if (attempt[s] && attempt[s].score) {
                myTotal += Number(attempt[s].score) || 0;
                slotsCount++;
            }
        });

        if (myTotal <= 0) {
            localStorage.setItem(ackKey, "true");
            if (typeof window.checkTodayStartupModals === 'function') window.checkTodayStartupModals(true);
            return;
        }

        db.ref(`leaderboard/tri_daily/${yesterdayStr}`).once('value', lbSnap => {
            if (!lbSnap.exists()) return;

            const list = [];
            lbSnap.forEach(c => {
                if (c.exists()) list.push({ id: c.key, ...c.val() });
            });

            list.sort((a, b) => (Number(b.totalScore || 0) - Number(a.totalScore || 0)) || (Number(b.peakWpm || 0) - Number(a.peakWpm || 0)));

            const modal = document.getElementById('triDailyResultsModal');
            const podiumContainer = document.getElementById('triDailyPodiumContainer');
            const resultBox = document.getElementById('triDailyMyResultBox');
            const acceptTodayBtn = document.getElementById('btnTriDailyAcceptToday');

            if (!modal || !podiumContainer) return;

            podiumContainer.innerHTML = '';
            const top3 = list.slice(0, 3);
            top3.forEach((item, idx) => {
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                const div = document.createElement('div');
                div.style.cssText = 'text-align:center; flex:1;';

                const medalSpan = document.createElement('span');
                medalSpan.style.cssText = "font-size:1.5em; display:block;";
                medalSpan.textContent = medal;

                const nameB = document.createElement('b');
                nameB.style.cssText = "font-size:0.8em; color:var(--text-color); display:block; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;";
                nameB.textContent = item.name || 'Anonimo';

                const scoreSmall = document.createElement('small');
                scoreSmall.style.cssText = "color:#ff9800; font-size:0.75em;";
                scoreSmall.textContent = `${item.totalScore || 0} pt`;

                div.appendChild(medalSpan);
                div.appendChild(nameB);
                div.appendChild(scoreSmall);
                podiumContainer.appendChild(div);
            });

            const myRankIndex = list.findIndex(x => x.id === window.myId);
            const myRankStr = myRankIndex >= 0 ? `${myRankIndex + 1}° su ${list.length}` : 'In Classifica';

            if (resultBox) {
                resultBox.textContent = ''; // clear

                const pRank = document.createElement('p');
                pRank.style.cssText = "margin:0 0 5px 0;";
                pRank.appendChild(document.createTextNode("Piazzamento di Ieri: "));

                const bRank = document.createElement('b');
                bRank.style.cssText = "color:var(--champ-color); font-size:1.1em;";
                bRank.textContent = myRankStr;
                pRank.appendChild(bRank);

                const statsDiv = document.createElement('div');
                statsDiv.style.cssText = "display:flex; justify-content:space-around; font-size:0.85em; color:var(--hint-color);";

                const spanPts = document.createElement('span');
                spanPts.appendChild(document.createTextNode("Punti Totali: "));
                const bPts = document.createElement('b');
                bPts.style.color = "#ff9800";
                bPts.textContent = `${myTotal} pt`;
                spanPts.appendChild(bPts);

                const spanSess = document.createElement('span');
                spanSess.appendChild(document.createTextNode("Sessioni: "));
                const bSess = document.createElement('b');
                bSess.style.color = "#2e7d32";
                bSess.textContent = `${slotsCount}/3`;
                spanSess.appendChild(bSess);

                statsDiv.appendChild(spanPts);
                statsDiv.appendChild(spanSess);

                resultBox.appendChild(pRank);
                resultBox.appendChild(statsDiv);
            }

            modal.style.display = 'flex';

            if (acceptTodayBtn) {
                acceptTodayBtn.onclick = () => {
                    localStorage.setItem(ackKey, "true");
                    modal.style.display = 'none';
                    if (typeof window.checkTodayStartupModals === 'function') {
                        window.checkTodayStartupModals(true);
                    }
                };
            }
        });
    });
};

window.loadDailyYesterdayPodium = function() {
    const podiumList = document.getElementById('dailyYesterdayPodiumList');
    const dateLabel = document.getElementById('dailyYesterdayDateLabel');
    if (!podiumList) return;

    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString(yesterdayDate) : yesterdayDate.toISOString().split('T')[0];
    const yesterdayFormatted = yesterdayDate.toLocaleDateString('it-IT');

    if (dateLabel) dateLabel.textContent = yesterdayFormatted;
    podiumList.innerHTML = '<p style="text-align:center; font-size:0.8em; color:var(--hint-color); margin:5px 0;">Caricamento podio di ieri...</p>';

    if (!db) return;

    db.ref(`leaderboard/daily_challenge/${yesterdayStr}`).orderByChild('score').limitToLast(50).once('value', snap => {
        podiumList.innerHTML = '';
        if (!snap.exists()) {
            podiumList.innerHTML = '<p style="text-align:center; font-size:0.8em; color:var(--hint-color); margin:5px 0;">Nessun dato registrato ieri.</p>';
            return;
        }

        const list = [];
        snap.forEach(c => {
            list.unshift({ id: c.key, ...c.val() });
        });

        // Ordinamento per punteggio decrescente, poi WPM decrescente
        list.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));

        const top3 = list.slice(0, 3);
        top3.forEach((item, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
            const name = item.name || 'Telegrafista';
            const score = item.score || 0;
            const wpm = item.wpm || 15;
            const isMe = (item.id === window.myId);

            const row = document.createElement('div');
            row.style.cssText = `display:flex; justify-content:space-between; align-items:center; padding:4px 6px; border-radius:6px; font-size:0.82em; ${isMe ? 'background:rgba(255,215,0,0.25); font-weight:bold;' : 'background:rgba(255,255,255,0.03);'}`;

            const leftSpan = document.createElement('span');
            leftSpan.textContent = `${medal} ${name}`;

            const rightSpan = document.createElement('span');
            rightSpan.style.color = "var(--champ-color)";
            rightSpan.style.fontWeight = "bold";
            rightSpan.textContent = `${score} pt (${wpm} WPM)`;

            row.appendChild(leftSpan);
            row.appendChild(rightSpan);
            podiumList.appendChild(row);
        });

        // Se l'utente ha giocato ieri ma non è nei Top 3, mostriamo il suo piazzamento
        const myIndex = list.findIndex(x => x.id === window.myId);
        if (myIndex >= 3) {
            const myItem = list[myIndex];
            const myRank = myIndex + 1;
            const myRow = document.createElement('div');
            myRow.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:4px 6px; margin-top:4px; border-top:1px dashed rgba(255,215,0,0.3); font-size:0.8em; background:rgba(255,215,0,0.15); font-weight:bold; border-radius:6px;";

            const leftSpan = document.createElement('span');
            leftSpan.textContent = `👤 Tu: ${myRank}° su ${list.length}`;

            const rightSpan = document.createElement('span');
            rightSpan.style.color = "var(--champ-color)";
            rightSpan.textContent = `${myItem.score || 0} pt (${myItem.wpm || 15} WPM)`;

            myRow.appendChild(leftSpan);
            myRow.appendChild(rightSpan);
            podiumList.appendChild(myRow);
        }
    });
};

window.checkTodayStartupModals = function(skipYesterdayCheck = false) {
    if (window.isMandatoryAliasPending) return;
    if (typeof window.closeAllModals === 'function') window.closeAllModals();

    const d = new Date();
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    // Step 1: Risultati di ieri se non ancora visti
    if (!skipYesterdayCheck) {
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString(yesterdayDate) : `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
        const ackKey = `cwgame_tri_ack_${yesterdayStr}`;

        if (!localStorage.getItem(ackKey)) {
            if (typeof window.checkTriDailyNextDayResults === 'function') {
                window.checkTriDailyNextDayResults();
                return;
            }
        }
    }

    // Step 2: Sfida Giornaliera Classica
    const dailyPlayed = (localStorage.getItem(STORAGE_DAILY_STATUS_KEY) === todayStr);
    const dailyLaterInThisSession = (sessionStorage.getItem("cwgame_daily_later_session") === "true");
    if (!dailyPlayed && !dailyLaterInThisSession && els.dailyChallengeModal) {
        if (!window.isNewUserWaitingWelcome) {
            if (typeof window.loadDailyYesterdayPodium === 'function') window.loadDailyYesterdayPodium();
            els.dailyChallengeModal.style.display = 'flex';
            return;
        }
    }

    // Step 3: Sfida Tripla Giornaliera (Hub)
    const triDeclined = (localStorage.getItem("cwgame_tri_daily_decline") === todayStr);
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot() : { id: 'night' };
    const triSlotPlayed = (localStorage.getItem(`cwgame_tri_played_${todayStr}_${slotInfo.id}`) === "true");
    const triLaterInThisSession = (sessionStorage.getItem(`cwgame_tri_later_session_${slotInfo.id}`) === "true");

    if (!triDeclined && slotInfo.id !== 'night' && !triSlotPlayed && !triLaterInThisSession) {
        window.openTriDailyHub();
    }

    // Step 4: Controllo Traguardo 100 / 200 / 300 Partite Giocate
    setTimeout(window.checkMatchesMilestoneOnHome, 1000);
};

window.checkCommunityMatchesMilestone = function(totalCommunityMatches, todayStr) {
    if (window.isMandatoryAliasPending || window.isNewUserWaitingWelcome) return;
    if (!totalCommunityMatches || totalCommunityMatches < 100) return;

    const milestone = Math.floor(totalCommunityMatches / 100) * 100;
    const ackKey = `cwgame_community_milestone_${todayStr}_${milestone}`;

    if (!localStorage.getItem(ackKey)) {
        // VERIFICA SE L'UTENTE STA GIOCANDO O E' IN SCHERMATA DI GIOCO/CONTEST!
        const playingScreens = ['gameArea', 'countdownScreen', 'quizArea', 'qsoArea', 'cacciaQsoScreen', 'realTxScreen', 'arcadeScreen', 'courseSessionScreen', 'courseLessonArea'];
        const isUserInGame = (window.gameRunning === true) || playingScreens.includes(window.currentScreenId || '');

        if (isUserInGame) {
            window.pendingCommunityMilestone = { milestone, todayStr, ackKey };
            console.log(`⏰ Community Milestone ${milestone} rinviata a fine partita per non disturbare il gioco.`);
            return;
        }

        localStorage.setItem(ackKey, "true");
        window.triggerCommunityMilestoneCelebration(milestone);
    }
};

window.triggerCommunityMilestoneCelebration = function(milestoneNumber) {
    console.log(`🎉 COMMUNITY CELEBRATION: Reached ${milestoneNumber} Total Community Matches Today!`);

    if ('vibrate' in navigator && (typeof navigator.userActivation === 'undefined' || navigator.userActivation.isActive)) {
        try { navigator.vibrate([100, 50, 100, 50, 200]); } catch(e) {}
    }

    const homeScreen = document.getElementById('setupScreen') || document.body;
    if (homeScreen) {
        homeScreen.classList.remove('milestone-screen-shake');
        void homeScreen.offsetWidth;
        homeScreen.classList.add('milestone-screen-shake');
        setTimeout(() => homeScreen.classList.remove('milestone-screen-shake'), 900);
    }

    window.startMilestoneConfetti(4500);

    const modal = document.getElementById('matchesMilestoneModal');
    const textEl = document.getElementById('matchesMilestoneText');

    if (textEl) {
        textEl.innerHTML = `🏆 Oggi la community ha appena raggiunto le <b style="color:#ffd700; font-size:1.2em;">${milestoneNumber} Partite Giocate</b> complessive! 🚀`;
    }

    if (modal) {
        setTimeout(() => {
            modal.style.display = 'flex';
        }, 500);
    }
};

window.startMilestoneConfetti = function(durationMs = 4000) {
    const canvas = document.getElementById('milestoneConfettiCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.display = 'block';

    const colors = ["#ffd700", "#00ff66", "#00bcd4", "#ff9800", "#ff4081", "#e040fb"];
    const particles = [];

    for (let i = 0; i < 120; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * -canvas.height,
            size: Math.random() * 8 + 4,
            speedY: Math.random() * 4 + 2,
            speedX: (Math.random() - 0.5) * 2,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * 360,
            rotSpeed: (Math.random() - 0.5) * 6
        });
    }

    const startTime = Date.now();

    function animate() {
        const elapsed = Date.now() - startTime;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.rotation += p.rotSpeed;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
        });

        if (elapsed < durationMs) {
            requestAnimationFrame(animate);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            canvas.style.display = 'none';
        }
    }

    animate();
};

// (saveAdminUserLevel gestito in basso)

// (Gestione backup utente definita in basso)

window.checkAndTriggerTriDailySlotNotifications = function() {
    if (!db || !window.myId) return;

    const d = new Date();
    const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const slotInfo = typeof window.getTriDailySlot === 'function' ? window.getTriDailySlot(d) : { id: 'morning' };
    const currentSlotId = slotInfo.id;

    if (currentSlotId !== 'afternoon' && currentSlotId !== 'evening') return;

    // Usiamo il nodo 'activity' (con permessi .write aperti agli utenti autenticati)
    const notifRefPath = `activity/tri_daily_notifications/${todayStr}/${currentSlotId}`;

    db.ref(notifRefPath).once('value', notifSnap => {
        if (notifSnap.exists()) return;

        // Invia la notifica SOLO ai partecipanti della Sfida Tripla di oggi
        db.ref(`leaderboard/tri_daily/${todayStr}`).once('value', lbSnap => {
            if (!lbSnap.exists()) return;

            const participants = [];
            lbSnap.forEach(child => {
                if (child.key && !isNaN(child.key)) participants.push(child.key);
            });

            if (participants.length === 0) return;

            db.ref(notifRefPath).set({
                sentAt: firebase.database.ServerValue.TIMESTAMP,
                sentBy: window.myId,
                recipientCount: participants.length
            }).then(() => {
                const slotLabel = currentSlotId === 'afternoon' ? 'Pomeriggio 🌤️ (15 Parole)' : 'Sera 🌙 (20 Parole)';

                if (VALIDATION_SERVER_URL && VALIDATION_SERVER_URL.startsWith('http')) {
                    const gasUrl = `${VALIDATION_SERVER_URL}?action=notify_tri_daily&slotLabel=${encodeURIComponent(slotLabel)}&participants=${encodeURIComponent(participants.join(','))}`;
                    try { fetch(gasUrl, { mode: 'no-cors' }); } catch(e) {}
                }

                const notifText = `🏆 Sfida Tripla: È aperta la Sessione ${slotLabel}! Entra in gioco ora per completare la sfida e scalare la classifica! 🚀`;
                participants.forEach(pId => {
                    db.ref(`users/${pId}/pushNotifications`).once('value', prefSnap => {
                        if (prefSnap.val() !== false) {
                            sendPushNotification(pId, notifText);
                        }
                    });
                });
                console.log(`TriDaily: Notifiche inviate a ${participants.length} partecipanti per lo slot ${currentSlotId}.`);
            });
        });
    });
};

window.openCourseTab = function() {
    if (typeof window.showProfileScreen === 'function') window.showProfileScreen();
    if (typeof window.switchProfileTab === 'function') window.switchProfileTab('course');
};

// --- CONDIVISIONE ---
window.shareAppToFriends = function() {
    const url = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${BOT_USERNAME}`)}&text=${encodeURIComponent("📻 Unisciti a me su Sfida Telegrafia!\n@" + BOT_USERNAME)}`;
    if (tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
};

window.isDateInCurrentMonth = function(dateVal) {
    if (!dateVal) return false;
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;

    const str = String(dateVal).trim();

    // Formato ISO: YYYY-MM-DD
    if (str.includes('-')) {
        const parts = str.split('-');
        if (parts.length >= 2) {
            let y = parseInt(parts[0]);
            let m = parseInt(parts[1]);
            if (y < 100) y += 2000;
            return (y === curYear && m === curMonth);
        }
    }

    // Formato IT: DD/MM/YYYY o DD/MM/YY
    if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length >= 3) {
            let m = parseInt(parts[1]);
            let y = parseInt(parts[2]);
            if (y < 100) y += 2000;
            return (y === curYear && m === curMonth);
        }
    }

    const yyyyMm = `${curYear}-${String(curMonth).padStart(2, '0')}`;
    return str.includes(yyyyMm);
};
window.maxWpmRecordsCache = window.maxWpmRecordsCache || {};

window.openMaxWpmRecordsModal = function() {
    const modal = document.getElementById('maxWpmRecordsModal');
    const container = document.getElementById('maxWpmRecordsList');
    if (!modal || !container) return;

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthFormatted = now.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

    modal.style.display = 'flex';

    const modalTitle = modal.querySelector('h3');
    if (modalTitle) {
        modalTitle.textContent = `⚡ Record Max WPM (${monthFormatted})`;
    }

    // OTTIMIZZAZIONE BANDWIDTH: Cache in memoria per 10 minuti (0 Download Firebase se riaperto)
    if (window.maxWpmRecordsCache[currentMonthStr] && (Date.now() - window.maxWpmRecordsCache[currentMonthStr].ts < 600000)) {
        container.innerHTML = '';
        container.appendChild(window.maxWpmRecordsCache[currentMonthStr].fragment.cloneNode(true));
        return;
    }

    container.innerHTML = `<p style="text-align:center; font-size:0.85em; color:var(--hint-color); padding:10px;">Caricamento record del mese (${currentMonthStr})...</p>`;

    if (!db) return;

    // 1. Leggiamo il nodo dedicato dei Record Max WPM del Mese
    db.ref(`leaderboard/max_wpm_records/${currentMonthStr}`).once('value', maxMonthSnap => {
        const monthMaxData = maxMonthSnap.exists() ? maxMonthSnap.val() : {};

        // OTTIMIZZAZIONE BANDA: Se il nodo dedicato dei record del mese ha dati, rendirizziamo ISTANTANEAMENTE senza fare 30 query!
        if (monthMaxData && Object.keys(monthMaxData).length > 0) {
            const results = [
                { name: '🔤 Parole Comuni', bestName: monthMaxData.standard?.name || "Nessun Record", maxWpm: Number(monthMaxData.standard?.wpm || 0), bestScore: Number(monthMaxData.standard?.score || 0) },
                { name: '➕ Parole +', bestName: monthMaxData.standard_plus?.name || "Nessun Record", maxWpm: Number(monthMaxData.standard_plus?.wpm || 0), bestScore: Number(monthMaxData.standard_plus?.score || 0) },
                { name: '📅 Sfida Giornaliera', bestName: monthMaxData.daily_challenge?.name || "Nessun Record", maxWpm: Number(monthMaxData.daily_challenge?.wpm || 0), bestScore: Number(monthMaxData.daily_challenge?.score || 0) },
                { name: '🏆 Sfida Tripla', bestName: monthMaxData.tri_daily?.name || "Nessun Record", maxWpm: Number(monthMaxData.tri_daily?.wpm || 0), bestScore: Number(monthMaxData.tri_daily?.score || 0) },
                { name: '🎙️ CW Freak (Nominativi)', bestName: monthMaxData.callsign?.name || "Nessun Record", maxWpm: Number(monthMaxData.callsign?.wpm || 0), bestScore: Number(monthMaxData.callsign?.score || 0) },
                { name: '🧩 Memory CW (Coppie)', bestName: monthMaxData.memory_cw?.name || "Nessun Record", maxWpm: Number(monthMaxData.memory_cw?.wpm || 0), bestScore: Number(monthMaxData.memory_cw?.score || 0) }
            ];

            container.innerHTML = '';
            const fragment = document.createDocumentFragment();

            results.forEach(res => {
                const row = document.createElement('div');
                row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px;";

                const leftDiv = document.createElement('div');
                leftDiv.style.cssText = "display:flex; flex-direction:column;";

                const modeB = document.createElement('b');
                modeB.style.cssText = "font-size:0.85em; color:var(--text-color);";
                modeB.textContent = res.name;

                const extraScoreStr = (res.bestScore > 0) ? ` • ${res.bestScore} pt` : '';
                const nameSpan = document.createElement('span');
                nameSpan.style.cssText = "font-size:0.75em; color:var(--hint-color); margin-top:2px;";

                if (res.maxWpm > 0) {
                    nameSpan.textContent = `🥇 Recordman: ${res.bestName}${extraScoreStr}`;
                } else {
                    nameSpan.textContent = "Nessun record questo mese";
                }

                leftDiv.appendChild(modeB);
                leftDiv.appendChild(nameSpan);

                const rightB = document.createElement('b');
                rightB.style.cssText = "font-size:1em; color:#ff9800; font-weight:bold;";
                rightB.textContent = res.maxWpm > 0 ? `${res.maxWpm} WPM` : '--';

                row.appendChild(leftDiv);
                row.appendChild(rightB);
                fragment.appendChild(row);
            });

            container.appendChild(fragment);

            window.maxWpmRecordsCache[currentMonthStr] = {
                ts: Date.now(),
                fragment: fragment.cloneNode(true)
            };
            return;
        }

        const todayNum = now.getDate();
        const currentMonthDailyPromises = [];
        const currentMonthTriPromises = [];

        for (let d = 1; d <= todayNum; d++) {
            const dayStr = `${currentMonthStr}-${String(d).padStart(2, '0')}`;
            currentMonthDailyPromises.push(db.ref(`leaderboard/daily_challenge/${dayStr}`).orderByChild('score').limitToLast(5).once('value').catch(() => null));
            currentMonthTriPromises.push(db.ref(`leaderboard/tri_daily/${dayStr}`).orderByChild('totalScore').limitToLast(5).once('value').catch(() => null));
        }

        const standardPromise = db.ref('leaderboard/standard').limitToLast(50).once('value').catch(() => null);
        const standardPlusPromise = db.ref('leaderboard/standard_plus').limitToLast(50).once('value').catch(() => null);
        const callsignPromise = db.ref('leaderboard/callsign/global').orderByChild('score').limitToLast(50).once('value').catch(() => null);
        const memoryCwPromise = db.ref('leaderboard/arcade/memory_cw').orderByChild('score').limitToLast(50).once('value').catch(() => null);

        Promise.all([
            Promise.all(currentMonthDailyPromises),
            Promise.all(currentMonthTriPromises),
            standardPromise,
            standardPlusPromise,
            callsignPromise,
            memoryCwPromise
        ]).then(([dailySnaps, triSnaps, stdSnap, stdPlusSnap, callsignSnap, memorySnap]) => {
            const results = [];

            const getBestForMode = (modeKey, snapsList, fallbackSnap, modeName, wpmField = 'wpm') => {
                let maxW = 0, bName = "Nessun Record", bScore = 0;

                // 1. Valore iniziale dal nodo dedicato dei record del mese
                if (monthMaxData[modeKey] && Number(monthMaxData[modeKey].wpm) > 0) {
                    maxW = Number(monthMaxData[modeKey].wpm || 0);
                    bName = monthMaxData[modeKey].name || "Telegrafista";
                    bScore = Number(monthMaxData[modeKey].score || 0);
                }

                // 2. Scansiona TUTTI i giorni del mese per trovare l'assoluto Max WPM nelle Sfide Giornaliere/Triple
                if (snapsList) {
                    snapsList.forEach(snap => {
                        if (snap && snap.exists()) {
                            snap.forEach(child => {
                                const val = child.val();
                                if (val && typeof val === 'object') {
                                    const w = Number(val[wpmField] || val.wpm || val.peakWpm || 0);
                                    if (w > maxW) {
                                        maxW = w;
                                        bName = val.name || "Telegrafista";
                                        bScore = val.score || val.totalScore || 0;
                                    }
                                }
                            });
                        }
                    });
                }

                // 3. Scansiona anche i nodi generali delle classifiche
                if (fallbackSnap && fallbackSnap.exists()) {
                    const scan = (node) => {
                        if (!node) return;
                        node.forEach(child => {
                            const val = child.val();
                            if (val && typeof val === 'object') {
                                if (val.wpm !== undefined || val.peakWpm !== undefined || val.startWpm !== undefined) {
                                    const w = Number(val.peakWpm || val.wpm || val.startWpm || 0);
                                    const recordDate = String(val.date || "");
                                    const recordTs = val.ts ? Number(val.ts) : 0;

                                    const isCurrentMonth = (!recordDate && !recordTs) || window.isDateInCurrentMonth(recordDate) || (recordTs > 0 && window.isDateInCurrentMonth(new Date(recordTs).toISOString().split('T')[0]));

                                    if (isCurrentMonth && w > maxW) {
                                        maxW = w;
                                        bName = val.name || "Telegrafista";
                                        bScore = val.score || val.totalScore || 0;
                                    }
                                } else {
                                    scan(child);
                                }
                            }
                        });
                    };
                    scan(fallbackSnap);
                }

                return { name: modeName, bestName: bName, maxWpm: maxW, bestScore: bScore };
            };

            results.push(getBestForMode('standard', null, stdSnap, '🔤 Parole Comuni'));
            results.push(getBestForMode('standard_plus', null, stdPlusSnap, '➕ Parole +'));
            results.push(getBestForMode('daily_challenge', dailySnaps, null, '📅 Sfida Giornaliera', 'wpm'));
            results.push(getBestForMode('tri_daily', triSnaps, null, '🏆 Sfida Tripla', 'peakWpm'));
            results.push(getBestForMode('callsign', null, callsignSnap, '🎙️ CW Freak (Nominativi)'));
            results.push(getBestForMode('memory_cw', null, memorySnap, '🧩 Memory CW (Coppie)'));

        container.innerHTML = '';
        const fragment = document.createDocumentFragment();

        results.forEach(res => {
            const row = document.createElement('div');
            row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px;";

            const leftDiv = document.createElement('div');
            leftDiv.style.cssText = "display:flex; flex-direction:column;";

            const modeB = document.createElement('b');
            modeB.style.cssText = "font-size:0.85em; color:var(--text-color);";
            modeB.textContent = res.name;

            const extraScoreStr = (res.bestScore > 0) ? ` • ${res.bestScore} pt` : '';
            const nameSpan = document.createElement('span');
            nameSpan.style.cssText = "font-size:0.75em; color:var(--hint-color); margin-top:2px;";

            if (res.maxWpm > 0) {
                nameSpan.textContent = `🥇 Recordman: ${res.bestName}${extraScoreStr}`;
            } else {
                nameSpan.textContent = "Nessun record questo mese";
            }

            leftDiv.appendChild(modeB);
            leftDiv.appendChild(nameSpan);

            const rightB = document.createElement('b');
            rightB.style.cssText = "font-size:1em; color:#ff9800; font-weight:bold;";
            rightB.textContent = res.maxWpm > 0 ? `${res.maxWpm} WPM` : '--';

            row.appendChild(leftDiv);
            row.appendChild(rightB);
            fragment.appendChild(row);
        });

        container.appendChild(fragment);

        // Salva la cache in memoria per 10 minuti
        window.maxWpmRecordsCache[currentMonthStr] = {
            ts: Date.now(),
            fragment: fragment.cloneNode(true)
        };
    }).catch(err => {
        console.error("Max WPM Modal Error:", err);
        container.innerHTML = '<p style="text-align:center; font-size:0.85em; color:var(--hint-color); padding:10px;">Errore caricamento record.</p>';
    });
    });
};

window.toggleCustomSettingsBox = function() {
    const box = document.getElementById('customSettingsCollapsibleBox');
    const btn = document.getElementById('btnToggleCustomSettings');
    if (!box || !btn) return;

    if (box.style.display === 'none') {
        box.style.display = 'block';
        btn.textContent = '🛠️ Personalizzazioni Avanzate 🔼';
    } else {
        box.style.display = 'none';
        btn.textContent = '🛠️ Personalizzazioni Avanzate 🔽';
    }
};

window.inviteFriendsToRoom = function() {
    if (!roomCode) return showToast("Nessuna stanza attiva.");
    const url = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${BOT_USERNAME}/${WEBAPP_NAME}?startapp=room_${roomCode}`)}&text=${encodeURIComponent(`📻 Unisciti alla mia stanza su Sfida Telegrafia!\nCodice Stanza: #${roomCode}`)}`;
    if (tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
};

// --- LISTENER PULSANTI CHAT ---
if (els.inviteFriendsBtn) {
    els.inviteFriendsBtn.onclick = () => window.inviteFriendsToRoom();
}

if (els.sendChatBtn) {
    els.sendChatBtn.onclick = async () => {
        const now = Date.now();
        if (now - window.lastChatSentTs < 2000) return showToast("🐌 Vai più piano! Attendi 2 secondi.");

        if (typeof window.canUserChat === 'function' && !(await window.canUserChat())) return;
        const txt = els.chatInput?.value.trim();
        if (!txt) return;
        if (txt.length > 200) return showToast(currentLang === 'it' ? "⚠️ Messaggio troppo lungo (max 200 car.)" : "⚠️ Message too long (max 200 chars)");

        window.lastChatSentTs = now;
        const rc = window.roomCode;
        const ctx = window.activeChatContext;
        let ref = (ctx === 'room' && rc) ? db.ref(`rooms/${rc}/chat`).push() : db.ref('globalChat').push();
        ref.set({
            name: myName,
            username: myPrivacy ? "" : tgUsername,
            text: txt,
            ts: firebase.database.ServerValue.TIMESTAMP,
            senderId: myId // Necessario per eliminazione e sicurezza
        });

        // --- INVIO NOTIFICHE PUSH AGLI OFFLINE/DISTRAI (SOLO IN STANZA) ---
        if (ctx === 'room' && rc) {
            console.log("DEBUG_PUSH: Controllo destinatari per stanza", rc);
            db.ref(`rooms/${rc}/players`).once('value', (snap) => {
                if (!snap.exists()) { console.log("DEBUG_PUSH: Nessun giocatore trovato nella stanza."); return; }
                snap.forEach((pSnap) => {
                    const pId = pSnap.key;
                    if (pId !== myId) {
                        db.ref(`presence/${pId}`).once('value', (presSnap) => {
                            const presData = presSnap.val() || {};
                            const now = Date.now();

                            const isFocused = presData.isFocused !== false;
                            const lastActiveDiff = now - (presData.lastActive || 0);
                            const isTimedOut = lastActiveDiff > 35000;

                            console.log(`DEBUG_PUSH: Utente ${pId} -> isFocused: ${isFocused}, LastActive: ${Math.round(lastActiveDiff/1000)}s fa`);

                            const isAppNotAccessible = !presSnap.exists() || !isFocused || isTimedOut;

                            if (isAppNotAccessible) {
                                if (presData.pushNotifications !== false) {
                                    sendPushNotification(pId, txt);
                                }
                            } else {
                                console.log("DEBUG_PUSH: Utente attivo nell'app, push saltata.");
                            }
                        });
                    }
                });
            });
        }

        if (els.chatInput) els.chatInput.value = '';
    };
}

if (els.chatInput) {
    els.chatInput.onkeypress = (e) => {
        if (e.key === 'Enter') els.sendChatBtn?.click();
    };
}

if (els.sendLobbyChatBtn) {
    els.sendLobbyChatBtn.onclick = async () => {
        const now = Date.now();
        if (now - window.lastChatSentTs < 2000) return showToast("🐌 Vai più piano! Attendi 2 secondi.");

        if (typeof window.canUserChat === 'function' && !(await window.canUserChat())) return;
        const txt = els.lobbyChatInput?.value.trim();
        const rc = window.roomCode;
        if (!txt || !rc) return;
        if (txt.length > 200) return showToast(currentLang === 'it' ? "⚠️ Messaggio troppo lungo (max 200 car.)" : "⚠️ Message too long (max 200 chars)");

        window.lastChatSentTs = now;
        db.ref(`rooms/${rc}/chat`).push().set({
            name: myName,
            username: myPrivacy ? "" : tgUsername,
            text: txt,
            ts: firebase.database.ServerValue.TIMESTAMP,
            senderId: myId
        });

        // --- NOTIFICHE PUSH ANCHE PER LA LOBBY ---
        db.ref(`rooms/${rc}/players`).once('value', (snap) => {
            console.log("DEBUG_PUSH: Controllo lobby per stanza", rc);
            snap.forEach((pSnap) => {
                const pId = pSnap.key;
                if (pId !== myId) {
                    db.ref(`presence/${pId}`).once('value', (presSnap) => {
                        const presData = presSnap.val() || {};
                        const now = Date.now();
                        const isFocused = presData.isFocused !== false;
                        const lastActiveDiff = now - (presData.lastActive || 0);
                        const isTimedOut = lastActiveDiff > 35000;

                        console.log(`DEBUG_PUSH_LOBBY: Utente ${pId} -> isFocused: ${isFocused}, LastActive: ${Math.round(lastActiveDiff/1000)}s fa`);

                        const isAppNotAccessible = !presSnap.exists() || !isFocused || isTimedOut;

                        if (isAppNotAccessible) {
                            if (presData.pushNotifications !== false) {
                                sendPushNotification(pId, txt);
                            }
                        }
                    });
                }
            });
        });

        if (els.lobbyChatInput) els.lobbyChatInput.value = '';
    };
}

if (els.lobbyChatInput) {
    els.lobbyChatInput.onkeypress = (e) => {
        if (e.key === 'Enter') els.sendLobbyChatBtn?.click();
    };
}
if (els.clearChatBtn) {
    els.clearChatBtn.onclick = () => {
        if (confirm('Vuoi cancellare la cronologia?')) {
            if (activeChatContext === 'room' && roomCode) db.ref(`rooms/${roomCode}/chat`).remove();
            else if (activeChatContext === 'team' && myTeamId) db.ref(`teams/${myTeamId}/chat`).remove();
            else db.ref('globalChat').remove();
        }
    };
}
if (els.muteGlobalChatBtn) {
    els.muteGlobalChatBtn.onclick = () => {
        isGlobalChatMuted = !isGlobalChatMuted;
        localStorage.setItem(STORAGE_CHAT_MUTED_KEY, isGlobalChatMuted);
        updateMuteBtnUI();
        showToast(isGlobalChatMuted ? "Notifiche silenziate." : "Notifiche riattivate.");
    };
}

// --- CREAZIONE STANZA ---
if (els.createRoomBtn) {
    els.createRoomBtn.onclick = () => {
        const gType = els.gameTypeInput.value, gMode = els.gameModeInput.value;
        const isSpeak = (gType === 'single' && gMode === 'standard') && document.getElementById('speakModeCheckbox')?.checked;

        // --- FIX: REDIREZIONE BROWSER ESTERNO PER TTS SU MOBILE ---
        // Alcuni browser interni di Telegram bloccano la sintesi vocale.
        // Se l'utente è su mobile e usa "Ascolto", proponiamo l'apertura esterna.
        const isMobile = tg.platform === 'android' || tg.platform === 'ios';
        const isInternal = !window.location.search.includes('initData'); // Se non c'è initData nell'URL, siamo dentro TG

        if (isSpeak && isMobile && isInternal) {
            if (confirm(currentLang === 'it'
                ? "🚀 Per una migliore esperienza audio in modalità Ascolto, si consiglia di aprire il gioco nel browser esterno. Vuoi passare al browser di sistema?"
                : "🚀 For a better audio experience in Listening mode, it's recommended to open the game in an external browser. Do you want to switch to the system browser?")) {

                // Costruiamo l'URL esterno includendo initData per mantenere l'autenticazione
                const currentUrl = window.location.origin + window.location.pathname;
                const externalUrl = currentUrl + "?initData=" + encodeURIComponent(tg.initData);
                tg.openLink(externalUrl);
                return; // Interrompiamo l'avvio qui, l'utente continuerà di là
            }
        }

        // --- SBLOCCO TTS MOBILE (IMPERCETTIBILE) ---
        if (('speechSynthesis' in window)) {
            const unlock = new SpeechSynthesisUtterance(" ");
            unlock.volume = 0.001;
            window.speechSynthesis.speak(unlock);
        }

        if (gType === 'tournament') { window.showScreen('teamsScreen'); return; }
        if (gMode === 'custom' && window.customDictionary.length === 0) return showToast("Carica un file!");
        if (gMode === 'memory_cw') {
            if (typeof window.startMemoryCwGame === 'function') window.startMemoryCwGame();
            return;
        }
        if (gMode === 'caccia_qso') {
            if (typeof window.startCacciaQsoGame === 'function') {
                window.startCacciaQsoGame();
            } else {
                console.error("Caccia QSO: window.startCacciaQsoGame is not defined!");
            }
            return;
        }

        window.resetGameState();

        window.isChallenging = false;
        window.outgoingChallengeId = null;
        window.incomingChallengeId = null;
        window.currentMode = gMode || 'standard';
        console.log("Create Room: Initial Mode selection ->", gMode, "Global window.currentMode ->", window.currentMode);
        window.isSinglePlayer = (gType === 'single') || (gType === 'transmission' && (gMode === 'code_groups' || gMode === 'standard'));
        window.currentWpm = window.baseWpm = (window.currentMode === 'callsign' ? 25 : (parseInt(els.startWpmInput?.value) || 20));
        window.requestedWordCount = (window.currentMode === 'callsign' ? 25 : (parseInt(els.wordCountInput?.value) || 10));
        window.requestedWordLength = parseInt(document.getElementById('wordLengthInput')?.value) || 0;
        window.currentTone = parseInt(els.toneInput?.value) || 600;

        window.wordsPerGroup = (window.currentMode === 'standard_plus') ? (parseInt(document.getElementById('wordsPerGroupInput')?.value) || 2) : 1;

        if (gType === 'transmission') {
            if (gMode === 'groups_tx' || gMode === 'real_tx') {
                window.startTransmissionFree(gMode);
                return;
            }
        }

        const isFixed = window.isSinglePlayer && els.fixedSpeedCheckbox?.checked;
        const isEasy = window.isSinglePlayer && els.easyModeCheckbox?.checked;
        const allowSpectators = window.isSinglePlayer && els.allowSpectatorsCheckbox?.checked;
        const vRate = parseFloat(document.getElementById('voiceRateSelect')?.value) || 1.0;

        window.isAutoAdvance = window.isSinglePlayer && window.currentMode === 'standard' && els.speakModeCheckbox?.checked === true && document.getElementById('autoAdvanceCheckbox')?.checked === true;
        window.autoAdvanceDelaySec = parseInt(document.getElementById('autoAdvanceDelaySelect')?.value) || 5;

        const startWpmNum = parseInt(els.startWpmInput?.value) || 20;
        let cSpace = (window.isSinglePlayer && els.charSpaceInput?.value) ? parseInt(els.charSpaceInput.value) : 0;
        if (cSpace >= startWpmNum) cSpace = 0; // Se la spaziatura caratteri e >= alla velocita di partenza, e spaziatura normale

        let wSpace = window.isSinglePlayer && els.wordSpaceSelect?.value ? parseFloat(els.wordSpaceSelect.value) : 1.0;
        if (isNaN(wSpace) || Math.abs(wSpace - 1.0) < 0.01) wSpace = 1.0;

        window.roomCode = window.isSinglePlayer ? "SOLO_" + window.myId : Math.floor(1000 + Math.random() * 9000).toString();

        const createAndJoinRoom = async (stats = {}) => {
            logDebug("Create Room: Preparazione sessione...");

            const myUid = firebase.auth().currentUser?.uid;
            if (myUid) {
                try {
                    await db.ref(`uid_mapping/${myUid}`).set(window.myId);
                } catch (e) { logDebug("Create Room: Errore mapping", e); }
            }

            window.gameWords = window.getGameWords(window.requestedWordCount, window.currentMode, {
                groupSize: window.wordsPerGroup,
                wordLength: window.requestedWordLength,
                charSetType: document.getElementById('groupCharSetInput')?.value || 'letters',
                stats: stats
            });

            // Se il filtro di lunghezza parole ha prodotto meno parole di quelle richieste, adeguiamo il conteggio
            if (window.gameWords && window.gameWords.length > 0 && window.gameWords.length < window.requestedWordCount) {
                console.log(`WordLength: Adjusting requestedWordCount from ${window.requestedWordCount} to ${window.gameWords.length}`);
                window.requestedWordCount = window.gameWords.length;
                if (typeof showToast === 'function') {
                    showToast(`ℹ️ Trovate ${window.gameWords.length} parole di lunghezza ${window.requestedWordLength}. La partita durerà ${window.gameWords.length} parole.`);
                }
            }

            const expires = window.isSinglePlayer ? null : Date.now() + ((parseInt(els.roomTimerInput?.value) || 5) * 60000);

            // --- FIX COLLISIONE ID STANZA (Robust ID) ---
            if (window.isSinglePlayer) {
                window.roomCode = "SOLO_" + window.myId + "_" + Math.floor(Date.now()/1000);
            } else {
                const rand = Math.floor(10000 + Math.random() * 90000);
                window.roomCode = rand.toString() + Date.now().toString().slice(-3);
            }

            const roomRef = db.ref('rooms/' + window.roomCode);

            // Verifica preventiva unicità
            const check = await roomRef.once('value');
            if (check.exists()) return els.createRoomBtn.click();

            const roomData = {
                status: window.isSinglePlayer ? 'countdown' : 'waiting',
                type: window.isSinglePlayer ? 'single' : (gType === 'coop' ? 'coop' : 'multi'),
                mode: window.currentMode,
                groupSize: window.wordsPerGroup,
                wpm: window.currentWpm,
                tone: window.currentTone,
                wordCount: window.requestedWordCount,
                wordLength: window.requestedWordLength,
                fixedSpeed: !!isFixed,
                easyMode: !!isEasy,
                speakMode: !!isSpeak,
                voiceInputMode: !!(isSpeak && document.getElementById('voiceInputCheckbox')?.checked),
                voiceRate: vRate,
                allowSpectators: !!allowSpectators,
                charSpaceWpm: cSpace,
                wordSpaceMult: wSpace,
                createdAt: firebase.database.ServerValue.TIMESTAMP,
                expiresAt: expires,
                hostId: window.myId,
                game_words: window.gameWords
            };

            roomRef.set(roomData).then(() => {
                console.log("Create Room: Stanza creata con successo ->", window.roomCode);
                if (!window.isSinglePlayer) {
                    roomRef.onDisconnect().remove();
                    const lobbyRef = db.ref(`public_lobby_rooms/${window.roomCode}`);
                    lobbyRef.set({
                        mode: window.currentMode,
                        pCount: 1,
                        wpm: window.currentWpm,
                        status: 'waiting',
                        expiresAt: expires,
                        hostId: window.myId
                    });
                    lobbyRef.onDisconnect().remove();
                } else if (allowSpectators) {
                    db.ref(`presence/${window.myId}`).update({
                        allowSpectators: true,
                        activeRoomCode: window.roomCode
                    });
                }
                window.joinRoomLogic(false);
            }).catch(err => {
                console.error("Create Room: Errore SET database", err);
                showToast("Errore di connessione al database. Riprova.");
            });
        };

        if (gMode === 'target_training') {
            db.ref(`users/${myId}/stats`).once('value').then(snap => {
                const stats = snap.val() || {};
                const charStats = stats.charStats || {};

                // Usiamo la velocità WPM impostata dall'utente nel campo input del menu
                const chosenWpm = parseInt(els.startWpmInput?.value) || 20;
                window.currentWpm = window.baseWpm = chosenWpm;

                // Salviamo lo stato iniziale per il report finale
                window.targetTrainingContext = {
                    initialStats: JSON.parse(JSON.stringify(charStats)),
                    targetChars: Object.entries(charStats)
                        .map(([char, d]) => {
                            const dbChar = (typeof window.firebaseUnescape === 'function') ? window.firebaseUnescape(char) : char.replace(/_dot_/g, '.');
                            return { char: dbChar.toUpperCase(), acc: (d.attempts > 0 ? (d.attempts - d.errors) / d.attempts : 1), attempts: d.attempts };
                        })
                        .filter(c => c.attempts >= 3 && c.acc < 0.85)
                        .sort((a,b) => a.acc - b.acc)
                        .map(c => c.char)
                        .slice(0, 7)
                };

                const hasData = window.targetTrainingContext.targetChars.length > 0;
                if (!hasData) {
                    showToast("ℹ️ Dati insufficienti per l'Allenamento Mirato. Gioca altre modalità per raccogliere statistiche!");
                }
                createAndJoinRoom(stats);
            });
        } else {
            window.targetTrainingContext = null;
            createAndJoinRoom();
        }
    };
}

window.openAppUsageStatsModal = async function() {
    const modal = document.getElementById('appUsageStatsModal');
    if (!modal) return;
    modal.style.display = 'flex';

    if (window.cachedAppUsageStatsDataPoints && Array.isArray(window.cachedAppUsageStatsDataPoints) && window.cachedAppUsageStatsDataPoints.length > 0) {
        window.renderAppUsageStatsChart(window.cachedAppUsageStatsDataPoints);
        return;
    }

    if (!db) return;

    try {
        const snap = await db.ref('activity/daily').once('value');
        const dailyData = snap.exists() ? snap.val() : {};

        const dataPoints = [];
        Object.entries(dailyData).forEach(([dateStr, dayObj]) => {
            if (dayObj && typeof dayObj === 'object') {
                const uCount = Object.keys(dayObj).length;
                let mCount = 0;
                Object.values(dayObj).forEach(uData => {
                    if (uData && typeof uData === 'object') {
                        mCount += (Number(uData.games) || Number(uData.count) || 1);
                    } else if (typeof uData === 'number') {
                        mCount += uData;
                    }
                });

                const parts = dateStr.split('-');
                const formattedDate = (parts.length === 3) ? `${parts[2]}/${parts[1]}` : dateStr.slice(-5);

                dataPoints.push({
                    rawDate: dateStr,
                    date: formattedDate,
                    users: uCount,
                    matches: mCount
                });
            }
        });

        window.cachedAppUsageStatsDataPoints = dataPoints;
        window.renderAppUsageStatsChart(dataPoints);
    } catch(e) {
        console.error("AppUsageStats Error:", e);
    }
};

window.renderAppUsageStatsChart = function(dataPoints) {
    const canvas = document.getElementById('appUsageStatsCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Sfondo Bianco ad Alto Contrasto
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    if (!dataPoints || dataPoints.length === 0) {
        ctx.fillStyle = "#666666";
        ctx.font = "12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Nessun dato di utilizzo sufficiente registrato.", width / 2, height / 2);
        return;
    }

    const paddingLeft = 32;
    const paddingRight = 32;
    const paddingTop = 20;
    const paddingBottom = 25;

    const chartW = width - paddingLeft - paddingRight;
    const chartH = height - paddingTop - paddingBottom;

    const maxUsers = Math.max(5, Math.max(...dataPoints.map(p => p.users)) + 2);
    const maxMatches = Math.max(10, Math.max(...dataPoints.map(p => p.matches)) + 5);

    // Linee di Griglia ed Assi Y Indipendenti su Sfondo Bianco
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.font = "bold 9px sans-serif";

    for (let i = 0; i <= 3; i++) {
        const y = paddingTop + (chartH / 3) * i;
        ctx.beginPath();
        ctx.moveTo(paddingLeft, y);
        ctx.lineTo(width - paddingRight, y);
        ctx.stroke();

        // Scala Utenti Giornalieri (Asse SX - Blu #1976d2)
        const userVal = Math.round(maxUsers - (i / 3) * maxUsers);
        ctx.fillStyle = "#1976d2";
        ctx.textAlign = "right";
        ctx.fillText(userVal.toString(), paddingLeft - 4, y + 3);

        // Scala Partite Giocate (Asse DX - Rosso #d32f2f)
        const matchVal = Math.round(maxMatches - (i / 3) * maxMatches);
        ctx.fillStyle = "#d32f2f";
        ctx.textAlign = "left";
        ctx.fillText(matchVal.toString(), width - paddingRight + 4, y + 3);
    }

    const monthNames = { "01":"Gen", "02":"Feb", "03":"Mar", "04":"Apr", "05":"Mag", "06":"Giu", "07":"Lug", "08":"Ago", "09":"Set", "10":"Ott", "11":"Nov", "12":"Dic" };

    const userPoints = [];
    const matchPoints = [];
    let lastRenderedMonth = "";

    dataPoints.forEach((p, i) => {
        const x = paddingLeft + (chartW / Math.max(1, dataPoints.length - 1)) * i;
        const yUser = paddingTop + chartH - (chartH * (p.users / maxUsers));
        const yMatch = paddingTop + chartH - (chartH * (p.matches / maxMatches));

        userPoints.push({ x, y: yUser });
        matchPoints.push({ x, y: yMatch });

        // Etichette dell'Asse X pulite per i Mesi
        const monthKey = p.rawDate ? p.rawDate.split('-')[1] : (p.date ? p.date.split('/')[1] : "");
        if (monthKey && monthKey !== lastRenderedMonth) {
            lastRenderedMonth = monthKey;
            const monthLabel = monthNames[monthKey] || monthKey;
            ctx.fillStyle = "#334155";
            ctx.font = "bold 9px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(monthLabel, x, height - 8);
        }
    });

    // CURVA MORBIDA 1: UTENTI GIORNALIERI (BLU #1976d2 - SCALA SX)
    window.drawSmoothTrendLine(ctx, userPoints, "#1976d2", "rgba(25, 118, 210, 0.1)");

    // CURVA MORBIDA 2: PARTITE GIOCATE (ROSSO #d32f2f - SCALA DX)
    window.drawSmoothTrendLine(ctx, matchPoints, "#d32f2f", "rgba(211, 47, 47, 0.1)");
};

window.drawSmoothTrendLine = function(ctx, points, color, fillColor) {
    if (!points || points.length === 0) return;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    if (points.length === 1) {
        ctx.arc(points[0].x, points[0].y, 2, 0, Math.PI * 2);
    } else {
        for (let i = 0; i < points.length - 1; i++) {
            const xc = (points[i].x + points[i + 1].x) / 2;
            const yc = (points[i].y + points[i + 1].y) / 2;
            ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
        }
        ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    }
    ctx.stroke();

    if (fillColor && points.length > 1) {
        const bottomY = ctx.canvas.height - 25;
        ctx.lineTo(points[points.length - 1].x, bottomY);
        ctx.lineTo(points[0].x, bottomY);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
    }
};

window.saveAdminUserLevel = async function() {
    if (!db || !window.isAdmin) return;
    const inputEl = document.getElementById('adminLevelUserInput');
    const inputStr = inputEl?.value.trim();
    const newLevel = parseInt(document.getElementById('adminLevelNumInput')?.value) || 1;

    if (!inputStr) return alert("⚠️ Inserisci l'Username o Alias dell'utente.");

    if (typeof showToast === 'function') showToast("Ricerca utente in corso...");

    try {
        const candidates = await window.findAdminUserCandidates(inputStr);

        if (!candidates || candidates.length === 0) {
            return alert(`❌ Nessun utente trovato per '${inputStr}'. Verifica la scrittura (es. @username o Alias) o inserisci direttamente l'ID Telegram.`);
        }

        let selectedUser = null;

        // 1. Se l'utente ha pre-selezionato un candidato specifico dai suggerimenti
        const preselectedId = inputEl?.dataset?.selectedId;
        if (preselectedId) {
            selectedUser = candidates.find(c => c.id === preselectedId) || candidates[0];
        }

        // 2. Se non c'è una pre-selezione, mostra la scelta se ci sono più corrispondenze
        if (!selectedUser) {
            if (candidates.length === 1) {
                selectedUser = candidates[0];
            } else {
                const listTxt = candidates.map((c, idx) => `${idx + 1}) ${c.name} ${c.username ? '(@' + c.username + ')' : ''} - ID: ${c.id} (Lv. attuale: ${c.level || 1})`).join('\n');
                const selIdx = prompt(`Trovati ${candidates.length} utenti corrispondenti per '${inputStr}':\n\n${listTxt}\n\nInserisci il numero dell'utente a cui assegnare il Livello ${newLevel} (da 1 a ${candidates.length}):`);
                if (!selIdx) return; // Annullato dall'utente
                const parsedIdx = parseInt(selIdx) - 1;
                if (!isNaN(parsedIdx) && candidates[parsedIdx]) {
                    selectedUser = candidates[parsedIdx];
                } else {
                    return alert("Selezione annullata o non valida.");
                }
            }
        }

        const targetId = selectedUser.id;
        const targetName = selectedUser.name;
        const currentLvl = selectedUser.level || 1;

        if (!confirm(`Confermi di voler assegnare il LIVELLO ${newLevel} a:\n\n👤 ${targetName} ${selectedUser.username ? '(@' + selectedUser.username + ')' : ''}\n🆔 Telegram ID: ${targetId}\n📊 Livello Attuale: ${currentLvl}\n➡️ Nuovo Livello: ${newLevel}`)) {
            return;
        }

        await Promise.all([
            db.ref(`users/${targetId}/level`).set(newLevel),
            db.ref(`users/${targetId}/course/current_lesson`).set(newLevel),
            db.ref(`users/${targetId}/course/completedLessons`).transaction(curr => {
                let arr = Array.isArray(curr) ? curr : [];
                for (let l = 1; l < newLevel; l++) {
                    if (!arr.includes(l)) arr.push(l);
                }
                return arr;
            })
        ]);

        alert(`✅ LIVELLO AGGIORNATO CON SUCCESSO!\n\nAll'utente '${targetName}' (ID: ${targetId}) è stato assegnato il Livello ${newLevel}!`);

        window._adminUsersListCache = null; // Invalida la cache per la ricerca successiva

        if (inputEl) {
            inputEl.value = '';
            delete inputEl.dataset.selectedId;
            delete inputEl.dataset.selectedName;
            delete inputEl.dataset.selectedLevel;
        }
        const suggestionsEl = document.getElementById('adminLevelUserSuggestions');
        if (suggestionsEl) {
            suggestionsEl.style.display = 'none';
            suggestionsEl.innerHTML = '';
        }
        const selectedInfoEl = document.getElementById('adminLevelSelectedInfo');
        if (selectedInfoEl) {
            selectedInfoEl.style.display = 'none';
            selectedInfoEl.innerHTML = '';
        }
    } catch(e) {
        console.error("Save Admin User Level Error:", e);
        alert("Errore assegnazione livello: " + e.message);
    }
};

window.loadedAdminBackupData = null;

window.loadAdminBackupJsonFile = function(e) {
    const file = e.target.files ? e.target.files[0] : null;
    const fileInfo = document.getElementById('adminBackupFileInfo');
    const searchSection = document.getElementById('adminBackupSearchSection');

    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = JSON.parse(evt.target.result);
            window.loadedAdminBackupData = data;
            const usersCount = Object.keys(data.users || data).length;
            if (fileInfo) fileInfo.textContent = `✅ Backup Caricato: ${file.name} (${usersCount} elementi)`;
            if (searchSection) searchSection.style.display = 'block';
            window.searchUserInBackupJson();
        } catch(err) {
            alert("❌ File JSON non valido: " + err.message);
        }
    };
    reader.readAsText(file);
};

window.searchUserInBackupJson = function() {
    const query = (document.getElementById('adminSearchBackupUser')?.value || "").trim().toLowerCase();
    const resultsContainer = document.getElementById('adminBackupSearchResults');
    if (!resultsContainer || !window.loadedAdminBackupData) return;

    resultsContainer.innerHTML = '';
    const usersMap = window.loadedAdminBackupData.users || window.loadedAdminBackupData;

    if (!usersMap || typeof usersMap !== 'object') {
        resultsContainer.innerHTML = '<p style="font-size:0.8em; color:var(--hint-color); text-align:center;">Nessun utente trovato nel file.</p>';
        return;
    }

    const matches = [];
    Object.entries(usersMap).forEach(([uid, uObj]) => {
        if (!uObj || typeof uObj !== 'object') return;
        const name = String(uObj.name || uObj.alias || "").toLowerCase();
        const username = String(uObj.username || "").toLowerCase();
        const call = String(uObj.activity_call || "").toLowerCase();
        const idStr = String(uid).toLowerCase();

        if (!query || name.includes(query) || username.includes(query) || call.includes(query) || idStr.includes(query)) {
            matches.push({ uid, ...uObj });
        }
    });

    if (matches.length === 0) {
        resultsContainer.innerHTML = '<p style="font-size:0.8em; color:var(--hint-color); text-align:center;">Nessun utente corrispondente alla ricerca.</p>';
        return;
    }

    matches.slice(0, 15).forEach(m => {
        const item = document.createElement('div');
        item.style.cssText = "background:rgba(255,255,255,0.05); padding:8px; border-radius:6px; border:1px solid var(--link-color); display:flex; justify-content:space-between; align-items:center; width:100%; box-sizing:border-box;";

        const dispName = m.alias || m.name || m.activity_call || "Utente";
        const levelNum = m.level || m.course?.current_lesson || m.course?.progress?.current_lesson || m.progression?.level || m.rpg_level || 1;
        const histCount = m.history ? Object.keys(m.history).length : 0;
        const safeDispName = (typeof window.escapeHtml === 'function') ? window.escapeHtml(dispName) : dispName;

        item.innerHTML = `
            <div style="text-align:left;">
                <b style="color:var(--champ-color); font-size:0.88em;">${safeDispName}</b> <small style="opacity:0.6;">(ID: ${m.uid})</small><br>
                <small style="font-size:0.75em; color:var(--hint-color);">Livello: ${levelNum} | Storico: ${histCount} Partite</small>
            </div>
            <button onclick="window.restoreSelectedUserToFirebase('${m.uid}')" class="action-btn-small btn-success" style="padding:4px 8px; font-size:0.75em; font-weight:bold; background:#00ff66; color:#000; border:none; cursor:pointer;">
                RIPRISTINA 🔄
            </button>
        `;
        resultsContainer.appendChild(item);
    });
};

window.restoreSelectedUserToFirebase = async function(targetUid) {
    if (!db || !window.isAdmin || !window.loadedAdminBackupData) return;
    const usersMap = window.loadedAdminBackupData.users || window.loadedAdminBackupData;
    const userData = usersMap[targetUid];

    if (!userData) return alert("❌ Dati utente non trovati nel backup.");

    // Ricava e normalizza il livello utente ovunque sia salvato nel JSON (root, corso, progresso o rpg)
    const restoredLevel = userData.level ||
                          userData.course?.current_lesson ||
                          userData.course?.progress?.current_lesson ||
                          userData.progression?.level ||
                          userData.rpg_level ||
                          1;

    userData.level = restoredLevel;
    if (!userData.course) userData.course = {};
    userData.course.current_lesson = restoredLevel;
    if (!userData.course.progress) userData.course.progress = {};
    userData.course.progress.current_lesson = restoredLevel;

    if (!confirm(`Vuoi RIPRISTINARE L'UTENTE '${userData.alias || userData.name || targetUid}' (ID: ${targetUid}) su Firebase con LIVELLO ${restoredLevel}?`)) return;

    if (typeof showToast === 'function') showToast("Ripristino utente su Firebase in corso...");

    try {
        await db.ref(`users/${targetUid}`).set(userData);
        if (userData.activity_call) {
            await db.ref(`activity_cwg/registered_calls/${userData.activity_call}`).set(true).catch(() => {});
        }
        alert(`✅ UTENTE RIPRISTINATO CON SUCCESSO!\n\nL'utente '${userData.alias || userData.name}' (ID: ${targetUid}) è stato ripristinato sul database con Livello ${restoredLevel} e tutto il suo storico!`);
    } catch(err) {
        alert("Errore ripristino: " + err.message);
    }
};

// --- LISTA STANZE (SPOSTATO IN SOCIAL_MANAGER.JS) ---
