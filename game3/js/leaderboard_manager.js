// js/leaderboard_manager.js

window.lbGroups = {
    daily: [
        { val: 'tri_daily', it: '🏆 Sfida Tripla (Oggi)', en: '🏆 Triple Daily (Today)' },
        { val: 'tri_daily_monthly', it: '🏆 Sfida Tripla (Mese - Medagliere)', en: '🏆 Triple Daily (Monthly Medals)' },
        { val: 'daily_challenge', it: '📅 Sfida Giornaliera (Oggi)', en: '📅 Classic Daily (Today)' },
        { val: 'daily_monthly', it: '📅 Sfida Giornaliera (Mese - Medagliere)', en: '📅 Classic Daily (Monthly Medals)' },
        { val: 'custom_contest', it: '🏆 Sfida Speciale (Flash Contest)', en: '🏆 Special Flash Contest' },
        { val: 'cwg_activity_monthly', it: '📻 Activity - CWG (Mese)', en: '📻 Activity - CWG (Monthly)' },
        { val: 'my_history', it: '📜 I Miei Match Recenti', en: '📜 My Recent Matches' },
        { val: 'room', it: '🏁 Ultima Partita (Sessione)', en: '🏁 Last Match (Session)' }
    ],
    single: [
        { val: 'std_single', it: '👤 Record Parole', en: '👤 Words Records' },
        { val: 'std_plus_single', it: '👤 Record Parole +', en: '👤 Words + Records' },
        { val: 'code_groups_single', it: '👤 Record Gruppi (5 Chars)', en: '👤 Code Groups Records' },
        { val: 'target_training_single', it: '👤 Record Mirato (Radar)', en: '👤 Targeted Records (Radar)' },
        { val: 'chars_single', it: '👤 Record Caratteri', en: '👤 Chars Records' },
        { val: 'quiz_single', it: '👤 Record Quiz', en: '👤 Quiz Records' },
        { val: 'custom_single', it: '👤 Record Personale', en: '👤 Personal Records' }
    ],
    multi: [
        { val: 'std_multi', it: '⚔️ Match Parole (Multi)', en: '⚔️ Words Matches' },
        { val: 'std_plus_multi', it: '⚔️ Match Parole + (Multi)', en: '⚔️ Words + Matches' },
        { val: 'code_groups_multi', it: '⚔️ Match Gruppi (5 Chars)', en: '⚔️ Code Groups Matches' },
        { val: 'target_training_multi', it: '⚔️ Match Mirato (Multi)', en: '⚔️ Targeted Matches' },
        { val: 'chars_multi', it: '⚔️ Match Caratteri (Multi)', en: '⚔️ Chars Matches' },
        { val: 'quiz_multi', it: '⚔️ Match Quiz (Multi)', en: '⚔️ Quiz Matches' },
        { val: 'pingpong', it: '🏓 Match Ping Pong', en: '🏓 Ping Pong Matches' },
        { val: 'trn_global', it: '🏆 Classifica Team', en: '🏆 Team Standings' }
    ],
    special: [
        { val: 'weekly_callsign', it: '🎙️ Sfida del Lunedì (Nominativi)', en: '🎙️ Monday Callsign Challenge' },
        { val: 'la_torre', it: '🗼 La Torre (Scalata)', en: '🗼 The Tower (Climb)' },
        { val: 'arcade', it: '🕹️ Arcade Interception', en: '🕹️ Arcade Interception' },
        { val: 'memory_cw', it: '🧩 Gioco delle Coppie (Memory CW)', en: '🧩 Memory CW (Card Pairs)' },
        { val: 'cwfreak', it: '🎙️ Nominativi (CW Freak)', en: '🎙️ Callsigns (CW Freak)' }
    ],
    ratings: [
        { val: 'game_ratings', it: '👍 Gradimento Modalità', en: '👍 Mode Ratings' }
    ]
};

window.switchLBGroup = async function(groupId) {
    console.log("LB: Switching to group:", groupId);
    document.querySelectorAll('#lbCategoryTabs .tab-btn').forEach(b => b.classList.remove('active-tab'));
    const activeBtn = document.getElementById('tab' + groupId.charAt(0).toUpperCase() + groupId.slice(1) + 'LB');
    if (activeBtn) activeBtn.classList.add('active-tab');

    const select = document.getElementById('lbModeSelect');
    if (!select) return;

    select.innerHTML = '';
    const modes = window.lbGroups[groupId] || [];
    const isBetaTester = (typeof window.isUserCwgBetaTester === 'function') ? await window.isUserCwgBetaTester() : false;
    const isWeeklyBeta = (typeof window.isWeeklyCallsignBetaTester === 'function') ? await window.isWeeklyCallsignBetaTester() : false;

    if (groupId === 'special' && db) {
        try {
            const cSettingsSnap = await db.ref('appConfig/weekly_callsign_challenge_settings').once('value');
            if (cSettingsSnap.exists()) {
                const s = cSettingsSnap.val() || {};
                const dayNames = { 0: "Domenica", 1: "Lunedì", 2: "Martedì", 3: "Mercoledì", 4: "Giovedì", 5: "Venerdì", 6: "Sabato" };
                const enabledDay = parseInt(s.enabledDay !== undefined ? s.enabledDay : 1);
                const dayName = dayNames[enabledDay] || "Lunedì";

                const wcObj = modes.find(x => x.val === 'weekly_callsign');
                if (wcObj) wcObj.it = `🎙️ Sfida del ${dayName} (Nominativi)`;
            }
        } catch(e) {}
    }

    const customSnap = await db.ref('activity/custom_contest_settings').once('value').catch(() => null);
    const customSettings = (customSnap && customSnap.exists()) ? customSnap.val() : {};

    modes.forEach(m => {
        if (m.val === 'cwg_activity_monthly' && !isBetaTester) return;
        if (m.val === 'weekly_callsign' && !isWeeklyBeta) return;
        if (m.val === 'custom_contest') {
            const isCustomAllowed = (customSettings.allUsersEnabled === true || customSettings.allUsersEnabled === undefined) || isBetaTester;
            if (!isCustomAllowed) return;
        }

        const opt = document.createElement('option');
        opt.value = m.val;
        opt.textContent = currentLang === 'it' ? m.it : m.en;
        select.appendChild(opt);
    });

    if (select.options.length > 0) {
        select.value = select.options[0].value;
        window.showLeaderboardTab(select.options[0].value);
    }
};

window.showLeaderboardTab = function(modeValue) {
    console.log("LB: Showing tab for mode:", modeValue);
    if (els.trnSubTabs) els.trnSubTabs.style.display = 'none';
    if (els.lbFilterArea) els.lbFilterArea.style.display = 'none';
    if (els.roomWinnerBanner) els.roomWinnerBanner.style.display = 'none';
    if (els.waitingOthersText) els.waitingOthersText.style.display = 'none';

    if (els.btnShareDaily) {
        if (totalScore > 0 && ['daily_challenge', 'tri_daily', 'weekly_callsign', 'standard', 'standard_plus', 'callsign', 'la_torre', 'arcade'].includes(currentMode)) {
            els.btnShareDaily.style.display = 'block';
            let shareLabel = "📢 Condividi Risultato";
            if (currentMode === 'daily_challenge') shareLabel = "📢 Condividi Sfida Giornaliera";
            else if (currentMode === 'tri_daily') shareLabel = "📢 Condividi Sfida Tripla";
            else if (currentMode === 'weekly_callsign') shareLabel = "📢 Condividi Sfida Nominativi";
            els.btnShareDaily.textContent = shareLabel;
        } else {
            els.btnShareDaily.style.display = 'none';
        }
    }

    const filterVal = els.lbWordFilter ? els.lbWordFilter.value : 'all';

    const renderLastMatchOrHistory = (snap) => {
        const playersData = snap && snap.exists() ? snap.val() : null;
        if (playersData) {
            window.renderRoomLeaderboard(playersData);
        } else {
            window.fetchAndRenderLastMatchFromHistory();
        }
    };

    if (modeValue === 'room' || modeValue === 'last_match') {
        els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Caricamento sessione...':'Loading session...'}</p>`;

        if (els.roomWinnersArea) els.roomWinnersArea.style.display = 'block';
        if (roomCode) {
            db.ref(`rooms/${roomCode}/players`).once('value', renderLastMatchOrHistory);
        } else if (window.lastFinishedRoomCode) {
            db.ref(`rooms/${window.lastFinishedRoomCode}/players`).once('value', renderLastMatchOrHistory);
        } else {
            window.fetchAndRenderLastMatchFromHistory();
        }
    } else if (modeValue === 'my_history') {
        window.fetchAndRenderMyHistory();
    } else if (modeValue === 'tri_daily') {
        window.fetchAndRenderTriDailyLeaderboard();
    } else if (modeValue === 'tri_daily_monthly' || modeValue === 'daily_monthly') {
        window.fetchAndRenderMonthlyLeaderboard(modeValue);
    } else if (modeValue === 'cwg_activity_monthly') {
        window.fetchAndRenderCwgActivityMonthlyLeaderboard();
    } else if (modeValue === 'custom_contest') {
        window.fetchAndRenderCustomContestLeaderboard();
    } else if (modeValue === 'daily_challenge') {
        window.fetchAndRenderDailyChallengeLeaderboard(0);
    } else if (modeValue === 'trn_global') {
        if (els.trnSubTabs) els.trnSubTabs.style.display = 'flex';
        window.fetchAndRenderGlobalLeaderboard('tournaments', null);
    } else if (modeValue === 'cwfreak') {
        window.fetchAndRenderGlobalLeaderboard('callsign', null);
    } else if (modeValue === 'weekly_callsign') {
        window.fetchAndRenderGlobalLeaderboard('weekly_callsign', null);
    } else if (modeValue === 'arcade') {
        window.fetchAndRenderGlobalLeaderboard('arcade', null);
    } else if (modeValue === 'la_torre') {
        window.fetchAndRenderGlobalLeaderboard('la_torre', null);
    } else if (modeValue === 'game_ratings') {
        window.fetchAndRenderGameRatings();
    } else {
        // Gestione dinamica Multi/Single per Parole, Caratteri, Quiz, Ping Pong
        if (els.lbFilterArea) els.lbFilterArea.style.display = 'block';

        let baseMode = 'standard';
        if (modeValue.includes('std_plus')) baseMode = 'standard_plus';
        else if (modeValue.includes('code_groups')) baseMode = 'code_groups';
        else if (modeValue.includes('target_training')) baseMode = 'target_training';
        else if (modeValue.includes('chars')) baseMode = 'chars';
        else if (modeValue.includes('quiz')) baseMode = 'quiz';
        else if (modeValue.includes('callsign')) baseMode = 'callsign';
        else if (modeValue.includes('custom')) baseMode = 'custom';
        else if (modeValue.includes('pingpong')) baseMode = 'pingpong';

        let isMulti = modeValue.endsWith('_multi') || modeValue === 'pingpong';

        console.log("LB: BaseMode determined:", baseMode, "isMulti:", isMulti);

        if (isMulti) {
            // Le "Sfide" Multi mostrano la cronologia dei match (recent_matches)
            window.populateDynamicFilters(`recent_matches/${baseMode}${isMulti && baseMode !== 'pingpong' ? '_multi' : ''}`, '');
            window.fetchAndRenderGlobalLeaderboard(modeValue, filterVal);
        } else {
            // Le classifiche "Solo" mostrano i record individuali (leaderboard/MODE/single_COUNT)
            window.populateDynamicFilters(baseMode, 'single');
            window.fetchAndRenderGlobalLeaderboard(modeValue, filterVal);
        }
    }
};

