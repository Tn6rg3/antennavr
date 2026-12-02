// js/caccia_qso_manager.js - Simulatore Radio HF 40m & Contest "Caccia QSO" (S&P, RUN, SO2R Stereo Hard-Split)

(function() {
    'use strict';

    function createRadioState(id, defaultMode, defaultFreqHz) {
        return {
            id: id,
            active: id === 'left',
            mode: defaultMode,       // 'search_pounce' | 'run'
            vfoFreqHz: defaultFreqHz,
            vfoKnobAngle: 0,
            stations: [],
            currentQsoStep: 'IDLE',  // IDLE, LISTENING, CALL_MATCHED, COMPLETED
            activeStation: null,
            busGain: null,           // Bus audio dedicato del singolo ricevitore
            toLeftGain: null,        // Routing verso orecchio SX (Canale 0)
            toRightGain: null,       // Routing verso orecchio DX (Canale 1)
            noiseNode: null,
            noiseFilter: null,
            noiseGain: null
        };
    }

    // State globale della Stazione Radio Caccia QSO
    window.cacciaQsoState = {
        radioOn: false,
        subMode: 'search_pounce', // 'search_pounce' | 'run' | 'so2r'
        sessionDurationSec: 600,
        timeRemainingSec: 600,
        qsoCompletedCount: 0,
        totalPoints: 0,
        logbook: [],
        timerInterval: null,
        audioCtx: null,
        mergerNode: null,         // ChannelMergerNode(2) per separazione L/R fisica
        isVfoDragging: false,
        vfoLastTouchAngle: 0,
        transmittingRadio: null,  // null | 'left' | 'right' (Interlock TX)
        mySerialNum: 1,
        radios: {
            left: createRadioState('left', 'search_pounce', 7034000),
            right: createRadioState('right', 'run', 7015000)
        }
    };

    /**
     * AGGIORNA LA MATRICE STEREO (L/R) IN TEMPO REALE
     * - In SO2R: SX (S&P) -> solo canale 0 | DX (RUN) -> solo canale 1
     * - In S&P o RUN singolo: radio principale -> entrambi i canali (centro)
     */
    function applyAudioRouting() {
        const state = window.cacciaQsoState;
        if (!state.audioCtx) return;

        const now = state.audioCtx.currentTime;
        const left = state.radios.left;
        const right = state.radios.right;
        const isSo2r = (state.subMode === 'so2r');

        if (left.toLeftGain && left.toRightGain) {
            left.toLeftGain.gain.setValueAtTime(1.0, now);
            left.toRightGain.gain.setValueAtTime(isSo2r ? 0.0 : 1.0, now);
        }
        if (right.toLeftGain && right.toRightGain) {
            right.toLeftGain.gain.setValueAtTime(0.0, now);
            right.toRightGain.gain.setValueAtTime(isSo2r ? 1.0 : 0.0, now);
        }
    }

    /**
     * HELPER DOM: Recupera gli elementi input/display corretti in base a modalità e lato ('left' | 'right')
     */
    function getRadioElements(side) {
        const isSo2r = window.cacciaQsoState.subMode === 'so2r';
        const suffix = isSo2r ? `_${side}` : '';

        return {
            callInput: document.getElementById(`cacciaQsoCallInput${suffix}`) || document.getElementById('cacciaQsoCallInput'),
            rstInput: document.getElementById(`cacciaQsoRstInput${suffix}`) || document.getElementById('cacciaQsoRstInput'),
            nrInput: document.getElementById(`cacciaQsoNrInput${suffix}`) || document.getElementById('cacciaQsoNrInput'),
            freqDisplay: document.getElementById(`cacciaQsoFreqDisplay${suffix}`) || (side === 'left' ? document.getElementById('cacciaQsoFreqDisplay') : null),
            sMeterNeedle: document.getElementById(`cacciaQsoSMeterNeedle${suffix}`) || (side === 'left' ? document.getElementById('cacciaQsoSMeterNeedle') : null),
            sMeterText: document.getElementById(`cacciaQsoSMeterText${suffix}`) || (side === 'left' ? document.getElementById('cacciaQsoSMeterText') : null)
        };
    }

    /**
     * UTILITY: PUNTEGGIO DI CORRISPONDENZA TRA INPUT UTENTE E NOMINATIVO STAZIONE
     */
    function evaluateCallMatch(inputStr, targetCall) {
        if (!inputStr || !targetCall) return { exact: false, partial: false, score: 0 };
        if (inputStr === targetCall) return { exact: true, partial: true, score: 100 };

        if (inputStr.length >= 2 && targetCall.includes(inputStr)) {
            return { exact: false, partial: true, score: 50 + inputStr.length };
        }

        let posMatches = 0;
        const minLen = Math.min(inputStr.length, targetCall.length);
        for (let i = 0; i < minLen; i++) {
            if (inputStr[i] === targetCall[i]) posMatches++;
        }

        if (posMatches >= 3) {
            return { exact: false, partial: true, score: 30 + posMatches };
        }

        return { exact: false, partial: false, score: posMatches };
    }

    /**
     * RECUPERO E AGGIORNAMENTO VELOCITÀ WPM DINAMICA (10 - 60 WPM)
     */
    window.getCacciaQsoWpm = function() {
        const inputEl = document.getElementById('cacciaQsoWpmInput');
        return inputEl ? (parseInt(inputEl.value, 10) || 20) : (window.currentWpm || 20);
    };

    window.changeCacciaQsoWpm = function(delta) {
        const inputEl = document.getElementById('cacciaQsoWpmInput');
        if (!inputEl) return;
        const current = parseInt(inputEl.value, 10) || 20;
        inputEl.value = Math.max(10, Math.min(60, current + delta));
        window.updateCacciaQsoWpmSpeed();
    };

    window.updateCacciaQsoWpmSpeed = function() {
        const newWpm = window.getCacciaQsoWpm();
        ['left', 'right'].forEach(side => {
            window.cacciaQsoState.radios[side].stations.forEach(st => {
                st.wpm = newWpm;
            });
        });
    };

    /**
     * CAMBIO CICLICO DURATA SESSIONE AL CLICK SUL DISPLAY TIMER (5..30 min)
     */
    window.cycleCacciaQsoDuration = function() {
        const state = window.cacciaQsoState;
        if (state.radioOn || state.timeRemainingSec < state.sessionDurationSec) return;

        const durations = [5, 10, 15, 20, 25, 30];
        const currentMins = Math.round(state.sessionDurationSec / 60);
        const nextIdx = (durations.indexOf(currentMins) + 1) % durations.length;
        const newMins = durations[nextIdx];

        state.sessionDurationSec = newMins * 60;
        state.timeRemainingSec = newMins * 60;
        window.updateCacciaQsoTimerDisplay();
    };

    window.updateCacciaQsoTimerDisplay = function() {
        const timerEl = document.getElementById('cacciaQsoTimerDisplay');
        if (!timerEl) return;
        const mins = Math.floor(window.cacciaQsoState.timeRemainingSec / 60);
        const secs = window.cacciaQsoState.timeRemainingSec % 60;
        timerEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    /**
     * INIZIALIZZAZIONE & AVVIO MODALITÀ
     */
    window.startCacciaQsoGame = function() {
        console.log("Caccia QSO: Starting game mode...");
        window.showScreen('cacciaQsoScreen');

        const myCallInput = document.getElementById('cacciaQsoMyCallInput');
        if (myCallInput) {
            myCallInput.value = (window.myName && window.myName !== 'Telegrafista') ? window.myName.toUpperCase() : 'IU2XYZ';
        }

        const badgeEl = document.getElementById('cacciaQsoMySerialBadge');
        if (badgeEl) badgeEl.textContent = '001';

        const state = window.cacciaQsoState;
        state.sessionDurationSec = 600;
        state.timeRemainingSec = 600;
        state.qsoCompletedCount = 0;
        state.totalPoints = 0;
        state.mySerialNum = 1;
        state.logbook = [];
        state.transmittingRadio = null;

        state.radios.left.vfoFreqHz = 7034000;
        state.radios.left.vfoKnobAngle = 0;
        state.radios.right.vfoFreqHz = 7015000;
        state.radios.right.vfoKnobAngle = 0;

        ['', '_left', '_right'].forEach(sfx => {
            const c = document.getElementById(`cacciaQsoCallInput${sfx}`);
            const r = document.getElementById(`cacciaQsoRstInput${sfx}`);
            const n = document.getElementById(`cacciaQsoNrInput${sfx}`);
            if (c) c.value = '';
            if (r) r.value = '5NN';
            if (n) n.value = '';
        });

        const subModeSelect = document.getElementById('cacciaQsoSubModeSelect');
        state.subMode = subModeSelect ? subModeSelect.value : 'search_pounce';
        window.switchCacciaQsoSubMode(state.subMode);

        window.updateCacciaQsoTimerDisplay();
        window.initCacciaQsoUI();

        window.toggleCacciaQsoPower(false);
    };

    /**
     * CAMBIO MODALITÀ OPERATIVA (S&P | RUN | SO2R)
     */
    window.switchCacciaQsoSubMode = function(newSubMode) {
        const state = window.cacciaQsoState;
        state.subMode = newSubMode;

        window.clearCacciaQsoStationAudio();

        const left = state.radios.left;
        const right = state.radios.right;

        left.currentQsoStep = 'IDLE';
        left.activeStation = null;
        right.currentQsoStep = 'IDLE';
        right.activeStation = null;

        const cqBtn = document.getElementById('btnCacciaQsoCallCq');
        const btnSP = document.getElementById('btnSubModeSP');
        const btnRUN = document.getElementById('btnSubModeRUN');
        const btnSO2R = document.getElementById('btnSubModeSO2R');
        const selectEl = document.getElementById('cacciaQsoSubModeSelect');
        const singlePanel = document.getElementById('cacciaQsoSinglePanel');
        const so2rPanel = document.getElementById('cacciaQsoSo2rPanel');

        if (selectEl) selectEl.value = newSubMode;

        const resetBtnStyle = (btn) => {
            if (!btn) return;
            btn.style.background = 'rgba(255,255,255,0.05)';
            btn.style.color = '#aaaaaa';
            btn.style.border = '1px solid rgba(255,255,255,0.2)';
        };
        const activateBtnStyle = (btn, color) => {
            if (!btn) return;
            btn.style.background = color;
            btn.style.color = '#ffffff';
            btn.style.border = `2px solid ${color}`;
        };

        resetBtnStyle(btnSP);
        resetBtnStyle(btnRUN);
        resetBtnStyle(btnSO2R);

        if (newSubMode === 'so2r') {
            // DOPPIO RICEVITORE STEREO: SX = S&P (Canale 0) | DX = RUN (Canale 1)
            left.active = true;
            left.mode = 'search_pounce';

            right.active = true;
            right.mode = 'run';
            right.stations = [];

            window.generateCacciaQsoStations('left');

            if (singlePanel) singlePanel.style.display = 'none';
            if (so2rPanel) so2rPanel.style.display = 'grid';
            if (cqBtn) cqBtn.style.display = 'none';
            activateBtnStyle(btnSO2R, '#ff9800');
        } else if (newSubMode === 'run') {
            // SINGOLO RICEVITORE RUN (Centro)
            left.active = true;
            left.mode = 'run';
            left.stations = [];

            right.active = false;
            right.stations = [];

            if (singlePanel) singlePanel.style.display = 'block';
            if (so2rPanel) so2rPanel.style.display = 'none';
            if (cqBtn) cqBtn.style.display = 'block';
            activateBtnStyle(btnRUN, '#9575cd');
        } else {
            // SINGOLO RICEVITORE S&P (Centro)
            left.active = true;
            left.mode = 'search_pounce';

            right.active = false;
            right.stations = [];

            window.generateCacciaQsoStations('left');

            if (singlePanel) singlePanel.style.display = 'block';
            if (so2rPanel) so2rPanel.style.display = 'none';
            if (cqBtn) cqBtn.style.display = 'none';
            activateBtnStyle(btnSP, '#4caf50');
        }

        // Aggiorna la matrice stereo L/R
        applyAudioRouting();

        if (!right.active && right.noiseGain && state.audioCtx) {
            right.noiseGain.gain.setValueAtTime(0, state.audioCtx.currentTime);
        }

        window.updateCacciaQsoFreqDisplay('left');
        if (newSubMode === 'so2r') window.updateCacciaQsoFreqDisplay('right');
    };

    /**
     * TRASMISSIONE CQ DELL'UTENTE IN MODALITÀ RUN (Singolo o lato destro SO2R)
     */
    window.triggerCacciaQsoRunCq = function(side = null) {
        const state = window.cacciaQsoState;
        const targetSide = side || (state.subMode === 'so2r' ? 'right' : 'left');
        const radio = state.radios[targetSide];

        if (!state.radioOn || !radio.active || radio.mode !== 'run' || state.transmittingRadio !== null) return;

        const myCallInput = document.getElementById('cacciaQsoMyCallInput');
        const myCall = (myCallInput && myCallInput.value.trim()) ? myCallInput.value.trim().toUpperCase() : (window.myName || "IU2XYZ");

        const cqText = `CQ TEST ${myCall} ${myCall} TEST`;
        radio.currentQsoStep = 'IDLE';
        radio.activeStation = null;
        radio.stations = radio.stations.filter(st => !st.completed);

        window.playCacciaQsoUserSidetone(targetSide, cqText, () => {
            setTimeout(() => {
                if (!state.radioOn || !radio.active || radio.mode !== 'run') return;

                const existingCount = radio.stations.length;
                const numNewCallers = existingCount > 0
                    ? Math.floor(Math.random() * 2)
                    : Math.floor(2 + Math.random() * 3);

                const userWpm = window.getCacciaQsoWpm();
                const rstReports = ['5NN', '5NN', '5NN', '58N', '57N', '5NN'];

                for (let k = 0; k < numNewCallers; k++) {
                    let callsign = (typeof window.generateRealisticCallsign === 'function')
                        ? window.generateRealisticCallsign().split('/')[0]
                        : `IK2${String.fromCharCode(65 + Math.floor(Math.random()*26))}${String.fromCharCode(65 + Math.floor(Math.random()*26))}`;

                    while (radio.stations.some(s => s.callsign === callsign)) {
                        callsign = (typeof window.generateRealisticCallsign === 'function')
                            ? window.generateRealisticCallsign().split('/')[0]
                            : `I4${Math.floor(100 + Math.random()*899)}`;
                    }

                    const randomOffsetHz = Math.floor(-220 + Math.random() * 440);
                    radio.stations.push({
                        id: `run_${targetSide}_${Date.now()}_${k}_${Math.random()}`,
                        callsign: callsign,
                        freqHz: radio.vfoFreqHz + randomOffsetHz,
                        wpm: userWpm,
                        toneHz: Math.floor(550 + Math.random() * 250),
                        sMeterBase: Math.floor(5 + Math.random() * 5),
                        qsbSpeedSec: parseFloat((3 + Math.random() * 4).toFixed(1)),
                        rst: rstReports[Math.floor(Math.random() * rstReports.length)],
                        serialNum: String(Math.floor(1 + Math.random() * 85)).padStart(3, '0'),
                        isCallingCq: false,
                        isPlayingMorse: false,
                        isPartialRepeat: false,
                        retryingTimer: null,
                        playToken: 0,
                        completed: false
                    });
                }

                if (radio.stations.length > 0) {
                    radio.currentQsoStep = 'LISTENING';
                    radio.stations.forEach((st, idx) => {
                        setTimeout(() => {
                            if (state.radioOn && radio.active && radio.mode === 'run' && radio.currentQsoStep === 'LISTENING' && !st.completed) {
                                const freqDiff = Math.abs(st.freqHz - radio.vfoFreqHz);
                                window.playCacciaQsoStationMorse(targetSide, st, freqDiff, 1.0);
                            }
                        }, idx * 85);
                    });
                }
            }, 400);
        });
    };

    /**
     * GENERATORE PROCEDURALE DI STAZIONI RADIO 40M (7.000 - 7.200 MHz) - S&P
     */
    window.generateCacciaQsoStations = function(side = 'left') {
        const radio = window.cacciaQsoState.radios[side];
        if (!radio || radio.mode !== 'search_pounce') {
            if (radio) radio.stations = [];
            return;
        }

        const count = 22;
        const newStations = [];
        const userWpm = window.getCacciaQsoWpm();

        for (let i = 0; i < count; i++) {
            let callsign = (typeof window.generateRealisticCallsign === 'function')
                ? window.generateRealisticCallsign()
                : `IU2XYZ_${i}`;
            callsign = callsign.split('/')[0];

            // La prima stazione viene piazzata vicino al VFO corrente così si sente subito un CQ a sinistra!
            let freqHz;
            if (i === 0) {
                freqHz = radio.vfoFreqHz + Math.floor(-50 + Math.random() * 100);
            } else {
                freqHz = Math.floor(7002000 + Math.random() * 196000);
                if (Math.random() < 0.30) {
                    const partnerFreq = newStations[Math.floor(Math.random() * newStations.length)].freqHz;
                    const offset = (Math.random() < 0.5 ? 1 : -1) * Math.floor(110 + Math.random() * 180);
                    freqHz = partnerFreq + offset;
                }
            }

            const rstReports = ['5NN', '58N', '57N', '55N', '5NN', '5NN', '47N'];
            newStations.push({
                id: `st_${side}_${Date.now()}_${i}`,
                callsign: callsign,
                freqHz: freqHz,
                wpm: userWpm,
                toneHz: Math.floor(550 + Math.random() * 250),
                sMeterBase: Math.floor(4 + Math.random() * 6),
                qsbSpeedSec: parseFloat((3 + Math.random() * 5).toFixed(1)),
                rst: rstReports[Math.floor(Math.random() * rstReports.length)],
                serialNum: String(Math.floor(1 + Math.random() * 85)).padStart(3, '0'),
                isCallingCq: true,
                isPlayingMorse: false,
                isPartialRepeat: false,
                retryingTimer: null,
                playToken: 0,
                completed: false
            });
        }

        radio.stations = newStations;
    };

    /**
     * ACCENSIONE / SPEGNIMENTO RADIO & AUDIO ENGINE
     */
    window.toggleCacciaQsoPower = function(forceState = null) {
        const state = window.cacciaQsoState;
        state.radioOn = (forceState !== null) ? forceState : !state.radioOn;

        const powerBtn = document.getElementById('cacciaQsoPowerBtn');
        const displayEl = document.getElementById('cacciaQsoFreqDisplay');
        const dialEl = document.getElementById('cacciaQsoVfoCanvas');

        if (state.radioOn) {
            if (powerBtn) {
                powerBtn.classList.remove('btn-danger');
                powerBtn.classList.add('btn-success');
                powerBtn.textContent = '📻 RADIO ACCESA [ON]';
            }
            if (displayEl) displayEl.style.opacity = '1';
            if (dialEl) dialEl.style.opacity = '1';

            window.initCacciaQsoAudioEngine();
            window.startCacciaQsoAudioLoop();
            window.startCacciaQsoTimer();
        } else {
            if (powerBtn) {
                powerBtn.classList.remove('btn-success');
                powerBtn.classList.add('btn-danger');
                powerBtn.textContent = '📻 ACCENDI RADIO [OFF]';
            }
            if (displayEl) displayEl.style.opacity = '0.3';
            if (dialEl) dialEl.style.opacity = '0.3';

            window.stopCacciaQsoAudioEngine();
            if (state.timerInterval) {
                clearInterval(state.timerInterval);
                state.timerInterval = null;
            }
        }
    };

    /**
     * AUDIO ENGINE STEREO HARD-SPLIT - CHANNEL MERGER (0 = SX, 1 = DX)
     */
    window.initCacciaQsoAudioEngine = function() {
        const state = window.cacciaQsoState;
        if (!state.audioCtx) {
            state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (state.audioCtx.state === 'suspended') {
            state.audioCtx.resume();
        }

        // Forza output stereo a 2 canali se supportato dal dispositivo
        try {
            if (state.audioCtx.destination.maxChannelCount >= 2) {
                state.audioCtx.destination.channelCount = 2;
                state.audioCtx.destination.channelCountMode = 'explicit';
            }
        } catch (e) {}

        if (!state.mergerNode) {
            state.mergerNode = state.audioCtx.createChannelMerger(2);
            state.mergerNode.connect(state.audioCtx.destination);
        }

        ['left', 'right'].forEach(side => {
            const radio = state.radios[side];
            if (radio.noiseNode) return;

            try {
                // Bus mono dedicato a questo ricevitore -> matrice verso canale 0 (SX) e canale 1 (DX)
                radio.busGain = state.audioCtx.createGain();
                radio.busGain.channelCount = 1;
                radio.busGain.channelCountMode = 'explicit';
                radio.busGain.gain.value = 1.0;

                radio.toLeftGain = state.audioCtx.createGain();
                radio.toRightGain = state.audioCtx.createGain();

                radio.busGain.connect(radio.toLeftGain);
                radio.busGain.connect(radio.toRightGain);

                radio.toLeftGain.connect(state.mergerNode, 0, 0);  // Ingresso 0 = Orecchio SINISTRO
                radio.toRightGain.connect(state.mergerNode, 0, 1); // Ingresso 1 = Orecchio DESTRO

                // Rumore di fondo QRN indipendente
                const bufferSize = state.audioCtx.sampleRate * 2;
                const noiseBuffer = state.audioCtx.createBuffer(1, bufferSize, state.audioCtx.sampleRate);
                const output = noiseBuffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    output[i] = (Math.random() * 2 - 1) * 0.18;
                }

                radio.noiseNode = state.audioCtx.createBufferSource();
                radio.noiseNode.buffer = noiseBuffer;
                radio.noiseNode.loop = true;

                radio.noiseFilter = state.audioCtx.createBiquadFilter();
                radio.noiseFilter.type = 'bandpass';
                radio.noiseFilter.frequency.value = 600;
                radio.noiseFilter.Q.value = 2.8;

                radio.noiseGain = state.audioCtx.createGain();
                radio.noiseGain.gain.value = radio.active ? 0.05 : 0;

                radio.noiseNode.connect(radio.noiseFilter);
                radio.noiseFilter.connect(radio.noiseGain);
                radio.noiseGain.connect(radio.busGain);

                radio.noiseNode.start();
            } catch (e) {
                console.warn(`Caccia QSO (${side}): Audio Engine Init Error:`, e);
            }
        });

        applyAudioRouting();
    };

    window.stopCacciaQsoAudioEngine = function() {
        const state = window.cacciaQsoState;
        ['left', 'right'].forEach(side => {
            const radio = state.radios[side];
            if (radio.noiseNode) {
                try { radio.noiseNode.stop(); } catch(e){}
                radio.noiseNode = null;
            }
            if (radio.busGain) {
                try { radio.busGain.disconnect(); } catch(e){}
                radio.busGain = null;
            }
            radio.toLeftGain = null;
            radio.toRightGain = null;
            radio.noiseGain = null;
        });
        if (state.mergerNode) {
            try { state.mergerNode.disconnect(); } catch(e){}
            state.mergerNode = null;
        }
        window.clearCacciaQsoStationAudio();
    };

    window.clearCacciaQsoStationAudio = function(targetSide = null) {
        const sides = targetSide ? [targetSide] : ['left', 'right'];
        sides.forEach(side => {
            window.cacciaQsoState.radios[side].stations.forEach(st => {
                st.playToken = (st.playToken || 0) + 1;
                st.isPlayingMorse = false;
                if (st.retryingTimer) {
                    clearTimeout(st.retryingTimer);
                    st.retryingTimer = null;
                }
            });
        });
    };

    /**
     * AUDIO LOOP & MONITOR S-METER REALISTICO (PER ENTRAMBI I RICEVITORI)
     */
    window.startCacciaQsoAudioLoop = function() {
        if (window.cacciaQsoAudioInterval) clearInterval(window.cacciaQsoAudioInterval);

        window.cacciaQsoAudioInterval = setInterval(() => {
            const state = window.cacciaQsoState;
            if (!state.radioOn || !state.audioCtx) return;

            const timeSec = Date.now() / 1000;

            ['left', 'right'].forEach(side => {
                const radio = state.radios[side];
                if (!radio.active) {
                    if (radio.noiseGain) {
                        try { radio.noiseGain.gain.setValueAtTime(0, state.audioCtx.currentTime); } catch(e){}
                    }
                    return;
                }

                // Muta SOLO il ricevitore che sta trasmettendo (in SO2R l'altro orecchio continua a ricevere!)
                if (state.transmittingRadio === side) {
                    if (radio.noiseGain) {
                        try { radio.noiseGain.gain.setValueAtTime(0, state.audioCtx.currentTime); } catch(e){}
                    }
                    window.updateCacciaQsoSMeter(10, side);
                    return;
                }

                const phaseOffset = side === 'left' ? 0 : 1.7;
                const qrnFluctuation = 0.04 + 0.045 * Math.sin(timeSec * 0.3 + phaseOffset) + 0.02 * Math.random();
                if (radio.noiseGain) {
                    try { radio.noiseGain.gain.setValueAtTime(qrnFluctuation, state.audioCtx.currentTime); } catch(e){}
                }

                const qrnSValue = Math.round(1 + (qrnFluctuation * 12));
                let totalSignalVal = qrnSValue;
                let currentSintonizedStation = null;

                const isQsoActive = (radio.activeStation && (radio.currentQsoStep === 'CALL_MATCHED' || radio.currentQsoStep === 'COMPLETED'));

                radio.stations.forEach(st => {
                    if (st.completed) return;
                    if (isQsoActive && st !== radio.activeStation) return;

                    const freqDiffHz = Math.abs(st.freqHz - radio.vfoFreqHz);

                    let proximityFactor = 0;
                    if (freqDiffHz <= 100) {
                        proximityFactor = 1.0;
                    } else if (freqDiffHz <= 320) {
                        const normOff = (freqDiffHz - 100) / 220;
                        proximityFactor = Math.max(0, 1 - (normOff * normOff));
                    }

                    if (proximityFactor > 0) {
                        const qsbPhase = timeSec * (2 * Math.PI / st.qsbSpeedSec);
                        const qsbFactor = 0.15 + 0.85 * Math.abs(Math.sin(qsbPhase));

                        const effectiveS = Math.round(st.sMeterBase * proximityFactor * qsbFactor);
                        totalSignalVal = Math.max(totalSignalVal, effectiveS);

                        if (freqDiffHz <= 160) {
                            currentSintonizedStation = st;
                        }

                        if (radio.mode === 'search_pounce' && st.isCallingCq && proximityFactor > 0.05 && !st.isPlayingMorse) {
                            window.playCacciaQsoStationMorse(side, st, freqDiffHz, proximityFactor * qsbFactor);
                        } else if (radio.mode === 'run' && radio.currentQsoStep === 'LISTENING' && !st.isPlayingMorse) {
                            if (radio.activeStation && st !== radio.activeStation) return;

                            if (!st.retryingTimer) {
                                st.retryingTimer = setTimeout(() => {
                                    st.retryingTimer = null;
                                    if (state.radioOn && radio.active && radio.mode === 'run' && radio.currentQsoStep === 'LISTENING' && !st.completed && state.transmittingRadio !== side) {
                                        const currentDiff = Math.abs(st.freqHz - radio.vfoFreqHz);
                                        window.playCacciaQsoStationMorse(side, st, currentDiff, proximityFactor * qsbFactor);
                                    }
                                }, 150 + Math.random() * 500);
                            }
                        }
                    }
                });

                window.updateCacciaQsoSMeter(totalSignalVal, side);

                if (radio.mode === 'search_pounce' && !isQsoActive && currentSintonizedStation !== radio.activeStation) {
                    radio.activeStation = currentSintonizedStation;
                    radio.currentQsoStep = currentSintonizedStation ? 'LISTENING' : 'IDLE';
                }
            });
        }, 120);
    };

    /**
     * SINTESI SUONO MORSE STAZIONE (ROUTED SUL BUS DEL LATO SPECIFICO)
     */
    window.playCacciaQsoStationMorse = function(side, station, initialFreqDiffHz, initialVolume) {
        const state = window.cacciaQsoState;
        const radio = state.radios[side];
        if (!state.radioOn || !state.audioCtx || !radio.active || !radio.busGain || station.isPlayingMorse || state.transmittingRadio === side) return;

        station.isPlayingMorse = true;
        station.playToken = (station.playToken || 0) + 1;
        const currentToken = station.playToken;

        const myCallInput = document.getElementById('cacciaQsoMyCallInput');
        const myCall = (myCallInput && myCallInput.value.trim()) ? myCallInput.value.trim().toUpperCase() : (window.myName || "IU2XYZ");

        let textToPlay = "";

        if (radio.currentQsoStep === 'CALL_MATCHED' && radio.activeStation === station) {
            textToPlay = (radio.mode === 'run')
                ? `R ${station.rst} ${station.serialNum}`
                : `${myCall} ${station.rst} ${station.serialNum}`;
        } else if (radio.currentQsoStep === 'COMPLETED' && radio.activeStation === station) {
            textToPlay = (radio.mode === 'run') ? "" : `TU ${station.callsign} TEST`;
        } else if (station.isPartialRepeat) {
            textToPlay = `${station.callsign} ${station.callsign}`;
            station.isPartialRepeat = false;
        } else if (radio.mode === 'run') {
            textToPlay = `${station.callsign}`;
        } else {
            textToPlay = `CQ CQ TEST ${station.callsign} ${station.callsign} TEST`;
        }

        if (!textToPlay) {
            station.isPlayingMorse = false;
            return;
        }

        const currentWpm = window.getCacciaQsoWpm();
        const unitSec = 1.2 / currentWpm;
        let delayMs = 0;

        const cleanText = textToPlay.toUpperCase();
        const morseDict = window.morseDict || {};

        for (let i = 0; i < cleanText.length; i++) {
            const char = cleanText[i];
            if (char === ' ') {
                delayMs += unitSec * 4 * 1000;
                continue;
            }

            const code = morseDict[char] || morseDict[char.toUpperCase()];
            if (!code) continue;

            for (let j = 0; j < code.length; j++) {
                const symbol = code[j];
                const durMs = (symbol === '-') ? (unitSec * 3 * 1000) : (unitSec * 1000);

                setTimeout(() => {
                    if (currentToken !== station.playToken || !state.radioOn || !state.audioCtx || !radio.active || !radio.busGain || state.transmittingRadio === side) return;

                    const realTimeFreqDiff = Math.abs(station.freqHz - radio.vfoFreqHz);
                    let realTimeProximity = 0;

                    if (realTimeFreqDiff <= 100) {
                        realTimeProximity = 1.0;
                    } else if (realTimeFreqDiff <= 320) {
                        const normOff = (realTimeFreqDiff - 100) / 220;
                        realTimeProximity = Math.max(0, 1 - (normOff * normOff));
                    }

                    if (realTimeProximity <= 0) return;

                    try {
                        const timeSec = Date.now() / 1000;
                        const qsbPhase = timeSec * (2 * Math.PI / station.qsbSpeedSec);
                        const qsbFactor = 0.15 + 0.85 * Math.abs(Math.sin(qsbPhase));

                        const beatTone = Math.max(300, Math.min(1200, 600 + (station.freqHz - radio.vfoFreqHz)));
                        const osc = state.audioCtx.createOscillator();
                        const gain = state.audioCtx.createGain();
                        osc.type = 'sine';
                        osc.frequency.value = beatTone;

                        const targetVol = 0.15 * realTimeProximity * qsbFactor;
                        const now = state.audioCtx.currentTime;
                        const start = now + 0.005;
                        const durSec = durMs / 1000;
                        const end = start + durSec;

                        gain.gain.setValueAtTime(0.001, start);
                        gain.gain.linearRampToValueAtTime(targetVol, start + 0.005);
                        gain.gain.setValueAtTime(targetVol, Math.max(start + 0.006, end - 0.005));
                        gain.gain.linearRampToValueAtTime(0.001, end);

                        osc.connect(gain);
                        gain.connect(radio.busGain); // Isolato sul bus del lato (SX=0, DX=1)

                        osc.start(start);
                        osc.stop(end);
                    } catch(e){}
                }, delayMs);

                delayMs += durMs + (unitSec * 1000);
            }
            delayMs += unitSec * 2 * 1000;
        }

        const pauseAfterMsgMs = (radio.mode === 'search_pounce' && radio.currentQsoStep !== 'CALL_MATCHED' && radio.currentQsoStep !== 'COMPLETED') ? 1600 : 700;

        setTimeout(() => {
            if (currentToken === station.playToken) {
                station.isPlayingMorse = false;
                if (radio.currentQsoStep === 'COMPLETED' && radio.activeStation === station) {
                    station.completed = true;
                    radio.currentQsoStep = 'IDLE';
                    radio.activeStation = null;
                }
            }
        }, delayMs + pauseAfterMsgMs);
    };

    /**
     * SINTESI MORSE TRASMISSIONE LOCALE OPERATORE (SIDETONE SUL BUS DEL LATO SPECIFICO)
     */
    window.playCacciaQsoUserSidetone = function(side, text, onCompleteCallback) {
        const state = window.cacciaQsoState;
        const radio = state.radios[side];
        const { callInput } = getRadioElements(side);

        state.transmittingRadio = side;

        if (!state.radioOn || !state.audioCtx || !radio.busGain) {
            state.transmittingRadio = null;
            if (onCompleteCallback) onCompleteCallback();
            return;
        }

        if (callInput) callInput.disabled = true;

        const cleanText = String(text || "").toUpperCase();
        const morseDict = window.morseDict || {};
        const wpm = window.getCacciaQsoWpm();
        const unitSec = 1.2 / wpm;
        const sidetoneFreq = (side === 'right' && state.subMode === 'so2r') ? 700 : 650;
        let delayMs = 0;

        for (let i = 0; i < cleanText.length; i++) {
            const char = cleanText[i];
            if (char === ' ') {
                delayMs += unitSec * 4 * 1000;
                continue;
            }

            const code = morseDict[char] || morseDict[char.toUpperCase()];
            if (!code) continue;

            for (let j = 0; j < code.length; j++) {
                const symbol = code[j];
                const durMs = (symbol === '-') ? (unitSec * 3 * 1000) : (unitSec * 1000);

                setTimeout(() => {
                    if (state.radioOn && state.audioCtx && radio.busGain) {
                        try {
                            const osc = state.audioCtx.createOscillator();
                            const gain = state.audioCtx.createGain();
                            osc.type = 'sine';
                            osc.frequency.value = sidetoneFreq;

                            const targetVol = 0.22;
                            const now = state.audioCtx.currentTime;
                            const start = now + 0.005;
                            const durSec = durMs / 1000;
                            const end = start + durSec;

                            gain.gain.setValueAtTime(0.001, start);
                            gain.gain.linearRampToValueAtTime(targetVol, start + 0.005);
                            gain.gain.setValueAtTime(targetVol, Math.max(start + 0.006, end - 0.005));
                            gain.gain.linearRampToValueAtTime(0.001, end);

                            osc.connect(gain);
                            gain.connect(radio.busGain); // Sidetone solo nell'orecchio della radio in TX

                            osc.start(start);
                            osc.stop(end);

                            window.updateCacciaQsoSMeter(10, side);
                        } catch(e){}
                    }
                }, delayMs);

                delayMs += durMs + (unitSec * 1000);
            }
            delayMs += unitSec * 2 * 1000;
        }

        setTimeout(() => {
            state.transmittingRadio = null;
            if (callInput) {
                callInput.disabled = false;
                if (radio.currentQsoStep !== 'CALL_MATCHED') {
                    callInput.focus();
                }
            }
            if (onCompleteCallback) onCompleteCallback();
        }, delayMs + 250);
    };

    /**
     * GESTIONE INVIO NOMINATIVO (EXACT, PARTIAL CON "?", MISS)
     */
    window.handleCacciaQsoCallEnter = function(e, side = 'left') {
        if (e && (e.key === 'Enter' || e.key === 'Tab')) {
            if (e.preventDefault) e.preventDefault();
        }

        const state = window.cacciaQsoState;
        const radio = state.radios[side];
        if (!state.radioOn || !radio.active || state.transmittingRadio !== null) return;

        if (radio.currentQsoStep === 'CALL_MATCHED') {
            window.handleCacciaQsoSubmit(side);
            return;
        }

        const { callInput, rstInput, nrInput } = getRadioElements(side);
        const myCallInput = document.getElementById('cacciaQsoMyCallInput');
        if (!callInput) return;

        const val = callInput.value.trim().toUpperCase();
        if (!val) return;

        const myCall = (myCallInput && myCallInput.value.trim()) ? myCallInput.value.trim().toUpperCase() : (window.myName || "IU2XYZ");
        const mySerialFormatted = String(state.mySerialNum).padStart(3, '0');

        const candidateStations = radio.stations.filter(st => !st.completed && Math.abs(st.freqHz - radio.vfoFreqHz) <= 350);
        let bestSt = null;
        let bestMatch = { exact: false, partial: false, score: 0 };

        candidateStations.forEach(st => {
            const matchRes = evaluateCallMatch(val, st.callsign);
            if (matchRes.score > bestMatch.score) {
                bestMatch = matchRes;
                bestSt = st;
            }
        });

        let txMessage = "";
        if (bestSt && bestMatch.exact) {
            txMessage = (radio.mode === 'run') ? `${val} 5NN ${mySerialFormatted}` : `${myCall}`;
        } else if (bestSt && bestMatch.partial) {
            txMessage = `${val} ?`;
        } else {
            txMessage = (radio.mode === 'run') ? `${val} ?` : `${myCall}`;
        }

        window.clearCacciaQsoStationAudio(side);

        window.playCacciaQsoUserSidetone(side, txMessage, () => {
            if (bestSt && bestMatch.exact) {
                radio.activeStation = bestSt;
                radio.currentQsoStep = 'CALL_MATCHED';
                bestSt.isPlayingMorse = false;
                bestSt.isPartialRepeat = false;

                if (rstInput) rstInput.value = '5NN';
                if (nrInput) {
                    nrInput.value = '';
                    nrInput.focus();
                }

                setTimeout(() => {
                    if (state.radioOn && radio.activeStation === bestSt) {
                        window.playCacciaQsoStationMorse(side, bestSt, 0, 1.0);
                    }
                }, 350);
            } else if (bestSt && bestMatch.partial) {
                radio.activeStation = bestSt;
                radio.currentQsoStep = 'LISTENING';
                bestSt.isPlayingMorse = false;
                bestSt.isPartialRepeat = true;

                if (callInput) callInput.focus();

                setTimeout(() => {
                    if (state.radioOn) {
                        window.playCacciaQsoStationMorse(side, bestSt, 0, 1.0);
                    }
                }, 350);
            } else {
                radio.activeStation = null;
                radio.currentQsoStep = (radio.mode === 'search_pounce') ? 'IDLE' : 'LISTENING';
                if (callInput) callInput.focus();
            }
        });
    };

    window.handleCacciaQsoRstEnter = function(e, side = 'left') {
        if (e && (e.key === 'Enter' || e.key === 'Tab')) {
            if (e.preventDefault) e.preventDefault();
        }
        const { nrInput } = getRadioElements(side);
        if (nrInput && document.activeElement !== nrInput) {
            nrInput.focus();
        } else {
            window.handleCacciaQsoSubmit(side);
        }
    };

    window.handleCacciaQsoNrEnter = function(e, side = 'left') {
        if (e && (e.key === 'Enter' || e.key === 'Tab')) {
            if (e.preventDefault) e.preventDefault();
        }
        window.handleCacciaQsoSubmit(side);
    };

    window.handleCacciaQsoSubmit = function(side = 'left') {
        const state = window.cacciaQsoState;
        const radio = state.radios[side];
        if (!state.radioOn || !radio.active || state.transmittingRadio !== null) return;

        const { callInput, rstInput, nrInput } = getRadioElements(side);
        const badgeEl = document.getElementById('cacciaQsoMySerialBadge');
        const myCallInput = document.getElementById('cacciaQsoMyCallInput');
        if (!callInput) return;

        const callVal = callInput.value.trim().toUpperCase();
        const rstRcvdVal = rstInput ? rstInput.value.trim().toUpperCase() : '5NN';
        const nrRcvdVal = nrInput ? nrInput.value.trim().toUpperCase() : '';

        if (!callVal) {
            callInput.focus();
            return;
        }

        if (radio.currentQsoStep !== 'CALL_MATCHED' || !radio.activeStation) {
            window.handleCacciaQsoCallEnter(null, side);
            return;
        }

        const st = radio.activeStation;
        const mySerialFormatted = String(state.mySerialNum).padStart(3, '0');
        const myCall = (myCallInput && myCallInput.value.trim()) ? myCallInput.value.trim().toUpperCase() : (window.myName || "IU2XYZ");

        const exchangeText = (radio.mode === 'run') ? `TU ${myCall}` : `5NN ${mySerialFormatted}`;
        st.playToken = (st.playToken || 0) + 1;
        st.isPlayingMorse = false;

        window.playCacciaQsoUserSidetone(side, exchangeText, () => {
            radio.currentQsoStep = 'COMPLETED';
            st.completed = true;
            st.isPlayingMorse = false;

            const normRstUser = rstRcvdVal.replace(/599/g, "5NN");
            const normRstStation = String(st.rst).toUpperCase().replace(/599/g, "5NN");
            const normNrUser = parseInt(nrRcvdVal, 10) || 0;
            const normNrStation = parseInt(st.serialNum, 10) || 0;

            const isRstOk = (normRstUser === normRstStation);
            const isNrOk = (normNrUser === normNrStation && nrRcvdVal !== '');
            const isExchangeCorrect = isRstOk && isNrOk;

            let errDetail = '';
            if (!isRstOk && !isNrOk) errDetail = 'ERR: RST+NR';
            else if (!isRstOk) errDetail = 'ERR: RST';
            else if (!isNrOk) errDetail = 'ERR: NR';

            const ptsGain = isExchangeCorrect ? Math.round(100 + (st.wpm * 2) + (st.sMeterBase * 5)) : 0;

            state.totalPoints += ptsGain;
            state.qsoCompletedCount++;

            const logEntry = {
                num: state.qsoCompletedCount,
                time: new Date().toLocaleTimeString('it-IT', {hour:'2-digit', minute:'2-digit'}),
                callsign: st.callsign,
                freqKhz: (st.freqHz / 1000).toFixed(1),
                rstSent: '599',
                serialSent: mySerialFormatted,
                rstRcvd: rstRcvdVal || '---',
                serialRcvd: nrRcvdVal ? String(normNrUser).padStart(3, '0') : '---',
                pts: ptsGain,
                errDetail: errDetail
            };

            state.logbook.unshift(logEntry);
            state.mySerialNum++;

            if (badgeEl) badgeEl.textContent = String(state.mySerialNum).padStart(3, '0');
            if (rstInput) rstInput.value = '5NN';
            if (nrInput) nrInput.value = '';
            if (callInput) {
                callInput.value = '';
                callInput.focus();
            }

            window.renderCacciaQsoLogbook();
            window.updateCacciaQsoScoreUI();

            if (radio.mode !== 'run') {
                setTimeout(() => {
                    if (state.radioOn && radio.active) {
                        window.playCacciaQsoStationMorse(side, st, 0, 1.0);
                    }
                }, 300);

                if (state.qsoCompletedCount % 4 === 0) {
                    setTimeout(() => {
                        if (state.radioOn && radio.active && radio.mode === 'search_pounce') {
                            window.generateCacciaQsoStations(side);
                        }
                    }, 2500);
                }
            } else {
                radio.currentQsoStep = 'IDLE';
                radio.activeStation = null;
                const remainingCallers = radio.stations.filter(s => !s.completed);

                if (remainingCallers.length > 0) {
                    setTimeout(() => {
                        if (state.radioOn && radio.active && radio.mode === 'run' && radio.currentQsoStep === 'IDLE') {
                            radio.currentQsoStep = 'LISTENING';
                            remainingCallers.forEach((remSt, idx) => {
                                setTimeout(() => {
                                    if (state.radioOn && radio.active && radio.mode === 'run' && radio.currentQsoStep === 'LISTENING' && !remSt.completed) {
                                        const freqDiff = Math.abs(remSt.freqHz - radio.vfoFreqHz);
                                        window.playCacciaQsoStationMorse(side, remSt, freqDiff, 1.0);
                                    }
                                }, idx * 90);
                            });
                        }
                    }, 500);
                } else {
                    setTimeout(() => {
                        if (state.radioOn && radio.active && radio.mode === 'run' && radio.currentQsoStep === 'IDLE') {
                            window.triggerCacciaQsoRunCq(side);
                        }
                    }, 900);
                }
            }
        });
    };

    /**
     * SINTONIA VFO & GESTIONE DIAL FLUIDA (Collegata a radios.left)
     */
    window.initCacciaQsoUI = function() {
        const dialCanvas = document.getElementById('cacciaQsoVfoCanvas');
        if (!dialCanvas) return;

        const ctx = dialCanvas.getContext('2d');
        window.drawCacciaQsoDial(ctx, window.cacciaQsoState.radios.left.vfoKnobAngle);

        const handleStart = (e) => {
            window.cacciaQsoState.isVfoDragging = true;
            const rect = dialCanvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            const x = clientX - (rect.left + rect.width / 2);
            const y = clientY - (rect.top + rect.height / 2);

            window.cacciaQsoState.vfoLastTouchAngle = Math.atan2(y, x);
        };

        const handleMove = (e) => {
            if (!window.cacciaQsoState.isVfoDragging) return;
            const rect = dialCanvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            const x = clientX - (rect.left + rect.width / 2);
            const y = clientY - (rect.top + rect.height / 2);

            const currentTouchAngle = Math.atan2(y, x);
            let angleDelta = currentTouchAngle - window.cacciaQsoState.vfoLastTouchAngle;

            if (angleDelta > Math.PI) angleDelta -= 2 * Math.PI;
            if (angleDelta < -Math.PI) angleDelta += 2 * Math.PI;

            window.cacciaQsoState.vfoLastTouchAngle = currentTouchAngle;
            window.cacciaQsoState.radios.left.vfoKnobAngle += angleDelta;

            const freqStep = Math.round((angleDelta / (2 * Math.PI)) * 10000);
            window.tuneCacciaQsoVfoBy(freqStep, 'left');

            window.drawCacciaQsoDial(ctx, window.cacciaQsoState.radios.left.vfoKnobAngle);
        };

        const handleEnd = () => {
            window.cacciaQsoState.isVfoDragging = false;
        };

        dialCanvas.onmousedown = dialCanvas.ontouchstart = handleStart;

        if (!window._cacciaQsoListenersBound) {
            window.addEventListener('mousemove', handleMove);
            window.addEventListener('touchmove', handleMove, { passive: true });
            window.addEventListener('mouseup', handleEnd);
            window.addEventListener('touchend', handleEnd);

            // Scorciatoia SO2R: Alt + Freccia Sinistra / Destra per saltare tra i due campi nominativo
            window.addEventListener('keydown', (e) => {
                if (window.cacciaQsoState.subMode !== 'so2r' || !e.altKey) return;
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const el = document.getElementById('cacciaQsoCallInput_left');
                    if (el) el.focus();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const el = document.getElementById('cacciaQsoCallInput_right');
                    if (el) el.focus();
                }
            });

            window._cacciaQsoListenersBound = true;
        }

        dialCanvas.onwheel = (e) => {
            e.preventDefault();
            const step = e.deltaY < 0 ? 50 : -50;
            window.tuneCacciaQsoVfoBy(step, 'left');
            window.cacciaQsoState.radios.left.vfoKnobAngle += (step > 0 ? 0.1 : -0.1);
            window.drawCacciaQsoDial(ctx, window.cacciaQsoState.radios.left.vfoKnobAngle);
        };

        window.updateCacciaQsoFreqDisplay('left');
        window.updateCacciaQsoFreqDisplay('right');
    };

    window.drawCacciaQsoDial = function(ctx, angle) {
        if (!ctx) return;
        const w = ctx.canvas.width = 160;
        const h = ctx.canvas.height = 160;
        const cx = w / 2, cy = h / 2, r = 70;

        ctx.clearRect(0, 0, w, h);

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, 2 * Math.PI);
        ctx.fillStyle = '#222';
        ctx.fill();
        ctx.strokeStyle = '#00bcd4';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.arc(0, -r + 18, 10, 0, 2 * Math.PI);
        ctx.fillStyle = '#00bcd4';
        ctx.fill();

        for (let a = 0; a < 360; a += 30) {
            const rad = a * Math.PI / 180;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rad) * (r - 12), Math.sin(rad) * (r - 12));
            ctx.lineTo(Math.cos(rad) * (r - 4), Math.sin(rad) * (r - 4));
            ctx.strokeStyle = '#666';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        ctx.restore();
    };

    window.tuneCacciaQsoVfoBy = function(stepHz, side = 'left') {
        const radio = window.cacciaQsoState.radios[side];
        if (!radio) return;
        window.tuneCacciaQsoVfoTo(radio.vfoFreqHz + stepHz, side);
    };

    window.tuneCacciaQsoVfoTo = function(targetFreqHz, side = 'left') {
        const radio = window.cacciaQsoState.radios[side];
        if (!radio) return;
        radio.vfoFreqHz = Math.max(7000000, Math.min(7200000, targetFreqHz));
        window.updateCacciaQsoFreqDisplay(side);
    };

    window.updateCacciaQsoFreqDisplay = function(side = 'left') {
        const radio = window.cacciaQsoState.radios[side];
        if (!radio) return;
        const { freqDisplay } = getRadioElements(side);
        if (!freqDisplay) return;

        const hz = radio.vfoFreqHz;
        const mhz = (hz / 1000000).toFixed(5);
        const parts = mhz.split('.');
        freqDisplay.textContent = `0${parts[0]}.${parts[1].substring(0,3)}.${parts[1].substring(3,5)} MHz`;
    };

    /**
     * UPDATE LANCETTA S-METER
     */
    window.updateCacciaQsoSMeter = function(sVal, side = 'left') {
        const { sMeterNeedle, sMeterText } = getRadioElements(side);
        if (!sMeterNeedle) return;

        const clampedS = Math.max(0, Math.min(10, sVal));
        const angle = -45 + (clampedS * 9);
        sMeterNeedle.style.transform = `rotate(${angle}deg)`;

        if (sMeterText) {
            sMeterText.textContent = clampedS >= 9 ? "S9+" : `S${clampedS}`;
        }
    };

    /**
     * RENDERING TABELLA LOGBOOK
     */
    window.renderCacciaQsoLogbook = function() {
        const bodyEl = document.getElementById('cacciaQsoLogTableBody');
        if (!bodyEl) return;

        bodyEl.innerHTML = '';
        window.cacciaQsoState.logbook.forEach(row => {
            const tr = document.createElement('tr');
            const statusLabel = row.pts > 0 ? `+${row.pts}` : `0 (${row.errDetail || 'ERR'})`;
            tr.innerHTML = `
                <td><b>${row.num}</b></td>
                <td>${row.time}</td>
                <td><b style="color:var(--link-color);">${row.callsign}</b></td>
                <td>${row.freqKhz} kHz</td>
                <td>${row.rstSent} / ${row.serialSent}</td>
                <td>${row.rstRcvd} / ${row.serialRcvd}</td>
                <td><b style="color:${row.pts > 0 ? '#4caf50' : '#f44336'};">${statusLabel}</b></td>
            `;
            bodyEl.appendChild(tr);
        });
    };

    window.updateCacciaQsoScoreUI = function() {
        const ptsEl = document.getElementById('cacciaQsoPointsDisplay');
        const qsoEl = document.getElementById('cacciaQsoCountDisplay');
        if (ptsEl) ptsEl.textContent = `Punti Contest: ${window.cacciaQsoState.totalPoints}`;
        if (qsoEl) qsoEl.textContent = `QSO: ${window.cacciaQsoState.qsoCompletedCount}`;
    };

    /**
     * TIMER CONTEST & FINE PARTITA
     */
    window.startCacciaQsoTimer = function() {
        if (window.cacciaQsoState.timerInterval) clearInterval(window.cacciaQsoState.timerInterval);

        window.cacciaQsoState.timerInterval = setInterval(() => {
            const state = window.cacciaQsoState;
            state.timeRemainingSec--;

            const timerEl = document.getElementById('cacciaQsoTimerDisplay');
            if (timerEl) {
                const mins = Math.floor(state.timeRemainingSec / 60);
                const secs = state.timeRemainingSec % 60;
                timerEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                timerEl.style.color = (state.timeRemainingSec <= 60) ? '#f44336' : 'var(--champ-color)';
            }

            if (state.timeRemainingSec <= 0) {
                window.finishCacciaQsoGame();
            }
        }, 1000);
    };

    window.finishCacciaQsoGame = function() {
        const state = window.cacciaQsoState;
        if (state.timerInterval) clearInterval(state.timerInterval);
        if (window.cacciaQsoAudioInterval) clearInterval(window.cacciaQsoAudioInterval);

        window.toggleCacciaQsoPower(false);

        const msg = `🏁 CONTEST CONCLUSO!\n\nQSO Completati: ${state.qsoCompletedCount}\nPunti Totali: ${state.totalPoints} pt`;
        if (window.tg && window.tg.showAlert) window.tg.showAlert(msg); else alert(msg);

        if (state.totalPoints > 0 && window.myId && window.db) {
            const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
            window.db.ref(`leaderboard/caccia_qso/${todayStr}/${window.myId}`).set({
                name: window.myName || "Operatore HF",
                score: state.totalPoints,
                qsos: state.qsoCompletedCount,
                durationMin: Math.round(state.sessionDurationSec / 60),
                date: todayStr,
                ts: Date.now()
            }).catch(() => {});
        }

        window.goBackToMenu();
    };

})();
