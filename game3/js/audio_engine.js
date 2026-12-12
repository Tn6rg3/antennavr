// js/audio_engine.js

window.morseDict = {
    'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.', 'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..', 'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.', 'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-', 'Y': '-.--', 'Z': '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.','/': '-..-.',
    '=': '-...-',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', '\'': '.----.',
    'À': '.--.-', 'Á': '.--.-', 'È': '..-..', 'É': '..-..', 'Ê': '..-..', 'Ë': '..-..', 'Ì': '.---.', 'Í': '.---.', 'Î': '.---.', 'Ï': '.---.', 'Ò': '---.', 'Ó': '---.', 'Ô': '---.', 'Ö': '---.', 'Ù': '..--', 'Ú': '..--', 'Û': '..--', 'Ü': '..--'
};

window.activeOscillators = [];
window.preOscLocal = null;
window.preGainLocal = null;
window.preOscRemote = null;
window.preGainRemote = null;

window.morsePlayToken = 0;
window.btKeepAliveOsc = null;
window.iosSpeakerUnlocked = false;

window.unlockIosAudioSpeaker = function() {
    if (window.iosSpeakerUnlocked) return;

    try {
        if (window.audioCtx && window.audioCtx.state === 'suspended') {
            window.audioCtx.resume();
        }

        // Dummy silent audio track per forzare la categoria Playback su iOS (Speaker attivo anche in modalità Silenzioso)
        const silentWav = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAARKwAAESsAAAABAAgAZGF0YQAAAAA=";
        const dummyAudio = new Audio();
        dummyAudio.src = silentWav;
        dummyAudio.setAttribute('playsinline', 'true');
        dummyAudio.setAttribute('webkit-playsinline', 'true');

        const playPromise = dummyAudio.play();
        if (playPromise !== undefined) {
            playPromise.then(() => {
                window.iosSpeakerUnlocked = true;
                console.log("iOS Audio: Speaker sbloccato con successo (Playback Mode)");
            }).catch(() => {});
        }
    } catch(e) {}
};

// Colleghiamo lo sblocco speaker ed il resume al primo tocco/click dell'utente
if (typeof window !== 'undefined') {
    ['touchstart', 'touchend', 'click', 'mousedown', 'keydown'].forEach(evt => {
        window.addEventListener(evt, () => {
            window.resumeAudioContext();
            window.unlockIosAudioSpeaker();
        }, { passive: true });
    });
}

window.resumeAudioContext = function() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!window.audioCtx || window.audioCtx.state === 'closed') {
            window.audioCtx = new AudioContext({ latencyHint: 'interactive' });
        }
        if (window.audioCtx.state === 'suspended' || window.audioCtx.state === 'interrupted') {
            window.audioCtx.resume();
        }
    } catch(e) {}

    if (typeof audioCtx !== 'undefined' && audioCtx) {
        try {
            if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') audioCtx.resume();
        } catch(e) {}
    }
};

function initPersistentOscillators() {
    window.resumeAudioContext();
    if (!window.audioCtx) return;
    if (!window.preOscLocal) {
        window.preOscLocal = window.audioCtx.createOscillator();
        window.preGainLocal = window.audioCtx.createGain();
        window.preOscLocal.connect(window.preGainLocal).connect(window.audioCtx.destination);
        window.preGainLocal.gain.value = 0;
        window.preOscLocal.start();
    }
    if (!window.preOscRemote) {
        window.preOscRemote = window.audioCtx.createOscillator();
        window.preGainRemote = window.audioCtx.createGain();
        window.preOscRemote.connect(window.preGainRemote).connect(window.audioCtx.destination);
        window.preGainRemote.gain.value = 0;
        window.preOscRemote.start();
    }
}

// --- CANALE LOCALE (TRASMISSIONE / TOUCH / MOUSE) ---
window.startTone = function(freq) {
    initPersistentOscillators();
    if (!window.preGainLocal) return;

    const f = freq || window.currentTone || 600;
    const now = window.audioCtx.currentTime;

    window.preOscLocal.frequency.setValueAtTime(f, now);
    window.preGainLocal.gain.cancelScheduledValues(now);
    window.preGainLocal.gain.setValueAtTime(window.preGainLocal.gain.value, now);
    // Rampa "Koch" a 5ms: netta ma senza click
    window.preGainLocal.gain.linearRampToValueAtTime(0.5, now + 0.005);

    if (window.currentMode === 'qso' && typeof window.sendQsoEvent === 'function') {
        window.sendQsoEvent('DN', f);
    }
};