window.fetchAndRenderLastMatchFromHistory = function() {
    if (!els.leaderboardContainer) return;

    db.ref(`users/${myId}/history`).limitToLast(1).once('value', snap => {
        if (!snap.exists()) {
            els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Nessun match recente trovato.':'No recent match found.'}</p>`;
            return;
        }

        let lastMatch = null;
        snap.forEach(c => lastMatch = c.val());

        if (!lastMatch) return;

        els.leaderboardContainer.innerHTML = '';

        // Creiamo una visualizzazione simile alla classifica di stanza per l'utente singolo
        const playersArray = [{
            id: myId,
            name: myName,
            username: tgUsername,
            score: lastMatch.score || 0,
            wpm: lastMatch.wpm || 0,
            finished: true,
            matchDetails: lastMatch.details || []
        }];

        // Titolo informativo del fallback
        const info = document.createElement('p');
        info.style.cssText = "text-align:center; font-size:0.75em; color:var(--hint-color); margin-bottom:10px; font-style:italic;";
        const modeName = window.GAME_MODES[lastMatch.mode]?.titleIt || lastMatch.mode;
        info.textContent = `${currentLang==='it'?'Ultima partita salvata:':'Last saved match:'} ${modeName}`;
        els.leaderboardContainer.appendChild(info);

        if (lastMatch.type === 'multi') {
            // Se era un match multiplayer, cerchiamo di recuperare i dati completi se ancora presenti
            window.renderHeadToHeadView(playersArray, els.leaderboardContainer);
        } else {
            window.renderRoomLeaderboard({ [myId]: playersArray[0] });
        }
    });
};

