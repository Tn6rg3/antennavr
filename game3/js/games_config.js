// js/games_config.js

// --- ALGORITMO SHUFFLE ROBUSTO (FISHER-YATES) ---
function fisherYatesShuffle(array) {
    if (!Array.isArray(array)) return [];
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

window.getLocalDateString = function(dateObj = new Date()) {
    const d = new Date(dateObj);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

window.normalizeAccents = function(str) {
    if (!str) return "";
    let s = String(str).trim();

    // 1. Convertiamo minuscole/maiuscole con apostrofo (a', e', i', o', u', A', E', I', O', U')
    s = s.replace(/a['’]/gi, 'À');
    s = s.replace(/e['’]/gi, 'È');
    s = s.replace(/i['’]/gi, 'Ì');
    s = s.replace(/o['’]/gi, 'Ò');
    s = s.replace(/u['’]/gi, 'Ù');

    // 2. Convertiamo tutte le minuscole accentate e varianti
    s = s.replace(/[àáâäãå]/g, 'À');
    s = s.replace(/[èéêë]/g, 'È');
    s = s.replace(/[ìíîï]/g, 'Ì');
    s = s.replace(/[òóôöõø]/g, 'Ò');
    s = s.replace(/[ùúûü]/g, 'Ù');

    // 3. Portiamo in Maiuscolo e convertiamo le maiuscole accentate e varianti
    s = s.toUpperCase();
    s = s.replace(/[ÁÂÄÃÅ]/g, 'À');
    s = s.replace(/[ÉÊË]/g, 'È');
    s = s.replace(/[ÍÎÏ]/g, 'Ì');
    s = s.replace(/[ÓÔÖÕØ]/g, 'Ò');
    s = s.replace(/[ÚÛÜ]/g, 'Ù');

    return s;
};

// --- GESTIONE SLOT SFIDA TRIPLA GIORNALIERA ---
window.getTriDailySlot = function(dateObj = new Date()) {
    const hour = dateObj.getHours();
    if (hour >= 6 && hour < 12) {
        return {
            id: 'morning',
            labelIt: 'Mattina',
            labelEn: 'Morning',
            icon: '☀️',
            wordCount: 10,
            wpmStep: 3,
            defaultWpm: 15,
            seedSuffix: '_01'
        };
    } else if (hour >= 12 && hour < 18) {
        return {
            id: 'afternoon',
            labelIt: 'Pomeriggio',
            labelEn: 'Afternoon',
            icon: '🌤️',
            wordCount: 15,
            wpmStep: 2,
            defaultWpm: 15,
            seedSuffix: '_02'
        };
    } else if (hour >= 18 && hour < 24) {
        return {
            id: 'evening',
            labelIt: 'Sera',
            labelEn: 'Evening',
            icon: '🌙',
            wordCount: 20,
            wpmStep: 1,
            defaultWpm: 15,
            seedSuffix: '_03'
        };
    } else {
        return {
            id: 'night',
            labelIt: 'Notte (Riposo)',
            labelEn: 'Night (Rest)',
            icon: '🌌',
            wordCount: 0,
            wpmStep: 0,
            defaultWpm: 15,
            seedSuffix: '_00'
        };
    }
};

window.GAME_MODES = {
    "tri_daily": {
        id: "tri_daily",
        titleIt: "Sfida Tripla Giornaliera",
        titleEn: "Triple Daily Challenge",
        icon: "🏆",
        defaultWpm: 15,
        defaultWordCount: 10,
        wpmConfigurable: false,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts, options) {
            return window.getTriDailyWords ? window.getTriDailyWords(num) : [];
        }
    },
    "standard": {
        id: "standard",
        titleIt: "Parole Comuni",
        titleEn: "Common Words",
        icon: "🔤",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            let list = (dicts && Array.isArray(dicts.master) && dicts.master.length > 0)
                ? dicts.master
                : ["RADIO", "MORSE", "TELEGRAFIA", "SEGNALE", "ANTENNA"];

            const targetLen = parseInt(options?.wordLength) || 0;
            if (targetLen > 0) {
                const filtered = list.filter(w => w.length === targetLen);
                if (filtered.length > 0) {
                    list = filtered;
                } else {
                    console.warn(`Nessuna parola di lunghezza ${targetLen} trovata.`);
                    if (typeof showToast === 'function') {
                        showToast(`⚠️ Nessuna parola di lunghezza ${targetLen} nel dizionario!`);
                    }
                }
            }

            return fisherYatesShuffle(list).slice(0, num).map(w => String(w).toUpperCase());
        }
    },
    "standard_plus": {
        id: "standard_plus",
        titleIt: "Parole Comuni +",
        titleEn: "Common Words +",
        icon: "➕",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            let list = (dicts && Array.isArray(dicts.master) && dicts.master.length > 0)
                ? dicts.master
                : ["RADIO", "MORSE", "TELEGRAFIA", "SEGNALE", "ANTENNA"];

            const targetLen = parseInt(options?.wordLength) || 0;
            if (targetLen > 0) {
                const filtered = list.filter(w => w.length === targetLen);
                if (filtered.length > 0) {
                    list = filtered;
                } else {
                    console.warn(`Nessuna parola di lunghezza ${targetLen} trovata (Plus).`);
                    if (typeof showToast === 'function') {
                        showToast(`⚠️ Nessuna parola di lunghezza ${targetLen} nel dizionario!`);
                    }
                }
            }

            const groupSize = parseInt(options?.groupSize) || 2;
            const totalNeeded = num * groupSize;
            const shuffled = fisherYatesShuffle(list);

            // Se il dizionario è piccolo, lo duplichiamo per coprire la richiesta
            let source = [...shuffled];
            while (source.length < totalNeeded) source = source.concat(fisherYatesShuffle(list));

            let groups = [];
            for (let i = 0; i < num; i++) {
                let group = [];
                for (let j = 0; j < groupSize; j++) {
                    group.push(source[i * groupSize + j]);
                }
                groups.push(group.join(" ").toUpperCase());
            }
            return groups;
        }
    },
    "target_training": {
        id: "target_training",
        titleIt: "Allenamento Mirato (Statistiche)",
        titleEn: "Targeted Training (Stats)",
        icon: "🎯",
        defaultWpm: 20,
        defaultWordCount: 15,
        wpmConfigurable: false,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            const master = (dicts && Array.isArray(dicts.master) && dicts.master.length > 0) ? dicts.master : ["RADIO", "MORSE", "TELEGRAFIA"];
            const stats = options?.stats || {};

            // 1. ESTRAZIONE ERRORI MULTILIVELLO
            const charStats = stats.charStats || {};
            const wordErrors = stats.wordErrors || {};
            const bigramErrors = stats.bigramErrors || {};
            const trigramErrors = stats.trigramErrors || {};
            const quadgramErrors = stats.quadgramErrors || {};

            // 1a. Caratteri Critici (Acc < 85%)
            const criticalChars = Object.entries(charStats)
                .map(([char, d]) => {
                    const dbChar = (typeof window.firebaseUnescape === 'function') ? window.firebaseUnescape(char) : char.replace(/_dot_/g, '.');
                    return { char: dbChar.toUpperCase(), acc: (d.attempts > 0 ? (d.attempts - d.errors) / d.attempts : 1), attempts: d.attempts };
                })
                .filter(c => c.attempts >= 3 && c.acc < 0.85)
                .sort((a,b) => a.acc - b.acc)
                .slice(0, 10);

            // 1b. Sequenze Critiche (N-grammi con almeno 2 errori)
            const getCritNGrams = (node, minErr) => Object.entries(node || {})
                .filter(e => (e[1].count || e[1]) >= minErr)
                .map(e => e[0].toUpperCase());

            const critQuads = getCritNGrams(quadgramErrors, 2);
            const critTris = getCritNGrams(trigramErrors, 2);
            const critBis = getCritNGrams(bigramErrors, 3);
            const critWords = Object.entries(wordErrors)
                .filter(e => (e[1].count || e[1]) >= 2)
                .map(e => e[0].toUpperCase());

            if (criticalChars.length === 0 && critWords.length === 0 && critTris.length === 0) {
                return fisherYatesShuffle(master).slice(0, num).map(w => w.toUpperCase());
            }

            // 2. ALGORITMO DI SCORING POTENZIATO
            let weightedWords = master.map(word => {
                const w = word.toUpperCase();
                let score = 0;

                // Peso massimo se è una parola che abbiamo già sbagliato
                if (critWords.includes(w)) score += 100;

                // Pesi per sequenze (più sono lunghe, più sono importanti)
                critQuads.forEach(q => { if (w.includes(q)) score += 50; });
                critTris.forEach(t => { if (w.includes(t)) score += 30; });
                critBis.forEach(b => { if (w.includes(b)) score += 15; });

                // Pesi per caratteri singoli
                criticalChars.forEach(c => {
                    if (w.includes(c.char)) {
                        // Il punteggio aumenta se l'accuratezza sul carattere è molto bassa
                        score += Math.round((1 - c.acc) * 40);
                    }
                });

                return { word: w, score: score };
            }).filter(obj => obj.score > 0);

            // 3. SELEZIONE E DIVERSIFICAZIONE
            let finalWords = [];

            // Inseriamo prioritariamente le parole con score più alto
            weightedWords.sort((a, b) => b.score - a.score || Math.random() - 0.5);

            // Prendiamo un mix per non essere ripetitivi
            const topPool = weightedWords.slice(0, Math.max(num, 30));
            finalWords = fisherYatesShuffle(topPool).slice(0, num).map(obj => obj.word);

            // Fallback se non ci sono abbastanza parole mirate
            if (finalWords.length < num) {
                const needed = num - finalWords.length;
                const extra = fisherYatesShuffle(master).slice(0, needed).map(w => w.toUpperCase());
                finalWords = finalWords.concat(extra);
            }

            return finalWords;
        }
    },
    "perfection": {
        id: "perfection",
        titleIt: "Perfezione (Zero Errori)",
        titleEn: "Perfection (Zero Errors)",
        icon: "🎯",
        defaultWpm: 20,
        defaultWordCount: 20,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: false,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            let list = (dicts && Array.isArray(dicts.master) && dicts.master.length > 0)
                ? dicts.master
                : ["RADIO", "MORSE", "TELEGRAFIA", "SEGNALE", "ANTENNA"];

            const targetLen = parseInt(options?.wordLength) || 0;
            if (targetLen > 0) {
                const filtered = list.filter(w => w.length === targetLen);
                if (filtered.length > 0) list = filtered;
            }

            return fisherYatesShuffle(list).slice(0, num).map(w => String(w).toUpperCase());
        }
    },
    "conquest": {
        id: "conquest",
        titleIt: "Conquista (Tiro alla Fune)",
        titleEn: "Conquest (Tug of War)",
        icon: "⚔️",
        defaultWpm: 20,
        defaultWordCount: 50,
        wpmConfigurable: true,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: true,
        generateWords: function(num, dicts) {
            const master = (dicts && Array.isArray(dicts.master) && dicts.master.length > 0) 
                ? dicts.master 
                : ["RADIO", "MORSE", "TELEGRAFIA", "SEGNALE", "ANTENNA"];
            return fisherYatesShuffle(master).slice(0, num).map(w => String(w).toUpperCase());
        }
    },
    "callsign": {
        id: "callsign",
        titleIt: "Nominativi (CW Freak)",
        titleEn: "Callsigns (CW Freak)",
        icon: "🎙️",
        defaultWpm: 25,
        defaultWordCount: 25,
        wpmConfigurable: false,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) {
            let words = [];
            for (let j = 0; j < num; j++) {
                if (typeof window.generateRealisticCallsign === 'function') {
                    words.push(window.generateRealisticCallsign());
                } else {
                    words.push("IK1ABC");
                }
            }
            return words;
        }
    },
    "pingpong": {
        id: "pingpong",
        titleIt: "Ping Pong",
        titleEn: "Ping Pong",
        icon: "🏓",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) {
            return []; // In Ping Pong le parole vengono scelte e decodificate tra i giocatori
        }
    },
    "chars": {
        id: "chars",
        titleIt: "Caratteri Singoli",
        titleEn: "Single Characters",
        icon: "⌨️",
        defaultWpm: 20,
        defaultWordCount: 20,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            const charSetType = options?.charSetType || (document.getElementById('groupCharSetInput')?.value) || 'letters';
            const groupLength = parseInt(options?.groupLength || document.getElementById('charsGroupLengthInput')?.value) || 1;

            let pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
            if (charSetType === 'numbers') {
                pool = "0123456789";
            } else if (charSetType === 'alphanumeric') {
                pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            } else if (charSetType === 'mixed' || charSetType === 'full') {
                pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,/?=-+@!:;()\"'";
            }

            // Caratteri potenziati selezionati dall'utente (con frequenza maggiorata)
            const boostedChars = (window.selectedWeightedChars && window.selectedWeightedChars.size > 0)
                ? Array.from(window.selectedWeightedChars).filter(c => pool.includes(c))
                : [];

            const boostPercent = parseInt(document.getElementById('charsBoostPercentInput')?.value) || 40;

            let groups = [];
            for (let i = 0; i < num; i++) {
                let grp = "";
                for (let j = 0; j < groupLength; j++) {
                    const roll = Math.random() * 100;
                    if (boostedChars.length > 0 && roll < boostPercent) {
                        grp += boostedChars[Math.floor(Math.random() * boostedChars.length)];
                    } else {
                        grp += pool[Math.floor(Math.random() * pool.length)];
                    }
                }
                groups.push(grp);
            }
            return groups;
        }
    },
    "quiz": {
        id: "quiz",
        titleIt: "Quiz",
        titleEn: "Quiz",
        icon: "❓",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: false,
        spacingConfigurable: true,
        generateWords: function(num, dicts) {
            return []; // Generato separatamente dalla logica del quiz
        }
    },
    "custom": {
        id: "custom",
        titleIt: "Personale",
        titleEn: "Personal",
        icon: "📖",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts) {
            if (dicts && Array.isArray(dicts.custom) && dicts.custom.length > 0) {
                return fisherYatesShuffle(dicts.custom).slice(0, num).map(w => String(w).toUpperCase());
            }
            return ["RADIO", "MORSE", "TELEGRAFIA", "SEGNALE", "ANTENNA"];
        }
    },
    "arcade": {
        id: "arcade",
        titleIt: "Arcade (Pioggia) 🕹️",
        titleEn: "Arcade (Rain) 🕹️",
        icon: "🕹️",
        defaultWpm: 20,
        defaultWordCount: 0, // Illimitato
        wpmConfigurable: false,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) {
            return []; // Gestito internamente da arcade_manager
        }
    },
    "la_torre": {
        id: "la_torre",
        titleIt: "La Torre (Scalata) 🗼",
        titleEn: "The Tower (Climb) 🗼",
        icon: "🗼",
        defaultWpm: 12,
        defaultWordCount: 0,
        wpmConfigurable: false,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    },
    "memory_cw": {
        id: "memory_cw",
        titleIt: "Gioco delle Coppie (Memory CW) 🧩",
        titleEn: "Memory CW (Card Pairs) 🧩",
        icon: "🧩",
        defaultWpm: 20,
        defaultWordCount: 16,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    },
    "code_groups": {
        id: "code_groups",
        titleIt: "Gruppi di 5 Caratteri",
        titleEn: "5-Character Code Groups",
        icon: "🔤",
        defaultWpm: 20,
        defaultWordCount: 10,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: true,
        spacingConfigurable: true,
        generateWords: function(num, dicts, options) {
            const charSetType = options?.charSetType || (document.getElementById('groupCharSetInput')?.value) || 'letters';
            let pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
            if (charSetType === 'numbers') {
                pool = "0123456789";
            } else if (charSetType === 'alphanumeric') {
                pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
            } else if (charSetType === 'mixed') {
                pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,/?=-:;()@+";
            }

            let groups = [];
            for (let i = 0; i < num; i++) {
                let grp = "";
                for (let j = 0; j < 5; j++) {
                    grp += pool[Math.floor(Math.random() * pool.length)];
                }
                groups.push(grp);
            }
            return groups;
        }
    },
    "groups_tx": {
        id: "groups_tx",
        titleIt: "Trasmissione Gruppi",
        titleEn: "Groups Transmission",
        icon: "📻",
        defaultWpm: 20,
        defaultWordCount: 4,
        wpmConfigurable: true,
        wordCountConfigurable: true,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    },
    "real_tx": {
        id: "real_tx",
        titleIt: "Ricezione Audio (Tasto Reale)",
        titleEn: "Audio Reception (Real Key)",
        icon: "🎤",
        defaultWpm: 20,
        defaultWordCount: 0,
        wpmConfigurable: true,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    },
    "caccia_qso": {
        id: "caccia_qso",
        titleIt: "Caccia QSO (Simulatore Radio HF 40m)",
        titleEn: "QSO Hunt (HF Radio Simulator)",
        icon: "📻",
        defaultWpm: 20,
        defaultWordCount: 0,
        wpmConfigurable: true,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    },
    "qso": {
        id: "qso",
        titleIt: "QSO Telegrafico (P2P)",
        titleEn: "Telegraphic QSO (P2P)",
        icon: "📻",
        defaultWpm: 20,
        defaultWordCount: 0,
        wpmConfigurable: true,
        wordCountConfigurable: false,
        fixedSpeedAllowed: false,
        spacingConfigurable: false,
        generateWords: function(num, dicts) { return []; }
    }
};

// --- LOGICA GLOBALE E CENTRALE PER IL CALCOLO PUNTEGGI ---
window.calculateGamePoints = function(currentMode, currentWord, userWord, wpm, reactionMs, levDist, usedReplay) {
    let points = 0;
    let scoreColor = "#999999";
    
    // Guardie di sicurezza sui parametri in ingresso
    const realStr = String(currentWord || "").toUpperCase();
    const typedStr = String(userWord || "").toUpperCase();
    const safeWpm = Math.max(5, Number(wpm) || 20);
    const safeReactionMs = Math.max(0, Number(reactionMs) || 0);
    const safeLevDist = Math.max(0, Number(levDist) || 0);

    const effectiveMode = (currentMode === 'chars' || (currentMode === 'custom_contest' && window.currentCustomContestSettings?.mode === 'chars')) ? 'chars' : currentMode;

    if (effectiveMode === 'chars') {
        if (typedStr === realStr && realStr.length > 0) { 
            // Punti per carattere proporzionali al livello WPM del carattere (WPM piu elevati generano punteggi nettamente piu alti)
            const baseCharPoints = Math.round(Math.pow(safeWpm, 1.8) * 4);
            let timeMultiplier = 1.0;

            if (safeReactionMs > 0 && safeReactionMs < 1000) {
                timeMultiplier = 1.15;
            } else if (safeReactionMs > 2500) {
                timeMultiplier = 0.85;
            }

            points = Math.max(50, Math.round(baseCharPoints * timeMultiplier));
            scoreColor = "#4caf50"; 
        } else { 
            points = 0; 
            scoreColor = "#d32f2f"; 
        }
    } else {
        const basePoints = (Math.pow(safeWpm, 2) * realStr.length) / (10 * Math.pow(safeLevDist + 1, 2)); 
        const estimatedAudioMs = (realStr.length * 60 / safeWpm) * 1000; 
        let timeMultiplier = 1.0;
        
        if (safeReactionMs > (estimatedAudioMs + 2000)) {
            timeMultiplier = Math.max(0.5, 1.0 - ((safeReactionMs - (estimatedAudioMs + 2000)) / 20000)); 
        } else if (safeReactionMs < estimatedAudioMs && safeLevDist === 0) {
            timeMultiplier = 1.1;
        }
        
        points = Math.round(basePoints * timeMultiplier); 
        
        if (safeLevDist === 0) {
            scoreColor = usedReplay ? "#999999" : "#4caf50";
        } else if (safeLevDist === 1) {
            scoreColor = "#ff9800";
        } else {
            scoreColor = "#d32f2f";
        }
        
        if (usedReplay) {
            points = 0;
        }
    }
    
    return { points, scoreColor };
};