window.stopTone = function() {
    if (!window.preGainLocal) return;
    const now = window.audioCtx.currentTime;
    window.preGainLocal.gain.cancelScheduledValues(now);
    window.preGainLocal.gain.setValueAtTime(window.preGainLocal.gain.value, now);
    window.preGainLocal.gain.linearRampToValueAtTime(0, now + 0.005);

    if (window.currentMode === 'qso' && typeof window.sendQsoEvent === 'function') {
        window.sendQsoEvent('UP', 0);
    }
};

// --- CANALE REMOTO (RICEZIONE PARTNER) ---
window.startRemoteTone = function(freq, delaySec = 0) {
    initPersistentOscillators();
    if (!window.preGainRemote) return;

    // Evitiamo di far ripartire la rampa se il tono è già attivo (previene click da eventi duplicati)
    if (window.qsoState.remoteIsOn && Math.abs(window.preOscRemote.frequency.value - freq) < 1) return;
    window.qsoState.remoteIsOn = true;

    const f = freq || window.currentTone || 600;
    const now = window.audioCtx.currentTime;
    const startTime = now + delaySec;

    window.preGainRemote.gain.cancelScheduledValues(startTime);
    window.preOscRemote.frequency.setValueAtTime(f, startTime);
    // setTargetAtTime crea una rampa esponenziale naturale e senza click
    window.preGainRemote.gain.setTargetAtTime(0.5, startTime, 0.003);

    setTimeout(() => {
        const indicator = document.getElementById('qsoRxIndicator');
        if (indicator) indicator.style.backgroundColor = "var(--champ-color)";
    }, delaySec * 1000);
};

window.stopRemoteTone = function(delaySec = 0) {
    if (!window.preGainRemote || !window.qsoState.remoteIsOn) return;
    window.qsoState.remoteIsOn = false;

    const now = window.audioCtx.currentTime;
    const stopTime = now + delaySec;

    window.preGainRemote.gain.cancelScheduledValues(stopTime);
    // Chiusura esponenziale ultra-dolce (costante di tempo 3ms)
    window.preGainRemote.gain.setTargetAtTime(0, stopTime, 0.003);

    setTimeout(() => {
        const indicator = document.getElementById('qsoRxIndicator');
        if (indicator) indicator.style.backgroundColor = "#333";
    }, delaySec * 1000);
};

window.stopAllMorseAudio = function() {
    window.morsePlayToken++;
    if (window.activeOscillators) {
        window.activeOscillators.forEach(osc => { try { osc.stop(); osc.disconnect(); } catch(e) {} });
        window.activeOscillators = [];
    }
    const now = window.audioCtx.currentTime;
    if (window.preGainLocal) window.preGainLocal.gain.linearRampToValueAtTime(0, now + 0.005);
    if (window.preGainRemote) window.preGainRemote.gain.linearRampToValueAtTime(0, now + 0.005);
};

window.startBluetoothKeepAlive = function() {
    window.resumeAudioContext();
    if (window.btKeepAliveOsc) return;
    try {
        const osc = window.audioCtx.createOscillator();
        const gain = window.audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.value = 30; gain.gain.value = 0.0005;
        osc.connect(gain).connect(window.audioCtx.destination);
        osc.start(); window.btKeepAliveOsc = osc;
    } catch(e) {}
};

window.playBeep = function(freq, duration) {
    window.resumeAudioContext();
    try {
        const osc = window.audioCtx.createOscillator();
        const gain = window.audioCtx.createGain();
        osc.frequency.value = freq;
        osc.connect(gain).connect(window.audioCtx.destination);
        const time = window.audioCtx.currentTime;
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.3, time + 0.005);
        gain.gain.setValueAtTime(0.3, time + duration - 0.005);
        gain.gain.linearRampToValueAtTime(0, time + duration);
        osc.start(time);
        osc.stop(time + duration + 0.1);
    } catch(e) {}
};

window.playNotificationSound = function() {
    if (typeof gameRunning !== 'undefined' && gameRunning) return;
    window.resumeAudioContext();
    window.playBeep(880, 0.08);
    setTimeout(() => window.playBeep(1100, 0.1), 120);
};

window.parseTextWithProsigns = function(text) {
    if (!text) return [];
    const tokens = [];
    const regex = /<([A-Z0-9]+)>/gi;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            const normalPart = text.slice(lastIndex, match.index);
            for (let c of normalPart) {
                tokens.push({ type: 'char', char: c });
            }
        }

        const prosignStr = match[1].toUpperCase();
        let combinedMorse = "";
        for (let c of prosignStr) {
            const seq = window.morseDict[c] || "";
            combinedMorse += seq;
        }

        if (combinedMorse.length > 0) {
            tokens.push({ type: 'prosign', raw: match[0], morseSeq: combinedMorse });
        } else {
            for (let c of match[0]) {
                tokens.push({ type: 'char', char: c });
            }
        }

        lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
        const remaining = text.slice(lastIndex);
        for (let c of remaining) {
            tokens.push({ type: 'char', char: c });
        }
    }

    return tokens;
};