window.fetchAndRenderMyHistory = function() {
    const container = els.leaderboardContainer || document.getElementById('leaderboardContainer');
    if (!container) return;

    container.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Caricamento storico...':'Loading history...'}</p>`;

    const targetUid = window.myId;
    if (!db || !targetUid) {
        container.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Connessione in corso...':'Connecting...'}</p>`;
        return;
    }

    db.ref(`users/${targetUid}/history`).limitToLast(15).once('value').then(snap => {
        let matches = [];
        if (snap.exists()) {
            snap.forEach(child => {
                const m = child.val();
                if (m && typeof m === 'object') {
                    m.id = child.key;
                    matches.push(m);
                }
            });
        }
        matches.reverse(); // Più recenti in alto
        matches = matches.slice(0, 30); // Prendi al massimo le 30 più recenti

        if (matches.length === 0) {
            container.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Non hai ancora giocato nessuna partita.':'You haven\'t played any matches yet.'}</p>`;
            return;
        }

        container.innerHTML = '';
        matches.forEach(m => {
            const row = document.createElement('div');
            row.className = 'leaderboard-row';
            row.style.cssText = "margin-bottom:8px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; border-left:4px solid var(--link-color); cursor:pointer;";

            let dateStr = "Oggi";
            try {
                const tsVal = Number(m.date || m.ts || 0);
                if (tsVal > 0) {
                    dateStr = new Date(tsVal).toLocaleDateString('it-IT', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
                } else if (typeof m.date === 'string' && m.date) {
                    dateStr = m.date;
                }
            } catch(e) {}

            let modeName = m.mode || 'standard';
            if (window.GAME_MODES && window.GAME_MODES[m.mode]) {
                modeName = window.GAME_MODES[m.mode].titleIt || m.mode;
            } else if (m.mode === 'daily_challenge') {
                modeName = 'Sfida Giornaliera';
            } else if (m.mode === 'tri_daily') {
                modeName = 'Sfida Tripla';
            } else if (m.mode === 'weekly_callsign') {
                modeName = 'Sfida Nominativi';
            }

            row.innerHTML = `
                <div style="flex-grow:1;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <b style="color:var(--text-color); font-size:0.9em;">${modeName}</b>
                        <small style="color:var(--hint-color); font-size:0.75em;">${dateStr}</small>
                    </div>
                    <div style="font-size:0.85em; margin-top:4px; display:flex; gap:10px; color:var(--hint-color);">
                        <span>Punti: <b style="color:#4caf50;">${m.score || 0}</b></span>
                        <span>Velocità: <b style="color:var(--link-color);">${m.wpm || m.peakWpm || 20} WPM</b></span>
                        <span>${m.wordCount || 10} str.</span>
                    </div>
                </div>
                <div style="margin-left:10px; opacity:0.6; font-size:1.1em;">🔍</div>
            `;

            row.onclick = () => {
                if (m.details && Array.isArray(m.details) && m.details.length > 0) {
                    window.showPlayerDetailsModal(window.myName, m.details);
                } else if (m.histKey || m.id) {
                    const fetchKey = m.histKey || m.id;
                    db.ref(`users/${window.myId}/history_details/${fetchKey}`).once('value').then(s => {
                        if (s.exists() && s.val()) {
                            window.showPlayerDetailsModal(window.myName, s.val());
                        } else {
                            showToast(currentLang === 'it' ? "Dettagli non disponibili per questa partita." : "Details not available for this match.");
                        }
                    }).catch(() => {
                        showToast(currentLang === 'it' ? "Dettagli non disponibili." : "Details not available.");
                    });
                } else {
                    showToast(currentLang === 'it' ? "Dettagli non disponibili per questa partita." : "Details not available for this match.");
                }
            };

            container.appendChild(row);
        });
    }).catch(err => {
        console.error("Fetch My History Error:", err);
        container.innerHTML = `<p style="text-align:center; padding:20px; color:#f44336;">${currentLang==='it'?'Errore durante il caricamento dello storico.':'Error loading history.'}</p>`;
    });
};

window.populateDynamicFilters = function(modePath, subTypeFilter = "") {
    if (!els.lbWordFilter || !db) return;
    const currentValue = els.lbWordFilter.value;
    const isIt = (typeof currentLang === 'undefined' || currentLang === 'it');

    let counts = new Set();
    const cleanMode = modePath.replace('recent_matches/', '').replace('_multi', '').replace('standard_plus', 'standard');

    // Promesse di lettura simultanee per raccogliere QUALSIASI taglio di parole esistente da tutte le fonti
    Promise.all([
        db.ref(`leaderboard/recent_matches/${cleanMode}_multi`).once('value').catch(() => null),
        db.ref(`leaderboard/categories/${cleanMode}`).once('value').catch(() => null),
        db.ref(`leaderboard/${cleanMode}`).once('value').catch(() => null),
        window.myId ? db.ref(`users/${window.myId}/history`).limitToLast(30).once('value').catch(() => null) : Promise.resolve(null)
    ]).then(([multiSnap, catSnap, modeSnap, histSnap]) => {
        // 1. Da recent_matches
        if (multiSnap && multiSnap.exists()) {
            multiSnap.forEach(c => {
                const k = c.key;
                if (k && !isNaN(Number(k)) && Number(k) > 0) counts.add(String(k));
                else if (c.hasChildren()) {
                    c.forEach(m => {
                        const val = m.val();
                        if (val && val.wordCount) counts.add(String(val.wordCount));
                    });
                }
            });
        }

        // 2. Da categories
        if (catSnap && catSnap.exists()) {
            catSnap.forEach(c => {
                if (c.key && !isNaN(Number(c.key)) && Number(c.key) > 0) counts.add(String(c.key));
            });
        }

        // 3. Da leaderboard/MODE (es. single_10, single_13, multi_20)
        if (modeSnap && modeSnap.exists()) {
            modeSnap.forEach(c => {
                const k = c.key;
                if (k && (k.startsWith('single_') || k.startsWith('multi_'))) {
                    const wcNum = k.split('_')[1];
                    if (wcNum && !isNaN(Number(wcNum))) counts.add(String(wcNum));
                }
            });
        }

        // 4. Dallo storico utente
        if (histSnap && histSnap.exists()) {
            histSnap.forEach(c => {
                const val = c.val();
                if (val && val.wordCount && !isNaN(Number(val.wordCount))) counts.add(String(val.wordCount));
            });
        }

        let options = [`<option value="all">${isIt ? 'Tutte le quantità' : 'All quantities'}</option>`];
        let sortedCounts = Array.from(counts).sort((a,b) => parseInt(a) - parseInt(b));

        if (sortedCounts.length === 0) {
            sortedCounts = ['3', '5', '10', '13', '15', '20', '25', '30', '40', '50'];
        }

        sortedCounts.forEach(c => {
            options.push(`<option value="${c}">${c} ${isIt ? 'Parole' : 'Words'}</option>`);
        });

        els.lbWordFilter.innerHTML = options.join('');
        if (sortedCounts.includes(currentValue) || currentValue === 'all') {
            els.lbWordFilter.value = currentValue;
        }
    }).catch(() => {
        const fallbackCounts = ['3', '5', '10', '13', '15', '20', '25', '30', '40', '50'];
        let options = [`<option value="all">${isIt ? 'Tutte le quantità' : 'All quantities'}</option>`];
        fallbackCounts.forEach(c => options.push(`<option value="${c}">${c} ${isIt ? 'Parole' : 'Words'}</option>`));
        els.lbWordFilter.innerHTML = options.join('');
    });
};

window.fetchAndRenderTriDailyLeaderboard = function(requestedOffset = 0) {
    const container = els.leaderboardContainer;
    if (!container) return;

    window.triDailyDayOffset = requestedOffset;

    const targetDateObj = new Date();
    targetDateObj.setDate(targetDateObj.getDate() - requestedOffset);

    const year = targetDateObj.getFullYear();
    const month = String(targetDateObj.getMonth() + 1).padStart(2, '0');
    const day = String(targetDateObj.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const formattedDateLabel = `${day}/${month}/${year}`;

    const hasPrev = requestedOffset < 90;
    const hasNext = requestedOffset > 0;

    const prevBtn = hasPrev
        ? `<button onclick="window.fetchAndRenderTriDailyLeaderboard(${requestedOffset + 1})" title="Giorno Precedente" style="background:none; border:1px solid #ff9800; color:#ff9800; font-size:0.85em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">◀️ Passata</button>`
        : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.85em; padding:3px 8px; border-radius:6px; white-space:nowrap;">◀️ Passata</button>`;

    const nextBtn = hasNext
        ? `<button onclick="window.fetchAndRenderTriDailyLeaderboard(${requestedOffset - 1})" title="Giorno Successivo" style="background:none; border:1px solid #ff9800; color:#ff9800; font-size:0.85em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">Recente ▶️</button>`
        : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.85em; padding:3px 8px; border-radius:6px; white-space:nowrap;">Recente ▶️</button>`;

    let htmlHeader = `
        <div style="background:rgba(255,152,0,0.12); padding:10px 12px; border-radius:10px; border:1px solid #ff9800; margin-bottom:12px; text-align:center;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <div>${prevBtn}</div>
                <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">
                    <b style="color:#ff9800; font-size:1.02em;">🏆 Sfida Tripla (3 Sessioni)</b><br>
                    <small style="color:var(--hint-color); font-size:0.85em; font-weight:bold;">📅 Data: ${dateStr} ${requestedOffset === 0 ? '(Oggi)' : ''}</small>
                </div>
                <div>${nextBtn}</div>
            </div>
        </div>
    `;

    container.innerHTML = htmlHeader + `<p style="text-align:center; padding:20px; color:var(--hint-color);">Caricamento classifica del ${formattedDateLabel}...</p>`;

    if (!db) return;

    db.ref(`leaderboard/tri_daily/${dateStr}`).orderByChild('totalScore').limitToLast(100).once('value', snapshot => {
        if (!snapshot.exists()) {
            container.innerHTML = htmlHeader + `<p style="text-align:center; color:var(--hint-color); padding:20px;">Nessun risultato registrato per la Sfida Tripla del ${formattedDateLabel}.</p>`;
            return;
        }

        const isToday = (requestedOffset === 0);
        const nowHour = new Date().getHours();
        const isSlotTimeReached = (slotId) => {
            if (!isToday) return true;
            if (slotId === 'morning') return nowHour >= 6;
            if (slotId === 'afternoon') return nowHour >= 12;
            if (slotId === 'evening') return nowHour >= 18;
            return false;
        };

        const players = [];
        snapshot.forEach(child => {
            const pVal = child.val();
            if (pVal && typeof pVal === 'object') {
                const mPts = (isSlotTimeReached('morning') && Number(pVal.morningScore) > 0) ? Number(pVal.morningScore) : 0;
                const aPts = (isSlotTimeReached('afternoon') && Number(pVal.afternoonScore) > 0) ? Number(pVal.afternoonScore) : 0;
                const ePts = (isSlotTimeReached('evening') && Number(pVal.eveningScore) > 0) ? Number(pVal.eveningScore) : 0;

                const realSlots = (mPts > 0 ? 1 : 0) + (aPts > 0 ? 1 : 0) + (ePts > 0 ? 1 : 0);
                const realTotalScore = mPts + aPts + ePts;

                players.push({
                    id: child.key,
                    ...pVal,
                    completedSlots: realSlots,
                    totalScore: realTotalScore
                });
            }
        });

        players.sort((a, b) => (Number(b.totalScore) - Number(a.totalScore)) || (Number(b.peakWpm) - Number(a.peakWpm)));

        let html = htmlHeader + `
            <table class="leaderboard-table" style="width:100% !important; border-collapse:collapse; font-size:0.85em; table-layout:auto;">
                <thead>
                    <tr style="border-bottom:2px solid var(--link-color); text-align:left;">
                        <th style="padding:6px;">#</th>
                        <th style="padding:6px;">Telegrafista</th>
                        <th style="padding:6px; text-align:center;">Sessioni</th>
                        <th style="padding:6px; text-align:right;">Punti Totali</th>
                        <th style="padding:6px; text-align:right;">Picco WPM</th>
                    </tr>
                </thead>
                <tbody>
        `;

        players.forEach((p, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            const isMe = (p.id === window.myId);
            const name = (typeof window.escapeHtml === 'function') ? window.escapeHtml(p.name || 'Telegrafista') : (p.name || 'Telegrafista');
            const slots = `${p.completedSlots || 1}/3`;
            const score = p.totalScore || 0;
            const wpm = Number(p.peakWpm || p.finalWpm || p.wpm || 0) || 15;

            const boxId = `tri_comment_box_${idx}_${p.id}`;
            const commentText = p.comment ? ((typeof window.escapeHtml === 'function') ? window.escapeHtml(p.comment) : p.comment) : "";
            const commentBtn = commentText ? `<button class="action-btn-small btn-secondary" onclick="window.togglePlayerCommentBox('${boxId}')" title="Leggi commento a caldo" style="width:auto; padding:1px 5px; margin-left:6px; font-size:0.75em;">💬</button>` : "";
            const isMeOrAdmin = (isMe || window.isAdmin);
            const commentPath = `leaderboard/tri_daily/${dateStr}/${p.id}/comment`;
            const trashBtn = isMeOrAdmin ? `<button onclick="window.deletePlayerComment('${commentPath}', '${boxId}')" title="Elimina commento" style="background:none; border:none; color:#f44336; cursor:pointer; font-size:0.9em; margin-left:6px;">🗑️</button>` : "";

            const realQsosBadge = (p.realQsos && Number(p.realQsos) > 0) ? `<span style="font-size:0.75em; color:#00bcd4; font-weight:bold; margin-left:4px;" title="QSO Reali effettuati in radio oggi">[📻 ${p.realQsos} QSO]</span>` : "";

            html += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(255,152,0,0.15); font-weight:bold;' : ''}">
                    <td style="padding:8px 6px;">${medal}</td>
                    <td style="padding:8px 6px;">${name} ${realQsosBadge} ${commentBtn}</td>
                    <td style="padding:8px 6px; text-align:center; color:#2e7d32;"><b>${slots}</b></td>
                    <td style="padding:8px 6px; text-align:right; color:#ff9800;"><b>${score} pt</b></td>
                    <td style="padding:8px 6px; text-align:right;">${wpm} WPM</td>
                </tr>
            `;

            if (commentText) {
                html += `
                    <tr id="${boxId}" style="display:none; background:rgba(0,188,212,0.12); border-bottom:2px solid #00bcd4;">
                        <td colspan="5" style="padding:8px 14px; text-align:left; width:100%; box-sizing:border-box;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; width:100%; max-width:100%; box-sizing:border-box; gap:10px;">
                                <div style="font-style:italic; font-weight:normal; font-size:0.88em; line-height:1.45; color:var(--text-color); flex:1; word-break:break-word; white-space:normal;">
                                    💭 <b>Commento:</b> "${commentText}"
                                </div>
                                <div style="flex-shrink:0;">${trashBtn}</div>
                            </div>
                        </td>
                    </tr>
                `;
            }
        });

        html += `</tbody></table>`;
        container.innerHTML = html;
    });
};

window.fetchAndRenderDailyChallengeLeaderboard = function(requestedOffset = 0) {
    const container = els.leaderboardContainer;
    if (!container) return;

    window.dailyChallengeDayOffset = requestedOffset;

    const targetDateObj = new Date();
    targetDateObj.setDate(targetDateObj.getDate() - requestedOffset);

    const year = targetDateObj.getFullYear();
    const month = String(targetDateObj.getMonth() + 1).padStart(2, '0');
    const day = String(targetDateObj.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const formattedDateLabel = `${day}/${month}/${year}`;

    const hasPrev = requestedOffset < 90;
    const hasNext = requestedOffset > 0;

    const prevBtn = hasPrev
        ? `<button onclick="window.fetchAndRenderDailyChallengeLeaderboard(${requestedOffset + 1})" title="Giorno Precedente" style="background:none; border:1px solid #e040fb; color:#e040fb; font-size:0.85em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">◀️ Passata</button>`
        : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.85em; padding:3px 8px; border-radius:6px; white-space:nowrap;">◀️ Passata</button>`;

    const nextBtn = hasNext
        ? `<button onclick="window.fetchAndRenderDailyChallengeLeaderboard(${requestedOffset - 1})" title="Giorno Successivo" style="background:none; border:1px solid #e040fb; color:#e040fb; font-size:0.85em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">Recente ▶️</button>`
        : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.85em; padding:3px 8px; border-radius:6px; white-space:nowrap;">Recente ▶️</button>`;

    let htmlHeader = `
        <div style="background:rgba(224,64,251,0.12); padding:10px 12px; border-radius:10px; border:1px solid #e040fb; margin-bottom:12px; text-align:center;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <div>${prevBtn}</div>
                <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">
                    <b style="color:#e040fb; font-size:1.02em;">📅 Sfida Giornaliera Classica</b><br>
                    <small style="color:var(--hint-color); font-size:0.85em; font-weight:bold;">📅 Data: ${dateStr} ${requestedOffset === 0 ? '(Oggi)' : ''}</small>
                </div>
                <div>${nextBtn}</div>
            </div>
        </div>
    `;

    container.innerHTML = htmlHeader + `<p style="text-align:center; padding:20px; color:var(--hint-color);">Caricamento classifica del ${formattedDateLabel}...</p>`;

    if (!db) return;

    db.ref(`leaderboard/daily_challenge/${dateStr}`).orderByChild('score').limitToLast(100).once('value', snapshot => {
        if (!snapshot.exists()) {
            container.innerHTML = htmlHeader + `<p style="text-align:center; color:var(--hint-color); padding:20px;">Nessun risultato registrato per la Sfida Giornaliera del ${formattedDateLabel}.</p>`;
            return;
        }

        let players = [];
        snapshot.forEach(child => {
            let p = child.val();
            if (p && (Number(p.score) > 0 || p.name)) {
                p.id = child.key;
                p.dbPath = `leaderboard/daily_challenge/${dateStr}/${child.key}`;
                players.push(p);
            }
        });

        players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));

        let html = htmlHeader + `
            <table class="leaderboard-table" style="width:100%; border-collapse:collapse; font-size:0.85em;">
                <thead>
                    <tr style="border-bottom:2px solid #e040fb; text-align:left;">
                        <th style="padding:6px;">#</th>
                        <th style="padding:6px;">Telegrafista</th>
                        <th style="padding:6px; text-align:right;">Punteggio</th>
                        <th style="padding:6px; text-align:right;">Velocità</th>
                    </tr>
                </thead>
                <tbody>
        `;

        players.forEach((p, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            const isMe = (p.id === window.myId);
            const name = (typeof window.escapeHtml === 'function') ? window.escapeHtml(p.name || 'Telegrafista') : (p.name || 'Telegrafista');
            const score = p.score || 0;
            const wpm = p.wpm || p.peakWpm || 20;

            const boxId = `daily_comment_box_${idx}_${p.id}`;
            const commentText = p.comment ? ((typeof window.escapeHtml === 'function') ? window.escapeHtml(p.comment) : p.comment) : "";
            const commentBtn = commentText ? `<button class="action-btn-small btn-secondary" onclick="window.togglePlayerCommentBox('${boxId}')" title="Leggi commento a caldo" style="width:auto; padding:1px 5px; margin-left:6px; font-size:0.75em;">💬</button>` : "";
            const isMeOrAdmin = (isMe || window.isAdmin);
            const commentPath = `leaderboard/daily_challenge/${dateStr}/${p.id}/comment`;
            const trashBtn = isMeOrAdmin ? `<button onclick="window.deletePlayerComment('${commentPath}', '${boxId}')" title="Elimina commento" style="background:none; border:none; color:#f44336; cursor:pointer; font-size:0.9em; margin-left:6px;">🗑️</button>` : "";

            const realQsosBadge = (p.realQsos && Number(p.realQsos) > 0) ? `<span style="font-size:0.75em; color:#00bcd4; font-weight:bold; margin-left:4px;" title="QSO Reali effettuati in radio oggi">[📻 ${p.realQsos} QSO]</span>` : "";

            html += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(224,64,251,0.18); font-weight:bold;' : ''}">
                    <td style="padding:8px 6px;">${medal}</td>
                    <td style="padding:8px 6px;">${name} ${realQsosBadge} ${commentBtn}</td>
                    <td style="padding:8px 6px; text-align:right; color:#e040fb;"><b>${score} pt</b></td>
                    <td style="padding:8px 6px; text-align:right;">${wpm} WPM</td>
                </tr>
            `;

            if (commentText) {
                html += `
                    <tr id="${boxId}" style="display:none; background:rgba(0,188,212,0.12); border-bottom:2px solid #00bcd4;">
                        <td colspan="4" style="padding:8px 14px; text-align:left; width:100%; box-sizing:border-box;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; width:100%; max-width:100%; box-sizing:border-box; gap:10px;">
                                <div style="font-style:italic; font-weight:normal; font-size:0.88em; line-height:1.45; color:var(--text-color); flex:1; word-break:break-word; white-space:normal;">
                                    💭 <b>Commento:</b> "${commentText}"
                                </div>
                                <div style="flex-shrink:0;">${trashBtn}</div>
                            </div>
                        </td>
                    </tr>
                `;
            }
        });

        html += `</tbody></table>`;
        container.innerHTML = html;
    });
};

window.fetchAndRenderMonthlyLeaderboard = function(mode) {
    const container = els.leaderboardContainer;
    if (!container) return;

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const isTri = (mode === 'tri_daily_monthly');
    const titleText = isTri ? "🏆 Classifica Mensile Sfida Tripla" : "📅 Classifica Mensile Sfida Giornaliera";
    const nodePath = isTri ? "leaderboard/tri_daily" : "leaderboard/daily_challenge";

    container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">Caricamento piazzamenti del mese (${currentMonthStr})...</p>`;

    if (!db) return;

    // Leggiamo tutti i giorni del mese corrente (da 01 fino a oggi)
    const promises = [];
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = `${currentMonthStr}-${String(day).padStart(2, '0')}`;
        promises.push(
            db.ref(`${nodePath}/${dayStr}`).once('value').then(snap => {
                return { dayStr, snap };
            }).catch(() => ({ dayStr, snap: null }))
        );
    }

    Promise.all(promises).then(results => {
        const playerStats = {};

        results.forEach(res => {
            if (!res.snap || !res.snap.exists()) return;
            const dayList = [];
            res.snap.forEach(child => {
                dayList.push({ id: child.key, ...child.val() });
            });

            if (dayList.length === 0) return;

            // Ordinamento giornaliero per determinare i piazzamenti
            if (isTri) {
                dayList.sort((a, b) => (Number(b.totalScore) - Number(a.totalScore)) || (Number(b.peakWpm) - Number(a.peakWpm)));
            } else {
                dayList.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));
            }

            // Punti piazzamento del giorno: 1°=10pt, 2°=8pt, 3°=6pt, 4°=5pt, 5°=4pt, 6°-10°=3..1pt
            const placementPointsTable = [10, 8, 6, 5, 4, 3, 2, 1, 1, 1];

            dayList.forEach((p, idx) => {
                const uid = p.id;
                if (!uid) return;

                if (!playerStats[uid]) {
                    playerStats[uid] = {
                        id: uid,
                        name: p.name || 'Telegrafista',
                        golds: 0,
                        silvers: 0,
                        bronzes: 0,
                        placementPts: 0,
                        daysPlayed: 0,
                        totalRealQsos: 0
                    };
                }

                playerStats[uid].daysPlayed++;
                playerStats[uid].totalRealQsos += (Number(p.realQsos) || 0);

                const rank = idx + 1;
                const pts = placementPointsTable[idx] || 1;
                playerStats[uid].placementPts += pts;

                if (rank === 1) playerStats[uid].golds++;
                else if (rank === 2) playerStats[uid].silvers++;
                else if (rank === 3) playerStats[uid].bronzes++;
            });
        });

        const players = Object.values(playerStats);

        if (players.length === 0) {
            container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">Nessun piazzamento registrato finora nel mese di ${currentMonthStr}.</p>`;
            return;
        }

        // Ordinamento Mensile: Più Ori 🥇 -> Più Argenti 🥈 -> Più Bronzi 🥉 -> Punti Piazzamento
        players.sort((a, b) =>
            (b.golds - a.golds) ||
            (b.silvers - a.silvers) ||
            (b.bronzes - a.bronzes) ||
            (b.placementPts - a.placementPts) ||
            (b.daysPlayed - a.daysPlayed)
        );

        let html = `
            <div style="background:rgba(255,215,0,0.1); padding:10px; border-radius:8px; border:1px solid var(--champ-color); margin-bottom:12px; text-align:center;">
                <b style="color:var(--champ-color);">${titleText} (${currentMonthStr})</b>
                <div style="font-size:0.8em; color:var(--hint-color); margin-top:4px;">Piazzamento mensile calcolato sui podi giornalieri (🥇 Ori, 🥈 Argenti, 🥉 Bronzi)</div>
            </div>
            <table class="leaderboard-table" style="width:100%; border-collapse:collapse; font-size:0.85em;">
                <thead>
                    <tr style="border-bottom:2px solid var(--link-color); text-align:left;">
                        <th style="padding:6px;">#</th>
                        <th style="padding:6px;">Telegrafista</th>
                        <th style="padding:6px; text-align:center;">🥇</th>
                        <th style="padding:6px; text-align:center;">🥈</th>
                        <th style="padding:6px; text-align:center;">🥉</th>
                        <th style="padding:6px; text-align:center;">Giorni</th>
                        <th style="padding:6px; text-align:right;">Punti Pos.</th>
                    </tr>
                </thead>
                <tbody>
        `;

        players.forEach((p, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            const isMe = (p.id === window.myId);
            const name = (typeof window.escapeHtml === 'function') ? window.escapeHtml(p.name || 'Telegrafista') : (p.name || 'Telegrafista');
            const qsoBadge = (p.totalRealQsos && Number(p.totalRealQsos) > 0) ? `<span style="font-size:0.75em; color:#00bcd4; font-weight:bold; margin-left:4px;" title="Totale QSO Reali effettuati nel mese">[📻 ${p.totalRealQsos} QSO]</span>` : "";

            html += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(255,215,0,0.18); font-weight:bold;' : ''}">
                    <td style="padding:8px 6px;">${medal}</td>
                    <td style="padding:8px 6px;">${name} ${qsoBadge}</td>
                    <td style="padding:8px 6px; text-align:center; color:#ffd700;"><b>${p.golds || 0}</b></td>
                    <td style="padding:8px 6px; text-align:center; color:#c0c0c0;"><b>${p.silvers || 0}</b></td>
                    <td style="padding:8px 6px; text-align:center; color:#cd7f32;"><b>${p.bronzes || 0}</b></td>
                    <td style="padding:8px 6px; text-align:center;">${p.daysPlayed}d</td>
                    <td style="padding:8px 6px; text-align:right; color:var(--champ-color);"><b>${p.placementPts} pt</b></td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        container.innerHTML = html;
    });
};

window.fetchAndRenderCwgActivityMonthlyLeaderboard = async function() {
    const container = els.leaderboardContainer;
    if (!container) return;

    const isBeta = (typeof window.isUserCwgBetaTester === 'function') ? await window.isUserCwgBetaTester() : false;
    if (!isBeta) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">⚠️ Questa classifica è attualmente riservata ai Beta Tester autorizzati.</p>`;
        return;
    }

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">Caricamento Classifica Activity - CWG...</p>`;

    if (!db) return;

    let displayTitle = `ACTIVITY CWG ${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getFullYear()).slice(-2)}`;
    try {
        const setSnap = await db.ref('appConfig/cwg_activity_settings/title').once('value');
        if (setSnap.exists() && setSnap.val()) {
            displayTitle = setSnap.val().trim();
        }
    } catch(e) {}

    db.ref(`leaderboard/cwg_activity_monthly/${currentMonthStr}`).once('value', snap => {
        if (!snap.exists()) {
            container.innerHTML = `<div style="background:rgba(0,188,212,0.1); padding:10px; border-radius:8px; border:1px solid #00bcd4; margin-bottom:12px; text-align:center;"><b style="color:#00bcd4;">📻 ${displayTitle} (${currentMonthStr})</b></div><p style="text-align:center; color:var(--hint-color); padding:20px;">Nessun QSO registrato finora per questa edizione.</p>`;
            return;
        }

        const playerMap = {};
        snap.forEach(c => {
            const val = c.val() || {};
            const call = (val.name || c.key || "").trim().toUpperCase();
            if (!call) return;

            if (!playerMap[call]) {
                playerMap[call] = {
                    id: call,
                    name: call,
                    totalPoints: Number(val.totalPoints || 0),
                    validQsos: Number(val.validQsos || 0),
                    mutualQsos: Number(val.mutualQsos || 0),
                    lastUpdate: Number(val.lastUpdate || 0)
                };
            } else {
                playerMap[call].totalPoints = Math.max(playerMap[call].totalPoints, Number(val.totalPoints || 0));
                playerMap[call].validQsos = Math.max(playerMap[call].validQsos, Number(val.validQsos || 0));
                playerMap[call].mutualQsos = Math.max(playerMap[call].mutualQsos, Number(val.mutualQsos || 0));
                if (val.lastUpdate > playerMap[call].lastUpdate) playerMap[call].lastUpdate = val.lastUpdate;
            }
        });

        const players = Object.values(playerMap);

        // Ordinamento per Punti Totali decrescenti, poi QSO Validi decrescenti
        players.sort((a, b) => (Number(b.totalPoints || 0) - Number(a.totalPoints || 0)) || (Number(b.validQsos || 0) - Number(a.validQsos || 0)));

        let html = `
            <div style="background:rgba(0,188,212,0.1); padding:10px; border-radius:8px; border:1px solid #00bcd4; margin-bottom:12px; text-align:center;">
                <b style="color:#00bcd4;">📻 ${displayTitle} (${currentMonthStr})</b>
                <div style="font-size:0.8em; color:var(--hint-color); margin-top:4px;">Punti accumulati nei QSO convalidati (1 pt singolo, 2 pt reciproco incrociato)</div>
            </div>
            <table class="leaderboard-table" style="width:100%; border-collapse:collapse; font-size:0.85em;">
                <thead>
                    <tr style="border-bottom:2px solid #00bcd4; text-align:left;">
                        <th style="padding:6px;">#</th>
                        <th style="padding:6px;">Telegrafista</th>
                        <th style="padding:6px; text-align:center;">QSO Tot.</th>
                        <th style="padding:6px; text-align:center;">Reciproci</th>
                        <th style="padding:6px; text-align:right;">Punti Log</th>
                    </tr>
                </thead>
                <tbody>
        `;

        players.forEach((p, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            const isMe = (p.id === window.myId);
            const name = (typeof window.escapeHtml === 'function') ? window.escapeHtml(p.name || 'Telegrafista') : (p.name || 'Telegrafista');

            html += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(0,188,212,0.18); font-weight:bold;' : ''}">
                    <td style="padding:8px 6px;">${medal}</td>
                    <td style="padding:8px 6px;">${name}</td>
                    <td style="padding:8px 6px; text-align:center;">${p.validQsos || 0}</td>
                    <td style="padding:8px 6px; text-align:center; color:#00ff66;"><b>${p.mutualQsos || 0}</b></td>
                    <td style="padding:8px 6px; text-align:right; color:#00bcd4;"><b>${p.totalPoints || 0} pt</b></td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        container.innerHTML = html;
    });
};

window.customContestsHistoryList = [];
window.customContestActiveIndex = 0;

window.navigateCustomContestLeaderboard = function(delta) {
    let nextIdx = (window.customContestActiveIndex || 0) + delta;
    if (nextIdx < 0) nextIdx = 0;
    if (window.customContestsHistoryList && nextIdx >= window.customContestsHistoryList.length) {
        nextIdx = window.customContestsHistoryList.length - 1;
    }
    window.customContestActiveIndex = nextIdx;
    window.fetchAndRenderCustomContestLeaderboard(nextIdx);
};

window.fetchAndRenderCustomContestLeaderboard = async function(requestedIdx = 0) {
    const container = els.leaderboardContainer;
    if (!container) return;

    container.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Caricamento Classifica Sfida Speciale...':'Loading Special Contest Standings...'}</p>`;

    if (!db) return;

    try {
        // Carichiamo lo storico di tutte le sfide speciali create per consentire la navigazione con frecce
        const [activeSnap, historySnap] = await Promise.all([
            db.ref('activity/custom_contest_settings').once('value').catch(() => null),
            db.ref('activity/custom_contests_history').once('value').catch(() => null)
        ]);

        const contestsMap = {};

        if (historySnap && historySnap.exists()) {
            historySnap.forEach(c => {
                const val = c.val();
                if (val && val.contestId) {
                    contestsMap[val.contestId] = val;
                }
            });
        }

        if (activeSnap && activeSnap.exists()) {
            const activeVal = activeSnap.val();
            if (activeVal && activeVal.contestId) {
                contestsMap[activeVal.contestId] = activeVal;
            }
        }

        const contestList = Object.values(contestsMap);
        // Ordiniamo dalla più recente alla più vecchia
        contestList.sort((a, b) => (Number(b.updatedAt || 0) - Number(a.updatedAt || 0)) || (String(b.date || '').localeCompare(String(a.date || ''))));

        window.customContestsHistoryList = contestList;

        if (contestList.length === 0) {
            container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">Nessuna Sfida Speciale creata finora.</p>`;
            return;
        }

        const validIdx = Math.max(0, Math.min(requestedIdx, contestList.length - 1));
        window.customContestActiveIndex = validIdx;

        const currentContest = contestList[validIdx];
        const contestTitle = (typeof window.escapeHtml === 'function') ? window.escapeHtml(currentContest.title || "🏆 Sfida Speciale") : (currentContest.title || "🏆 Sfida Speciale");
        const contestId = currentContest.contestId || 'default';
        const contestDate = currentContest.date || ((typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0]);

        const hasPrev = validIdx < contestList.length - 1;
        const hasNext = validIdx > 0;

        const prevBtn = hasPrev
            ? `<button onclick="window.navigateCustomContestLeaderboard(1)" title="Sfida Precedente" style="background:none; border:1px solid #00ffcc; color:#00ffcc; font-size:0.9em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">◀️ Passata</button>`
            : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.9em; padding:3px 8px; border-radius:6px; white-space:nowrap;">◀️ Passata</button>`;

        const nextBtn = hasNext
            ? `<button onclick="window.navigateCustomContestLeaderboard(-1)" title="Sfida Successiva" style="background:none; border:1px solid #00ffcc; color:#00ffcc; font-size:0.9em; cursor:pointer; padding:3px 8px; border-radius:6px; font-weight:bold; white-space:nowrap;">Recente ▶️</button>`
            : `<button disabled style="background:none; border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.2); font-size:0.9em; padding:3px 8px; border-radius:6px; white-space:nowrap;">Recente ▶️</button>`;

        db.ref(`leaderboard/custom_contests/${contestId}/${contestDate}`).orderByChild('score').limitToLast(100).once('value', async snapshot => {
            let htmlHeader = `
                <div style="background:rgba(0,255,204,0.12); padding:10px 12px; border-radius:10px; border:1px solid #00ffcc; margin-bottom:12px; text-align:center;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <div>${prevBtn}</div>
                        <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">
                            <b style="color:#00ffcc; font-size:1.02em;">${contestTitle}</b><br>
                            <small style="color:var(--hint-color); font-size:0.85em; font-weight:bold;">📅 Data: ${contestDate} (${currentContest.startTime || '15:00'}-${currentContest.endTime || '18:00'})</small>
                        </div>
                        <div>${nextBtn}</div>
                    </div>
                    <div style="font-size:0.75em; color:var(--hint-color); margin-top:4px;">
                        Sfida ${validIdx + 1} di ${contestList.length} | Prove uguali per tutti
                    </div>
                </div>
            `;

            if (!snapshot.exists()) {
                container.innerHTML = htmlHeader + `<p style="text-align:center; color:var(--hint-color); padding:20px;">Nessun partecipante ha registrato un punteggio in questa Sfida Speciale.</p>`;
                return;
            }

            const playerPromises = [];
            const isCharsMode = (currentContest.mode === 'chars');
            const baseWpm = Number(currentContest.wpm) || 20;

            snapshot.forEach(child => {
                let p = child.val();
                if (p && (Number(p.score) > 0 || p.name)) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/custom_contests/${contestId}/${contestDate}/${child.key}`;

                    // ESCLUSIONE RIGOROSA DATI VECCHI CON PARAMETRI PERSONALIZZATI
                    if (p.hasCustomParameters === true || p.customParameters === true || p.isFixedSpeed === true || p.isEasyMode === true || p.fixedSpeed === true || p.easyMode === true) {
                        return;
                    }

                    // RECUPERO DAL TENTATIVO ORIGINALE DELL'UTENTE PER RICALCOLARE PUNTEGGIO E WPM REALI
                    const prom = db.ref(`users/${p.id}/custom_contest_attempts/${contestDate}/${contestId}`).once('value').then(attSnap => {
                        let attWpm = 0;
                        let recalcScore = Number(p.score || 0);

                        if (attSnap.exists() && attSnap.val()) {
                            const att = attSnap.val();
                            const details = (att.matchDetailsArray && Array.isArray(att.matchDetailsArray)) ? att.matchDetailsArray : ((att.matchDetails && Array.isArray(att.matchDetails)) ? att.matchDetails : null);

                            if (details && details.length > 0) {
                                attWpm = Math.max(...details.map(m => Number(m.wpm || 0)));
                                if (isCharsMode) {
                                    let sumPoints = 0;
                                    details.forEach(item => {
                                        if (item && item.correct) {
                                            const itemWpm = Math.max(5, Number(item.wpm || attWpm || baseWpm));
                                            const reactionMs = Number(item.ms || item.reactionMs || 0);
                                            let mult = 1.0;
                                            if (reactionMs > 0 && reactionMs < 1000) mult = 1.15;
                                            else if (reactionMs > 2500) mult = 0.85;
                                            sumPoints += Math.max(50, Math.round(itemWpm * 10 * mult));
                                        }
                                    });
                                    if (sumPoints > 0) recalcScore = sumPoints;
                                }
                            }

                            if (!attWpm || attWpm <= 0) {
                                attWpm = Number(att.peakWpm || att.wpm || att.finalWpm || 0);
                            }
                        }

                        let realWpm = attWpm || Number(p.peakWpm || p.wpm || p.finalWpm || 0);
                        if (!realWpm || realWpm <= 0) realWpm = baseWpm;

                        // RICALCOLO AUTOMATICO PER I PUNTEGGI PASSATI IN CARATTERI SINGOLI (Se details mancanti o vecchio sistema)
                        if (isCharsMode && Number(p.score) > 0) {
                            if (recalcScore === Number(p.score)) {
                                const estimatedChars = Math.max(1, Math.round(Number(p.score) / 600));
                                const avgWpm = Math.max(baseWpm, Math.round((baseWpm + realWpm) / 2));
                                recalcScore = Math.round(estimatedChars * avgWpm * 10);
                            }
                        }

                        p.score = recalcScore;
                        p.wpm = realWpm;
                        p.peakWpm = realWpm;

                        // Aggiorniamo il nodo su Firebase con i punteggi ed i WPM ricalcolati
                        db.ref(`leaderboard/custom_contests/${contestId}/${contestDate}/${child.key}`).update({
                            score: recalcScore,
                            wpm: realWpm,
                            peakWpm: realWpm
                        }).catch(() => {});

                        return p;
                    }).catch(() => {
                        p.wpm = Number(p.peakWpm || p.wpm || baseWpm);
                        return p;
                    });

                    playerPromises.push(prom);
                }
            });

            const players = await Promise.all(playerPromises);

            if (isCharsMode) {
                // Nelle Sfide a Caratteri Singoli (Ad oltranza), vince prima chi raggiunge la velocita WPM di picco piu alta!
                players.sort((a, b) => (Number(b.wpm || b.peakWpm || 0) - Number(a.wpm || a.peakWpm || 0)) || (Number(b.score) - Number(a.score)));
            } else {
                players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));
            }

            let html = htmlHeader + `
                <table class="leaderboard-table" style="width:100%; border-collapse:collapse; font-size:0.85em;">
                    <thead>
                        <tr style="border-bottom:2px solid var(--link-color); text-align:left;">
                            <th style="padding:6px;">#</th>
                            <th style="padding:6px;">Telegrafista</th>
                            <th style="padding:6px; text-align:right;">Punteggio</th>
                            <th style="padding:6px; text-align:right;">Velocità</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            players.forEach((p, idx) => {
                const rank = idx + 1;
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                const isMe = (p.id === window.myId);
                const isMeOrAdmin = isMe || window.isAdmin;
                const name = (typeof window.escapeHtml === 'function') ? window.escapeHtml(p.name || 'Telegrafista') : (p.name || 'Telegrafista');
                const score = p.score || 0;
                const wpm = p.wpm || p.peakWpm || 20;

                const realQsosBadge = (p.realQsos && Number(p.realQsos) > 0) ? `<span style="font-size:0.75em; color:#00bcd4; font-weight:bold; margin-left:4px;" title="QSO Reali effettuati in radio oggi">[📻 ${p.realQsos} QSO]</span>` : "";
                const deleteBtn = (isMeOrAdmin && p.dbPath) ? `<button onclick="event.stopPropagation(); window.deleteLeaderboardEntry('${p.dbPath}')" title="Cancella voce" style="background:none; border:none; color:#f44336; cursor:pointer; font-size:1.0em; margin-left:6px; opacity:0.8;">🗑️</button>` : "";

                html += `
                    <tr style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(0,255,204,0.18); font-weight:bold;' : ''}">
                        <td style="padding:8px 6px;">${medal}</td>
                        <td style="padding:8px 6px;">${name} ${realQsosBadge} ${deleteBtn}</td>
                        <td style="padding:8px 6px; text-align:right; color:#00ffcc;"><b>${score} pt</b></td>
                        <td style="padding:8px 6px; text-align:right;">${wpm} WPM</td>
                    </tr>
                `;
            });

            html += `</tbody></table>`;
            container.innerHTML = html;
        });
    } catch(e) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">Errore caricamento classifica.</p>`;
    }
};

window.fetchAndRenderGlobalLeaderboard = async function(tabType, filterWordCount) {
    if (!els.leaderboardContainer) return;
    els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Caricamento classifica...':'Loading standings...'}</p>`;

    console.log("LB: Fetching -> Type:", tabType, "Filter:", filterWordCount);

    // 1. SFIDA GIORNALIERA
    if (tabType === 'daily_challenge') {
        let todayStr = window.getLocalDateString();
        db.ref(`leaderboard/daily_challenge/${todayStr}`).orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p && (Number(p.score) > 0 || p.name)) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/daily_challenge/${todayStr}/${child.key}`;
                    players.push(p);
                }
            });
            // Ordinamento: Punteggio decrescente, poi WPM decrescente
            players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false);
        });
        return;
    }

    // 2. SFIDE MULTIPLAYER (Cronologia Match)
    if (tabType.endsWith('_multi') || tabType === 'pingpong') {
        let baseMode = 'standard';
        if (tabType === 'std_plus_multi' || tabType.includes('standard_plus')) baseMode = 'standard_plus';
        else if (tabType.includes('target')) baseMode = 'target_training';
        else if (tabType.includes('code_groups')) baseMode = 'code_groups';
        else if (tabType.includes('chars')) baseMode = 'chars';
        else if (tabType.includes('quiz')) baseMode = 'quiz';
        else if (tabType.includes('pingpong')) baseMode = 'pingpong';
        else if (tabType.includes('callsign')) baseMode = 'callsign';

        const dbPath = `leaderboard/recent_matches/${baseMode}${tabType !== 'pingpong' ? '_multi' : ''}`;

        const fetchWC = (wcKey) => db.ref(`${dbPath}/${wcKey}`).limitToLast(10).once('value').catch(() => null);

        let promises = [];
        const validWordCount = (filterWordCount && filterWordCount !== 'all') ? String(filterWordCount) : null;

        if (validWordCount) {
            promises.push(fetchWC(validWordCount));
        } else {
            // Se filterWordCount e nullo o 'all', interroghiamo tutti i possibili tagli di parole e la radice del nodo
            ['10', '20', '30', '50', 'all'].forEach(wcKey => promises.push(fetchWC(wcKey)));
            promises.push(db.ref(dbPath).limitToLast(15).once('value').catch(() => null));
        }

        Promise.all(promises).then(snaps => {
            let matches = [];
            let seenIds = new Set();

            snaps.forEach(snapshot => {
                if (snapshot && snapshot.exists()) {
                    snapshot.forEach(childNode => {
                        const val = childNode.val();
                        if (!val || typeof val !== 'object') return;

                        if (val.players) {
                            const matchId = childNode.key;
                            if (!seenIds.has(matchId)) {
                                seenIds.add(matchId);
                                val.id = matchId;
                                val.wordCount = val.wordCount || snapshot.key || 10;
                                matches.push(val);
                            }
                        } else {
                            childNode.forEach(mNode => {
                                const mVal = mNode.val();
                                if (mVal && typeof mVal === 'object' && mVal.players) {
                                    const matchId = mNode.key;
                                    if (!seenIds.has(matchId)) {
                                        seenIds.add(matchId);
                                        mVal.id = matchId;
                                        mVal.wordCount = mVal.wordCount || childNode.key || 10;
                                        matches.push(mVal);
                                    }
                                }
                            });
                        }
                    });
                }
            });
            matches.sort((a,b) => (b.ts || 0) - (a.ts || 0));
            window.renderMatchesHistoryHTML(matches.slice(0, 20), els.leaderboardContainer);
        });
        return;
    }

    // 3. NOMINATIVI (CW FREAK)
    if (tabType === 'callsign') {
        db.ref('leaderboard/callsign/global').orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/callsign/global/${child.key}`;
                    players.push(p);
                }
            });
            players.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false);
        });
        return;
    }

    // 4. TORNEI
    if (tabType === 'tournaments') {
        db.ref('leaderboard/tournaments').orderByChild('score').limitToLast(100).once('value', snapshot => {
            let teams = [];
            snapshot.forEach(child => {
                let t = child.val();
                if (t) {
                    t.id = child.key; // ID del Team
                    t.dbPath = `leaderboard/tournaments/${child.key}`;
                    teams.push(t);
                }
            });
            teams.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
            window.renderPlayersListHTML(teams, els.leaderboardContainer, false, true);
        });
        return;
    }

    // 4b. ARCADE
    if (tabType === 'arcade') {
        db.ref('leaderboard/arcade/all').orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/arcade/all/${child.key}`;
                    players.push(p);
                }
            });
            // Ordinamento: Punteggio decrescente
            players.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false, false, true);
        });
        return;
    }

    // 4c. LA TORRE
    if (tabType === 'la_torre') {
        db.ref('leaderboard/la_torre/all').orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/la_torre/all/${child.key}`;
                    players.push(p);
                }
            });
            // Ordinamento: Piano (score) decrescente
            players.sort((a, b) => (Number(b.score) - Number(a.score)));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false, false, false, true);
        });
        return;
    }

    // 4e. SFIDA NOMINATIVI SETTIMANALE (es. SFIDA DEL LUNEDÌ)
    if (tabType === 'weekly_callsign') {
        const isBeta = (typeof window.isWeeklyCallsignBetaTester === 'function') ? await window.isWeeklyCallsignBetaTester() : false;
        if (!isBeta) {
            els.leaderboardContainer.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">⚠️ Questa classifica è attualmente riservata ai tester autorizzati.</p>`;
            return;
        }

        const curEventKey = (typeof window.getWeeklyCallsignEventKey === 'function') ? window.getWeeklyCallsignEventKey() : 'current';
        db.ref(`leaderboard/weekly_callsign_challenge/${curEventKey}`).orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/weekly_callsign_challenge/${curEventKey}/${child.key}`;
                    players.push(p);
                }
            });
            players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.peakWpm) - Number(a.peakWpm)));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false);
        });
        return;
    }
    if (tabType === 'memory_cw') {
        db.ref('leaderboard/arcade/memory_cw').orderByChild('score').limitToLast(100).once('value', snapshot => {
            let players = [];
            snapshot.forEach(child => {
                let p = child.val();
                if (p) {
                    p.id = child.key;
                    p.dbPath = `leaderboard/arcade/memory_cw/${child.key}`;
                    players.push(p);
                }
            });
            players.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
            window.renderPlayersListHTML(players, els.leaderboardContainer, false);
        });
        return;
    }

    // 5. SOLO PRACTICE (Record Individuali)
    let baseMode = tabType.replace('_single', '').replace('_multi', '');
    if (baseMode === 'std') baseMode = 'standard';
    if (baseMode === 'std_plus') baseMode = 'standard_plus';

    const dbPath = `leaderboard/${baseMode}`;
    console.log("LB: Fetching Solo from:", dbPath);

    const fetchSoloNode = (nodeKey) => {
        return db.ref(`${dbPath}/${nodeKey}`).orderByChild('score').limitToLast(100).once('value');
    };

    const processSnap = (snapshot, wcKey) => {
        let players = [];
        snapshot.forEach(userNode => {
            let p = userNode.val();
            if (p) {
                p.id = userNode.key;
                p.dbPath = `${dbPath}/${wcKey}/${userNode.key}`;
                players.push(p);
            }
        });
        return players;
    };

    if (filterWordCount !== 'all') {
        fetchSoloNode('single_' + filterWordCount).then(snap => {
            let players = processSnap(snap, 'single_' + filterWordCount);
            players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));
            window.renderPlayersListHTML(players, els.leaderboardContainer, true);
        });
    } else {
        // OTTIMIZZAZIONE BANDWIDTH: Se 'all', interroghiamo solo i top 30 per categoria invece dell'intero albero storico!
        Promise.all([
            db.ref(`${dbPath}/single_10`).orderByChild('score').limitToLast(30).once('value').catch(() => null),
            db.ref(`${dbPath}/single_20`).orderByChild('score').limitToLast(30).once('value').catch(() => null),
            db.ref(`${dbPath}/single_30`).orderByChild('score').limitToLast(30).once('value').catch(() => null),
            db.ref(`${dbPath}/single_50`).orderByChild('score').limitToLast(30).once('value').catch(() => null)
        ]).then(snaps => {
            let players = [];
            const wcKeys = ['single_10', 'single_20', 'single_30', 'single_50'];
            snaps.forEach((snap, idx) => {
                if (snap && snap.exists()) {
                    const wcKey = wcKeys[idx];
                    snap.forEach(userNode => {
                        let p = userNode.val();
                        if (p) {
                            p.id = userNode.key;
                            p.dbPath = `${dbPath}/${wcKey}/${userNode.key}`;
                            players.push(p);
                        }
                    });
                }
            });
            players.sort((a, b) => (Number(b.score) - Number(a.score)) || (Number(b.wpm) - Number(a.wpm)));
            window.renderPlayersListHTML(players.slice(0, 50), els.leaderboardContainer, true);
        });
    }
};

window.renderMatchesHistoryHTML = function(matches, container) {
    container.innerHTML = '';
    if (matches.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">${currentLang === 'it' ? 'Nessuna sfida recente trovata.' : 'No recent challenges found.'}</p>`;
        return;
    }
    matches.forEach(match => {
        const mw = document.createElement('div'); mw.style.marginBottom = "25px"; mw.style.borderBottom = "1px dashed var(--hint-color)"; mw.style.paddingBottom = "15px"; mw.style.position = "relative";
        const infoDiv = document.createElement('div'); infoDiv.style.textAlign = 'center'; infoDiv.style.fontSize = '0.8em'; infoDiv.style.color = 'var(--hint-color)'; infoDiv.style.marginBottom = '8px';
        infoDiv.textContent = `📅 ${match.date} - ${match.wordCount} Stringhe`; mw.appendChild(infoDiv);

        // BOTTONE CANCELLA MATCH (Se l'utente ha partecipato)
        const hasMe = match.players && (Array.isArray(match.players) ? match.players.some(p => p.id === window.myId) : match.players[window.myId]);
        if (hasMe && match.dbPath) {
            const delBtn = document.createElement('button');
            delBtn.style.cssText = "position:absolute; top:0; right:0; background:none; border:none; color:#f44336; cursor:pointer; font-size:1.1em; padding:5px;";
            delBtn.innerHTML = "🗑️";
            delBtn.title = currentLang === 'it' ? "Elimina dalla cronologia" : "Delete from history";
            delBtn.onclick = (e) => {
                e.stopPropagation();
                window.deleteLeaderboardEntry(match.dbPath);
            };
            mw.appendChild(delBtn);
        }

        window.renderHeadToHeadView(match.players, mw, match.ts); container.appendChild(mw);
    });
};

window.renderPlayersListHTML = function(players, container, showWordCount, isTeam = false, isArcade = false, isTower = false) {
    container.innerHTML = '';
    if (players.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:20px;">${currentLang === 'it' ? 'Nessun record trovato.' : 'No records found.'}</p>`;
        return;
    }

    players.forEach((player, index) => {
        // ESCLUSIONE RIGOROSA DATI VECCHI CREATI CON PARAMETRI PERSONALIZZATI
        if (player.hasCustomParameters === true || player.customParameters === true || player.isFixedSpeed === true || player.isEasyMode === true || player.fixedSpeed === true || player.easyMode === true) {
            return;
        }

        // --- FILTRO PRIVACY LEADERBOARD ---
        // Se l'utente ha attivato la privacy, non compare nella classifica globale per gli altri.
        // Permettiamo all'utente stesso di vedersi (con etichetta) per permettergli di gestire il record.
        const isMe = (player.id === window.myId);
        if (player.privacyLeaderboard === true && !isMe) return;

        const row = document.createElement('div'); row.className = 'leaderboard-row';
        if (player.privacyLeaderboard === true && isMe) {
            row.style.background = "rgba(255,152,0,0.05)";
            row.style.borderLeft = "4px solid #ff9800";
        }
        const mainDiv = document.createElement('div'); mainDiv.style.display = 'flex'; mainDiv.style.alignItems = 'center'; mainDiv.style.gap = '8px'; mainDiv.style.flexGrow = '1';

        const medalDiv = document.createElement('div'); medalDiv.style.fontSize = '1.2em'; medalDiv.style.minWidth = '1.5em'; medalDiv.style.textAlign = 'center';
        if (index === 0) medalDiv.textContent = "🥇"; else if (index === 1) medalDiv.textContent = "🥈"; else if (index === 2) medalDiv.textContent = "🥉";
        else { const span = document.createElement('span'); span.style.color = 'var(--hint-color)'; span.style.fontSize = '0.8em'; span.textContent = (index + 1) + "."; medalDiv.appendChild(span); }

        const infoDiv = document.createElement('div'); infoDiv.style.display = 'flex'; infoDiv.style.flexDirection = 'column';
        const nameDiv = document.createElement('div'); nameDiv.style.display = 'flex'; nameDiv.style.alignItems = 'center';

        // PRIVACY: Nome cliccabile solo se privacy disattivata
        const nameSpan = document.createElement('span');
        nameSpan.style.fontWeight = 'bold';
        nameSpan.textContent = (player.name || "Anonimo") + (player.privacyLeaderboard && isMe ? " (🔒 NASCOSTO)" : "");

        if (player.username && String(player.username).trim() !== "") {
            nameSpan.style.color = 'var(--link-color)';
            nameSpan.style.textDecoration = 'underline';
            nameSpan.style.cursor = 'pointer';
            nameSpan.onclick = () => window.openTelegramProfile(player.username);
        }

        nameDiv.appendChild(nameSpan);

        // AGGIUNTA LIVELLO ACCANTO AL NOME
        if (player.level) {
            const lvSpan = document.createElement('span');
            lvSpan.style.fontSize = '0.7em';
            lvSpan.style.color = 'var(--champ-color)';
            lvSpan.style.marginLeft = '5px';
            lvSpan.style.fontWeight = 'bold';
            lvSpan.textContent = `(${player.level})`;
            nameDiv.appendChild(lvSpan);
        }

        if (player.realQsos && Number(player.realQsos) > 0) {
            const qsoSpan = document.createElement('span');
            qsoSpan.style.fontSize = '0.72em';
            qsoSpan.style.color = '#00bcd4';
            qsoSpan.style.marginLeft = '5px';
            qsoSpan.style.fontWeight = 'bold';
            qsoSpan.title = 'QSO Reali effettuati in radio oggi';
            qsoSpan.textContent = `[📻 ${player.realQsos} QSO]`;
            nameDiv.appendChild(qsoSpan);
        }

        if (showWordCount && player.wordCount) {
            const wcSpan = document.createElement('span');
            wcSpan.style.background = 'var(--hint-color)';
            wcSpan.style.color = 'var(--bg-color)';
            wcSpan.style.padding = '1px 4px';
            wcSpan.style.borderRadius = '3px';
            wcSpan.style.fontSize = '0.8em';
            wcSpan.style.marginLeft = '4px';
            wcSpan.textContent = player.wordCount + " str.";
            nameDiv.appendChild(wcSpan);
        }

        const dateDiv = document.createElement('div');
        dateDiv.style.fontSize = '0.75em';
        dateDiv.style.color = 'var(--hint-color)';
        dateDiv.textContent = (player.date || "") + " ";

        const activeWpm = Number(player.peakWpm || player.wpm || 0);
        if (!isTeam && activeWpm > 0) {
            const wpmLabel = (isArcade || isTower) ? "Peak " : "";
            const wpmSpan = document.createElement('span');
            wpmSpan.style.color = 'var(--champ-color)';
            wpmSpan.style.fontWeight = 'bold';
            wpmSpan.textContent = wpmLabel + activeWpm + " WPM";
            dateDiv.appendChild(wpmSpan);
        }

        infoDiv.appendChild(nameDiv); infoDiv.appendChild(dateDiv);
        mainDiv.appendChild(medalDiv); mainDiv.appendChild(infoDiv);

        row.appendChild(mainDiv);

        // LIVELLO ARCADE / PIANO TORRE
        if (isArcade || isTower) {
            const midDiv = document.createElement('div');
            midDiv.style.cssText = "flex: 0 0 70px; text-align: center; font-weight: bold; color: var(--link-color); border-left: 1px solid rgba(255,255,255,0.05); border-right: 1px solid rgba(255,255,255,0.05); margin: 0 5px;";

            const levelLabel = document.createElement('div');
            levelLabel.style.cssText = "font-size:0.65em; color:var(--hint-color); font-weight:normal; text-transform:uppercase;";
            levelLabel.textContent = isTower ? "Piano" : "Livello";

            midDiv.appendChild(levelLabel);
            midDiv.appendChild(document.createTextNode(isTower ? player.score : (player.wave || 1)));
            row.appendChild(midDiv);
        }

        // CONTENITORE AZIONI E PUNTEGGIO (Per allineamento perfetto)
        const actionsScoreDiv = document.createElement('div');
        actionsScoreDiv.style.cssText = "display:flex; align-items:center; gap:8px; justify-content:flex-end;";

        // BOTTONE CANCELLA RECORD (Consentito per Admin su qualsiasi record; consentito per utente sui propri record personali non contest)
        const isMyRecord = player.id === window.myId || (isTeam && player.id === window.myTeamId);
        const isScheduledContest = player.dbPath && (player.dbPath.includes('/daily_challenge/') || player.dbPath.includes('/tri_daily/') || player.dbPath.includes('/weekly_callsign_challenge/'));
        const allowDelete = player.dbPath && (window.isAdmin || (isMyRecord && !isScheduledContest));

        if (allowDelete) {
            const delBtn = document.createElement('button');
            delBtn.style.cssText = "background:none; border:none; color:#f44336; cursor:pointer; font-size:1.1em; padding:4px 8px; margin-right:8px; display:flex; align-items:center; opacity:0.6; transition: opacity 0.2s;";
            delBtn.innerHTML = "🗑️";
            delBtn.title = currentLang === 'it' ? "Cancella record" : "Delete record";
            delBtn.onmouseover = () => delBtn.style.opacity = "1";
            delBtn.onmouseout = () => delBtn.style.opacity = "0.6";
            delBtn.onclick = (e) => {
                if (e) { e.stopPropagation(); e.preventDefault(); }
                window.deleteLeaderboardEntry(player.dbPath);
            };
            actionsScoreDiv.appendChild(delBtn);
        }

        const scoreDiv = document.createElement('div');
        scoreDiv.style.cssText = "text-align:right; min-width:65px;"; // Min-width garantisce l'allineamento dei numeri
        const scoreB = document.createElement('b'); scoreB.style.fontSize = '1.1em'; scoreB.style.color = 'var(--link-color)'; scoreB.textContent = player.score;
        const ptSpan = document.createElement('span'); ptSpan.style.fontSize = '0.7em'; ptSpan.style.color = 'var(--hint-color)'; ptSpan.style.marginLeft = '2px'; ptSpan.textContent = 'pt';
        scoreDiv.appendChild(scoreB); scoreDiv.appendChild(ptSpan);

        actionsScoreDiv.appendChild(scoreDiv);
        row.appendChild(actionsScoreDiv);

        if (player.comment) {
            const boxId = `player_comment_box_${index}_${player.id}`;
            const commentText = (typeof window.escapeHtml === 'function') ? window.escapeHtml(player.comment) : player.comment;

            const commentBtn = document.createElement('button');
            commentBtn.className = 'action-btn-small btn-secondary';
            commentBtn.style.cssText = 'width:auto; padding:2px 8px; margin-left:10px; font-size:0.8em; cursor:pointer; border-radius:6px; display:inline-flex; align-items:center; gap:3px; vertical-align:middle; border:1px solid rgba(255,255,255,0.2);';
            commentBtn.innerHTML = '💬 <span style="font-size:0.8em;">Commento</span>';
            commentBtn.title = 'Leggi commento a caldo';
            commentBtn.onclick = (e) => {
                if (e) { e.stopPropagation(); e.preventDefault(); }
                window.togglePlayerCommentBox(boxId);
            };
            nameDiv.appendChild(commentBtn);

            const isMeOrAdmin = isMe || window.isAdmin;
            const trashHtml = isMeOrAdmin ? `<button onclick="event.stopPropagation(); window.deletePlayerComment('${player.dbPath}/comment', '${boxId}')" title="Elimina commento" style="background:none; border:none; color:#f44336; cursor:pointer; font-size:1.05em; margin-left:12px; padding:4px 8px;">🗑️</button>` : "";

            const commentBox = document.createElement('div');
            commentBox.id = boxId;
            commentBox.style.cssText = 'display:none; width:100%; margin:-2px 0 8px 0; padding:10px 14px; font-size:0.88em; color:var(--text-color); background:rgba(0,188,212,0.12); border-radius:0 0 8px 8px; border-left:4px solid #00bcd4; border-bottom:2px solid #00bcd4; box-sizing:border-box; clear:both;';

            commentBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; width:100%; max-width:100%; box-sizing:border-box; gap:10px;">
                    <div style="font-style:italic; font-weight:normal; font-size:0.88em; line-height:1.45; color:var(--text-color); flex:1; word-break:break-word; white-space:normal;">💭 <b>Commento:</b> "${commentText}"</div>
                    <div style="flex-shrink:0;">${trashHtml}</div>
                </div>
            `;
            player._commentBoxElement = commentBox;
        }

        container.appendChild(row);

        if (player._commentBoxElement) {
            container.appendChild(player._commentBoxElement);
        }
    });
};

window.deleteLeaderboardEntry = function(path) {
    if (!confirm(currentLang === 'it' ? "Vuoi davvero cancellare questo record dalla classifica?" : "Do you really want to delete this record from the leaderboard?")) return;

    db.ref(path).remove().then(() => {
        showToast(currentLang === 'it' ? "Record rimosso." : "Record removed.");
        // Ricarica la classifica corrente
        const select = document.getElementById('lbModeSelect');
        if (select) window.showLeaderboardTab(select.value);
    }).catch(err => {
        console.error("LB: Error deleting record:", err);
        showToast("Errore durante la rimozione.");
    });
};

window.renderRoomLeaderboard = function(players) {
    if (!els.leaderboardContainer) return;
    els.leaderboardContainer.innerHTML = '';
    let allFinished = true;

    // Filtriamo solo chi ha accettato la sfida
    const playersArray = Object.entries(players)
        .filter(([id, data]) => data.accepted)
        .map(([id, data]) => ({
            id,
            name: data.name || "Sconosciuto",
            username: data.username,
            score: data.score || 0,
            wpm: data.wpm || 0,
            finished: !!data.finished,
            abandoned: !!data.abandoned,
            matchDetails: data.matchDetails || []
        }));

    if (playersArray.length === 0) return;
    playersArray.forEach(p => { if (!p.finished) allFinished = false; });
    if (els.waitingOthersText) els.waitingOthersText.style.display = allFinished ? 'none' : 'block';

    // --- FIX: Mostriamo la vista affiancata (H2H) se ci sono più giocatori, anche se non tutti hanno finito ---
    const isMultiOrSpecial = (roomCode && (roomCode.startsWith("TRN_") || currentMode === 'pingpong' || playersArray.length > 1));

    if (isMultiOrSpecial) {
        window.renderHeadToHeadView(playersArray, els.leaderboardContainer);
    } else {
        playersArray.sort((a, b) => (b.score - a.score) || (b.wpm - a.wpm)).forEach((player, index) => {
            const row = document.createElement('div'); row.className = 'leaderboard-row';
            let medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;
            // ... (rest of individual rendering) ...

            const leftSpan = document.createElement('span');
            leftSpan.appendChild(document.createTextNode(medal + " "));

            if (player.username && String(player.username).trim() !== "") {
                const nameLink = document.createElement('span');
                nameLink.style.color = 'var(--link-color)';
                nameLink.style.cursor = 'pointer';
                nameLink.style.textDecoration = 'underline';
                nameLink.textContent = player.name || "Sconosciuto";
                nameLink.onclick = () => openTelegramProfile(player.username);
                leftSpan.appendChild(nameLink);
            } else {
                leftSpan.appendChild(document.createTextNode(player.name || "Sconosciuto"));
            }

            leftSpan.appendChild(document.createElement('br'));

            const wpmSmall = document.createElement('small');
            wpmSmall.style.color = 'var(--hint-color)';
            wpmSmall.textContent = `(${player.wpm || 0} WPM)`;
            leftSpan.appendChild(wpmSmall);

            const rightSpan = document.createElement('span');
            const scoreB = document.createElement('b');
            scoreB.textContent = `${player.score} pt`;
            rightSpan.appendChild(scoreB);

            row.appendChild(leftSpan);
            row.appendChild(rightSpan);
            els.leaderboardContainer.appendChild(row);
        });
    }
    if (allFinished && playersArray.length > 0 && els.roomWinnerBanner) {
        els.roomWinnerBanner.textContent = roomCode.startsWith("TRN_") ? `🏆 Vince il match: ${playersArray[0].name}` : `🏆 Vincitore: ${playersArray[0].name}`;
    }
};

window.renderHeadToHeadView = function(players, container, matchTimestamp = null) {
    if (!players) return;

    // Convertiamo in array se i dati sono arrivati come oggetto (comune in Firebase)
    let playersArray = Array.isArray(players) ? [...players] : Object.values(players);
    if (playersArray.length === 0) return;

    const h2h = document.createElement('div'); h2h.className = 'h2h-container';
    playersArray.sort((a, b) => (b.score - a.score) || (b.wpm - a.wpm));
    const maxScore = playersArray[0].score;

    // Un match è considerato "concluso" se è vecchio di più di 5 minuti,
    // anche se qualcuno non ha terminato formalmente (timeout tecnico).
    const isOldMatch = matchTimestamp && (Date.now() - matchTimestamp > 5 * 60 * 1000);

    playersArray.forEach((p) => {
        const card = document.createElement('div');
        card.className = 'h2h-card' + (p.score === maxScore && maxScore > 0 ? ' winner' : '');

        const nameDiv = document.createElement('div');
        nameDiv.className = 'h2h-name';

        let pName = p.name || "Sconosciuto";
        // Fallback se il nome manca per l'utente corrente
        if ((pName === "Sconosciuto" || !pName) && p.id === window.myId) pName = window.myName;
        nameDiv.textContent = pName;

        if (p.id === myId) {
            const meSmall = document.createElement('small');
            meSmall.textContent = ` (${currentLang === 'it' ? 'Tu' : 'You'})`;
            nameDiv.appendChild(meSmall);
        }
        card.appendChild(nameDiv);

        const statsDiv = document.createElement('div'); statsDiv.className = 'h2h-stats';

        const rowPt = document.createElement('div'); rowPt.className = 'h2h-stat-row';
        const sPtLbl = document.createElement('span'); sPtLbl.textContent = currentLang === 'it' ? 'Punti:' : 'Points:';
        const sPtVal = document.createElement('span'); sPtVal.className = 'h2h-val'; sPtVal.style.color = '#4caf50'; sPtVal.textContent = p.score;
        rowPt.appendChild(sPtLbl); rowPt.appendChild(sPtVal); statsDiv.appendChild(rowPt);

        const rowSp = document.createElement('div'); rowSp.className = 'h2h-stat-row';
        const sSpLbl = document.createElement('span'); sSpLbl.textContent = currentLang === 'it' ? 'Velocità:' : 'Speed:';
        const sSpVal = document.createElement('span'); sSpVal.className = 'h2h-val'; sSpVal.style.color = 'var(--link-color)'; sSpVal.textContent = `${p.wpm} WPM`;
        rowSp.appendChild(sSpLbl); rowSp.appendChild(sSpVal); statsDiv.appendChild(rowSp);

        if (p.abandoned) {
            const rowAb = document.createElement('div'); rowAb.className = 'h2h-stat-row';
            rowAb.innerHTML = `<span style="color:#d32f2f; font-weight:bold; font-size:0.7em; width:100%; text-align:center; margin-top:5px;">${currentLang==='it'?'ABBANDONATO':'WITHDRAWN'}</span>`;
            statsDiv.appendChild(rowAb);
        } else if (!p.finished) {
            // --- FIX: LOGICA STATO INTELLIGENTE ---
            // Se stiamo guardando lo STORICO (matchTimestamp presente), non mostriamo mai "IN CORSO"
            // Se siamo in una stanza LIVE, mostriamo "IN CORSO" solo se non è passato troppo tempo
            const isHistoryView = (matchTimestamp !== null);

            if (!isHistoryView && !isOldMatch) {
                const rowProg = document.createElement('div'); rowProg.className = 'h2h-stat-row';
                rowProg.innerHTML = `<span style="color:#ff9800; font-weight:bold; font-size:0.7em; width:100%; text-align:center; margin-top:5px; animation: pulse 1s infinite;">${currentLang==='it'?'IN CORSO...':'PLAYING...'}</span>`;
                statsDiv.appendChild(rowProg);
            } else {
                // Se è storico o match scaduto/fantasma, mostriamo che non ha finito
                const rowMissing = document.createElement('div'); rowMissing.className = 'h2h-stat-row';
                rowMissing.innerHTML = `<span style="color:var(--hint-color); font-weight:bold; font-size:0.7em; width:100%; text-align:center; margin-top:5px;">${currentLang==='it'?'NON TERMINATO':'INCOMPLETE'}</span>`;
                statsDiv.appendChild(rowMissing);
            }
        }

        card.appendChild(statsDiv);

        const hintDiv = document.createElement('div'); hintDiv.className = 'h2h-hint';
        hintDiv.textContent = p.id === myId ? (currentLang === 'it' ? 'Clicca per dettagli' : 'Click for details') : (currentLang === 'it' ? 'Dettagli privati' : 'Details are private');
        card.appendChild(hintDiv);

        if (p.id !== myId) hintDiv.style.opacity = "0.5";
        card.onclick = () => {
            if (p.id !== myId) return showToast(currentLang === 'it' ? "Puoi vedere solo i tuoi dettagli personali." : "You can only view your own personal details.");
            if (p.matchDetails && p.matchDetails.length > 0) {
                window.showPlayerDetailsModal(p.name, p.matchDetails);
            } else if (p.id === myId && window.matchDetailsArray && window.matchDetailsArray.length > 0) {
                window.showPlayerDetailsModal(p.name, window.matchDetailsArray);
            } else if (p.id === myId) {
                db.ref(`users/${window.myId}/history_details`).limitToLast(1).once('value').then(s => {
                    if (s.exists()) {
                        let lastVal = null;
                        s.forEach(c => { lastVal = c.val(); });
                        if (lastVal && Array.isArray(lastVal)) {
                            window.showPlayerDetailsModal(p.name, lastVal);
                            return;
                        }
                    }
                    showToast(currentLang === 'it' ? "Dettagli non disponibili per questo match." : "Details not available for this match.");
                }).catch(() => {
                    showToast(currentLang === 'it' ? "Dettagli non disponibili" : "Details not available");
                });
            } else {
                showToast(currentLang === 'it' ? "Dettagli non disponibili" : "Details not available");
            }
        };
        h2h.appendChild(card);
    });
    container.appendChild(h2h);
};

window.showPlayerDetailsModal = function(name, details) {
    if (!els.matchDetailsBody || !els.matchDetailsModal) return;
    els.matchDetailsBody.innerHTML = '';
    const h3 = els.matchDetailsModal.querySelector('h3');
    if (h3) h3.textContent = `${currentLang === 'it' ? 'Dettagli Partita di' : 'Match Details for'} ${name}`;

    let btnAnalysis = els.matchDetailsModal.querySelector('#btnHistoryModalAnalysis');
    if (btnAnalysis) btnAnalysis.remove();

    const detailsList = Array.isArray(details) ? details : (details ? Object.values(details) : []);

    detailsList.forEach(row => {
        if (!row) return;
        const tr = document.createElement('tr');
        let color = row.points > 0 ? "#4caf50" : (row.points === 0 && row.typed !== row.real ? "#d32f2f" : "#999999");
        const tdTyped = document.createElement('td'); tdTyped.textContent = row.typed || '-';
        const tdReal = document.createElement('td'); const bReal = document.createElement('b'); if (typeof renderDiffSecure === 'function') renderDiffSecure(bReal, row.real, row.typed || ''); else bReal.textContent = row.real; tdReal.appendChild(bReal);
        const tdPoints = document.createElement('td'); tdPoints.style.color = color; tdPoints.style.fontWeight = 'bold'; tdPoints.textContent = row.points;
        tr.appendChild(tdTyped); tr.appendChild(tdReal); tr.appendChild(tdPoints); els.matchDetailsBody.appendChild(tr);
    });

    if (detailsList && detailsList.length > 0 && typeof window.openPostMatchAnalysisModal === 'function') {
        window.lastMatchDetailsForAnalysis = [...detailsList];

        btnAnalysis = document.createElement('button');
        btnAnalysis.id = 'btnHistoryModalAnalysis';
        btnAnalysis.className = 'btn-success';
        btnAnalysis.style.cssText = 'width:100%; margin-top:12px; padding:12px; font-weight:bold; background:#9575cd; color:#fff; border:none; border-radius:8px; cursor:pointer; font-size:0.95em; box-shadow:0 4px 10px rgba(0,0,0,0.3); display:block;';
        btnAnalysis.textContent = '📊 Analisi Dettagliata Match';
        btnAnalysis.onclick = () => {
            window.openPostMatchAnalysisModal();
        };

        const modalContent = els.matchDetailsModal.querySelector('.modal-content') || els.matchDetailsModal.firstElementChild || els.matchDetailsModal;
        if (modalContent) modalContent.appendChild(btnAnalysis);
    }

    els.matchDetailsModal.style.display = 'flex';
};

window.listenToRoomLeaderboard = function() {
    if (!roomCode) return;
    const ref = db.ref(`rooms/${roomCode}`);
    ref.on('value', snap => {
        if (!snap.exists()) return;
        const data = snap.val();
        if (document.getElementById('lbModeSelect')?.value === "room") window.renderRoomLeaderboard(data.players || {});
    });
};

// Listeners
if (document.getElementById('lbModeSelect')) {
    document.getElementById('lbModeSelect').addEventListener('change', e => window.showLeaderboardTab(e.target.value));
}
if (els.lbWordFilter) {
    els.lbWordFilter.addEventListener('change', () => {
        const mode = document.getElementById('lbModeSelect')?.value;
        if (mode) window.showLeaderboardTab(mode);
    });
}

// LISTENER SOTTO-TAB TORNEI
if (els.btnTrnGlobalLB) {
    els.btnTrnGlobalLB.onclick = () => {
        els.btnTrnGlobalLB.classList.add('active-tab');
        els.btnTrnActiveLB.classList.remove('active-tab');
        window.fetchAndRenderGlobalLeaderboard('tournaments', null);
    };
}
if (els.btnTrnActiveLB) {
    els.btnTrnActiveLB.onclick = () => {
        els.btnTrnActiveLB.classList.add('active-tab');
        els.btnTrnGlobalLB.classList.remove('active-tab');
        window.fetchAndRenderActiveTournamentLeaderboard();
    };
}

window.fetchAndRenderActiveTournamentLeaderboard = function() {
    if (!els.leaderboardContainer) return;
    els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">Ricerca torneo in corso...</p>`;

    db.ref('public_lobby_rooms').orderByChild('type').equalTo('tournament').limitToLast(5).once('value', snap => {
        let activeTrn = null;
        snap.forEach(child => {
            const data = child.val();
            if (data && data.status !== 'finished') activeTrn = { id: child.key, ...data };
        });

        if (activeTrn) {
            db.ref(`rooms/${activeTrn.id}/players`).once('value', pSnap => {
                window.renderRoomLeaderboard(pSnap.val() || {});
            });
        } else {
            els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">Nessun torneo attivo al momento.</p>`;
        }
    }).catch(() => {
        els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">Nessun torneo attivo al momento.</p>`;
    });
};

window.fetchAndRenderGameRatings = function() {
    if (!els.leaderboardContainer) return;
    els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">${currentLang==='it'?'Caricamento gradimento...':'Loading ratings...'}</p>`;

    db.ref('ratings/stats').once('value', snap => {
        if (!snap.exists()) {
            els.leaderboardContainer.innerHTML = `<p style="text-align:center; padding:20px; color:var(--hint-color);">Ancora nessuna valutazione ricevuta.</p>`;
            return;
        }

        const stats = snap.val();
        els.leaderboardContainer.innerHTML = '';

        // Convertiamo in array per l'ordinamento
        const list = [];
        Object.entries(stats).forEach(([key, data]) => {
            const parts = key.split('_');
            const type = parts.pop();
            const mode = parts.join('_');
            const modeCfg = window.GAME_MODES[mode];
            if (!modeCfg) return;

            const ups = data.up || 0;
            const downs = data.down || 0;
            const total = ups + downs;
            const score = total > 0 ? (ups / total) * 100 : 0;

            list.push({ mode: modeCfg.titleIt, type, ups, downs, score });
        });

        // Ordiniamo per percentuale di gradimento
        list.sort((a, b) => b.score - a.score || b.ups - a.ups);

        list.forEach(item => {
            const row = document.createElement('div');
            row.className = 'leaderboard-row';
            row.style.cssText = "margin-bottom:8px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px; display:flex; justify-content:space-between; align-items:center;";

            row.innerHTML = `
                <div style="flex-grow:1;">
                    <b style="color:var(--link-color)">${item.mode}</b><br>
                    <small style="opacity:0.6; font-size:0.75em;">Modo: ${item.type.toUpperCase()}</small>
                </div>
                <div style="text-align:right; min-width:100px;">
                    <div style="font-size:1.1em;">
                        <span style="color:#4caf50">👍 ${item.ups}</span>
                        <span style="color:#d32f2f; margin-left:10px;">👎 ${item.downs}</span>
                    </div>
                    <div style="width:100%; height:4px; background:rgba(255,255,255,0.1); border-radius:2px; margin-top:4px; overflow:hidden;">
                        <div style="width:${item.score}%; height:100%; background:#4caf50;"></div>
                    </div>
                </div>
            `;
            els.leaderboardContainer.appendChild(row);
        });
    });
};

window.togglePlayerCommentBox = function(boxId) {
    const box = document.getElementById(boxId);
    if (!box) return;
    const isHidden = (box.style.display === 'none' || !box.style.display);

    if (box.tagName === 'TR') {
        if (isHidden) {
            box.style.setProperty('display', 'table-row', 'important');
            const td = box.querySelector('td');
            if (td) {
                td.style.setProperty('display', 'table-cell', 'important');
                td.style.setProperty('width', '100%', 'important');
            }
        } else {
            box.style.setProperty('display', 'none', 'important');
        }
    } else {
        box.style.display = isHidden ? 'block' : 'none';
    }
};

window.deletePlayerComment = function(commentDbPath, boxId) {
    if (!db || !commentDbPath) return;
    const isMeOrAdmin = window.isAdmin || (commentDbPath.includes(window.myId));
    if (!isMeOrAdmin) return alert("⚠️ Puoi eliminare solo i tuoi commenti.");

    if (!confirm("Sei sicuro di voler eliminare questo commento dalla classifica?")) return;

    db.ref(commentDbPath).remove().then(() => {
        if (typeof showToast === 'function') showToast("🗑️ Commento eliminato.");
        const box = document.getElementById(boxId);
        if (box) box.style.display = 'none';
    }).catch(err => alert("Errore eliminazione: " + err.message));
};