window.playMorseAudio = function(text, wpm, forcePlay = false) {
    return new Promise(resolve => {
        window.resumeAudioContext();
        window.startBluetoothKeepAlive();
        if (!forcePlay && !gameRunning) { resolve(); return; }
        window.stopAllMorseAudio();
        const currentToken = window.morsePlayToken;

        const safeWpm = Math.max(5, Math.min(200, Number(wpm) || 20));
        let charUnit = 1.2 / safeWpm;
        let effSpaceWpm = (window.charSpaceWpm && window.charSpaceWpm < safeWpm) ? window.charSpaceWpm : safeWpm;
        let spaceUnit = 1.2 / effSpaceWpm;
        let wordMult = window.wordSpaceMult || 1.0;
        let time = window.audioCtx.currentTime + 0.03;

        // Rampa d'attacco/stacco dinamica basata sui WPM (max 4ms a bassa velocità, fino a 1ms a 200 WPM per evitare clipping)
        const rampTime = Math.min(0.004, charUnit * 0.25);

        const tokens = window.parseTextWithProsigns(text);

        for (let item of tokens) {
            if (currentToken !== window.morsePlayToken || (!forcePlay && !gameRunning && !isBrActive)) break;

            if (item.type === 'prosign') {
                const morseSeq = item.morseSeq;
                for (let i = 0; i < morseSeq.length; i++) {
                    if (currentToken !== window.morsePlayToken || (!forcePlay && !gameRunning && !isBrActive)) break;
                    let symbol = morseSeq[i];
                    const duration = (symbol === '-') ? (3 * charUnit) : charUnit;

                    const osc = window.audioCtx.createOscillator();
                    const gain = window.audioCtx.createGain();
                    osc.type = 'sine';
                    osc.frequency.value = parseInt(window.currentTone) || 600;

                    osc.connect(gain).connect(window.audioCtx.destination);

                    gain.gain.setValueAtTime(0, time);
                    gain.gain.linearRampToValueAtTime(0.5, time + rampTime);
                    gain.gain.setValueAtTime(0.5, time + duration - rampTime);
                    gain.gain.linearRampToValueAtTime(0, time + duration);

                    osc.start(time);
                    osc.stop(time + duration + 0.02);

                    osc.onended = () => {
                        try { osc.disconnect(); gain.disconnect(); } catch(e) {}
                    };

                    window.activeOscillators.push(osc);
                    time += duration;
                    if (i < morseSeq.length - 1) time += charUnit;
                }
                time += (3 * spaceUnit);
            } else {
                const char = item.char;
                const morseSeq = window.morseDict[char] || window.morseDict[char.toUpperCase()];

                if (morseSeq) {
                    for (let i = 0; i < morseSeq.length; i++) {
                        if (currentToken !== window.morsePlayToken || (!forcePlay && !gameRunning && !isBrActive)) break;
                        let symbol = morseSeq[i];
                        const duration = (symbol === '-') ? (3 * charUnit) : charUnit;

                        const osc = window.audioCtx.createOscillator();
                        const gain = window.audioCtx.createGain();
                        osc.type = 'sine';
                        osc.frequency.value = parseInt(window.currentTone) || 600;

                        osc.connect(gain).connect(window.audioCtx.destination);

                        gain.gain.setValueAtTime(0, time);
                        gain.gain.linearRampToValueAtTime(0.5, time + rampTime);
                        gain.gain.setValueAtTime(0.5, time + duration - rampTime);
                        gain.gain.linearRampToValueAtTime(0, time + duration);

                        osc.start(time);
                        osc.stop(time + duration + 0.02);

                        osc.onended = () => {
                            try { osc.disconnect(); gain.disconnect(); } catch(e) {}
                        };

                        window.activeOscillators.push(osc);
                        time += duration;
                        if (i < morseSeq.length - 1) time += charUnit;
                    }
                    time += (3 * spaceUnit);
                } else if (char === ' ') {
                    let totalWordSpace = (7 * spaceUnit) * wordMult;
                    let remainingSpace = totalWordSpace - (3 * spaceUnit);
                    time += Math.max(0, remainingSpace);
                }
            }
        }

        const remainingMs = Math.max(0, (time - window.audioCtx.currentTime) * 1000);
        setTimeout(() => {
            if (currentToken === window.morsePlayToken) resolve();
        }, remainingMs);
    });
};
