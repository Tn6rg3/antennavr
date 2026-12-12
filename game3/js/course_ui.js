// js/course_ui.js

/**
 * RENDERIZZAZIONE PRINCIPALE DEL TAB CORSO
 */
window.renderCourseTabView = function() {
    try {
        const activeView = document.getElementById('courseTabActiveView');
        const initialPrompt = document.getElementById('courseTabInitialPrompt');
        const wizardContainer = document.getElementById('courseWizardContainer');

        if (activeView) activeView.style.display = 'none';
        if (initialPrompt) initialPrompt.style.display = 'none';
        if (wizardContainer) wizardContainer.style.display = 'none';

        if (window.courseData && window.courseData.active_plan === true) {
            if (activeView) activeView.style.display = 'flex';

            // Di default mostriamo subito la dashboard principale
            if (typeof window.switchCourseSubTab === 'function') {
                window.switchCourseSubTab('dash');
            }

            // Gestione Vista in base al Ruolo
            const isTutor = window.courseData.role === 'tutor';
            const trainingControls = document.getElementById('courseTrainingControls');
            const tutorPanel = document.getElementById('courseTutorPanel');

            // Mostriamo SEMPRE la pagina generale del corso (controlli, dashboard, esercizio)
            if (trainingControls) trainingControls.style.display = 'flex';
            if (tutorPanel) {
                tutorPanel.style.display = isTutor ? 'block' : 'none';
                if (isTutor && typeof window.renderTutorPanel === 'function') window.renderTutorPanel();
            }

            if (typeof window.renderCourseTabDashboard === 'function') window.renderCourseTabDashboard();
            if (typeof window.populateCourseSettingsInputs === 'function') window.populateCourseSettingsInputs();
            if (typeof window.renderTutorSelectionList === 'function') window.renderTutorSelectionList();
            if (typeof window.initCourseChat === 'function') window.initCourseChat();
            if (typeof window.initTutorCourseChatNotification === 'function') window.initTutorCourseChatNotification();
            if (typeof window.initTutorStudentNotification === 'function') window.initTutorStudentNotification();
        } else {
            if (initialPrompt) initialPrompt.style.display = 'block';
        }
    } catch (err) {
        console.error("Course UI Error in renderCourseTabView:", err);
    }
};

/**
 * SWITCH SOTTO-TAB (DASHBOARD / TRASMISSIONE)
 */
window.switchCourseSubTab = function(tabId) {
    const dashBtn = document.getElementById('btnCourseSubTabDash');
    const txBtn = document.getElementById('btnCourseSubTabTx');
    const dashView = document.getElementById('courseTabDashboardView');
    const txView = document.getElementById('courseTransmissionView');

    if (tabId === 'dash') {
        dashBtn?.classList.add('active-tab');
        txBtn?.classList.remove('active-tab');
        if (dashView) dashView.style.display = 'flex';
        if (txView) txView.style.display = 'none';
    } else if (tabId === 'tx') {
        dashBtn?.classList.remove('active-tab');
        txBtn?.classList.add('active-tab');
        if (dashView) dashView.style.display = 'none';
        if (txView) txView.style.display = 'flex';

        if (typeof window.initTransmissionManager === 'function') {
            setTimeout(() => window.initTransmissionManager(), 50);
        }
    }
};

/**
 * AVVIO WIZARD ISCRIZIONE
 */
window.startCourseWizard = function() {
    const prompt = document.getElementById('courseTabInitialPrompt');
    const wizard = document.getElementById('courseWizardContainer');
    if (prompt) prompt.style.display = 'none';
    if (wizard) {
        wizard.style.display = 'block';
        window.nextWizardStep(0);
        window.renderTutorSelectionList('wizardTutorList');
        window.populateLessonDropdowns();
    }
};

/**
 * PANNELLO TUTOR: Lista corsisti assegnati
 */
window.renderTutorPanel = function() {
    const list = document.getElementById('tutorStudentList');
    if (!list || !db) return;

    // Pulizia listener esistente
    if (window.listeners && window.listeners.tutorPanelRef) {
        window.listeners.tutorPanelRef.off('value', window.listeners.tutorPanelCallback);
    }

    list.innerHTML = '<p style="font-size:0.75em; color:var(--hint-color); text-align:center;">Sincronizzazione corsisti...</p>';

    const ref = db.ref('courseActiveEnrollments');
    const callback = async (snap) => {
        const enrollments = snap.val() || {};
        list.innerHTML = '';

        const uids = Object.keys(enrollments);
        if (uids.length === 0) {
            list.innerHTML = '<p style="font-size:0.75em; color:var(--hint-color); text-align:center;">Nessun corsista attivo al momento.</p>';
            return;
        }

        let foundAny = false;
        let assignedCount = 0;
        for (const uid of uids) {
            if (uid === window.myId) continue;

            const userDataSnap = await db.ref(`users/${uid}/course`).once('value');
            const cData = userDataSnap.val() || {};

            // Controllo ed espulsione automatica in background per gli studenti inattivi
            if (typeof window.checkStudentAutomaticExpulsion === 'function' && window.checkStudentAutomaticExpulsion(uid, cData)) {
                console.log(`Course Tutor Panel: Auto-expelled inactive student ${uid}`);
                continue;
            }

            // FILTRO AULA: Mostra solo corsisti assegnati a questo tutor
            if (cData.tutor_id !== window.myId) continue;
            assignedCount++;
            foundAny = true;

            const p = cData.progress || {};
            const enroll = enrollments[uid];
            const lesson = p.current_lesson || 2;
            const accuracy = p.last_z2_accuracy ? Math.round(p.last_z2_accuracy * 100) : 0;
            const lastSess = p.last_session_date || null;

            let inactivityLabel = "";
            if (lastSess) {
                const diffDays = Math.floor((new Date() - new Date(lastSess)) / (1000 * 60 * 60 * 24));
                if (diffDays >= 2) inactivityLabel = `<span style="color:#f44336; font-weight:bold; font-size:0.8em;">⚠️ INATTIVO ${diffDays} GG</span>`;
            } else {
                inactivityLabel = `<span style="color:var(--hint-color); font-size:0.8em;">MAI ALLENATO</span>`;
            }

            const studentName = enroll.name || 'Corsista';

            const row = document.createElement('div');
            row.style.cssText = "padding:10px; background:rgba(255,255,255,0.05); border-radius:8px; border-left:4px solid #673ab7; font-size:0.8em; display:flex; flex-direction:column; gap:5px; cursor:pointer;";

            row.onclick = (e) => {
                if (e.target.closest('.live-badge') || e.target.closest('.penalty-btn')) return;
                window.showStudentDetailedStats(uid, studentName);
            };

            const topDiv = document.createElement('div');
            topDiv.style.cssText = "display:flex; justify-content:space-between; align-items:center;";

            const nameB = document.createElement('b');
            nameB.style.color = "#b39ddb";
            nameB.textContent = `👤 ${studentName}`;

            const rightDiv = document.createElement('div');
            rightDiv.style.cssText = "display:flex; gap:5px; align-items:center;";

            if (inactivityLabel) {
                const inactSpan = document.createElement('span');
                inactSpan.innerHTML = inactivityLabel;
                rightDiv.appendChild(inactSpan);
            }

            const penaltySpan = document.createElement('span');
            penaltySpan.className = 'penalty-btn';
            penaltySpan.style.cssText = `color:${p.reminders_count > 0 ? '#f44336' : '#4caf50'}; cursor:pointer; font-weight:bold; padding:2px 6px; background:rgba(255,255,255,0.05); border-radius:4px;`;
            penaltySpan.title = "Clicca per rimuovere 1 richiamo";
            penaltySpan.textContent = `⚠️ ${p.reminders_count || 0} / 3 ➖`;
            penaltySpan.onclick = (e) => {
                e.stopPropagation();
                window.removeStudentPenalty(uid, studentName);
            };
            rightDiv.appendChild(penaltySpan);

            const nowTs = Date.now();
            const lastActiveTs = Number(enroll.lastActive || enroll.ts || enroll.lastSeen || 0);
            const isLiveActive = !!enroll.roomCode && (lastActiveTs > 0) && ((nowTs - lastActiveTs) < 35000);

            if (isLiveActive) {
                const liveBadge = document.createElement('span');
                liveBadge.className = 'live-badge';
                liveBadge.style.cssText = "background:#f44336; color:white; padding:1px 6px; border-radius:4px; font-size:0.7em; cursor:pointer; animation:pulse 1s infinite; display:flex; align-items:center; gap:3px;";
                liveBadge.textContent = "LIVE 🔴";
                liveBadge.onclick = (e) => {
                    e.stopPropagation();
                    window.watchSpecificRoom(enroll.roomCode, studentName);
                };
                rightDiv.appendChild(liveBadge);
            } else if (enroll.roomCode && !isLiveActive) {
                // Se la stanza era rimasta bloccata ed il corsista non e piu attivo, puliamo la stanza storta su Firebase
                db.ref(`courseActiveEnrollments/${uid}`).update({ roomCode: null }).catch(() => {});
            }

            topDiv.appendChild(nameB);
            topDiv.appendChild(rightDiv);

            const gridDiv = document.createElement('div');
            gridDiv.style.cssText = "display:grid; grid-template-columns: 1fr 1fr; gap:5px; font-size:0.9em; color:var(--hint-color);";
            gridDiv.innerHTML = `<span>Lez: ${lesson}</span><span>Acc: ${accuracy}%</span><span>💰 Budget: ${p.total_xp || 0} XP</span><span>Ultima: ${lastSess || '---'}</span>`;

            row.appendChild(topDiv);
            row.appendChild(gridDiv);
            list.appendChild(row);
        }

        const tBadge = document.getElementById('tutorParticipantBadge');
        if (tBadge) {
            tBadge.textContent = `${assignedCount} ${assignedCount === 1 ? 'Corsista' : 'Corsisti'}`;
            tBadge.style.display = 'inline-block';
        }

        if (!foundAny) {
            list.innerHTML = '<p style="font-size:0.75em; color:var(--hint-color); text-align:center;">Non hai ancora corsisti assegnati alla tua aula.</p>';
        }
    };

    ref.on('value', callback);
    if (!window.listeners) window.listeners = {};
    window.listeners.tutorPanelRef = ref;
    window.listeners.tutorPanelCallback = callback;
};

/**
 * RIMOZIONE PENALITÀ / RICHIAMI DA PARTE DEL TUTOR
 */
window.removeStudentPenalty = function(uid, studentName) {
    if (!db || !uid) return;

    db.ref(`users/${uid}/course/progress/reminders_count`).once('value', snap => {
        const count = snap.val() || 0;
        if (count <= 0) {
            showToast("Lo studente non ha richiami formali da rimuovere.");
            return;
        }

        if (confirm(`Rimuovere 1 richiamo formale a ${studentName}?\n(Richiami attuali: ${count}/3)`)) {
            const newCount = Math.max(0, count - 1);
            db.ref(`users/${uid}/course/progress/reminders_count`).set(newCount).then(() => {
                showToast(`Richiamo rimosso per ${studentName}! (${newCount}/3)`);
                if (typeof window.showStudentDetailedStats === 'function') {
                    const modal = document.getElementById('tutorStudentStatsModal');
                    if (modal && modal.style.display !== 'none') {
                        window.showStudentDetailedStats(uid, studentName);
                    }
                }
                if (typeof window.renderTutorPanel === 'function') {
                    window.renderTutorPanel();
                }
            });
        }
    });
};

/**
 * MODALE STATISTICHE STUDENTE (DETTAGLIO PER TUTOR)
 */
window.showStudentDetailedStats = function(uid, name) {
    const modal = document.getElementById('tutorStudentStatsModal');
    if (!modal) return;
    document.getElementById('tutorStudentStatsTitle').textContent = `Dati Corsista: ${name}`;
    modal.style.display = 'flex';

    // Reset dettagli precedenti per pulizia UI
    const progCont = document.getElementById('tutorStudentProgramContent');
    const charArea = document.getElementById('tutorCharDetailArea');
    const sessArea = document.getElementById('tutorSessionDetailArea');
    const heatmap = document.getElementById('tutorStudentHeatmap');
    const historyCont = document.getElementById('tutorStudentHistory');
    const trendCont = document.getElementById('tutorStudentTrend');

    if (progCont) progCont.innerHTML = '<p style="text-align:center; grid-column:span 2; color:var(--hint-color);">Caricamento...</p>';
    if (charArea) charArea.style.display = 'none';
    if (sessArea) sessArea.style.display = 'none';
    if (heatmap) heatmap.innerHTML = '<p style="text-align:center; padding:10px;">Caricamento...</p>';
    if (historyCont) historyCont.innerHTML = '';
    if (trendCont) trendCont.innerHTML = '';

    // Carichiamo lo stato del corso e lo storico utente recente
    Promise.all([
        db.ref(`users/${uid}/course`).once('value'),
        db.ref(`users/${uid}/history`).limitToLast(50).once('value'),
        db.ref(`users/${uid}/course/history`).limitToLast(50).once('value')
    ]).then(([courseSnap, histSnap, courseHistSnap]) => {
        const courseData = courseSnap.val() || {};

        // Controllo ed espulsione/aggiornamento automatico richiami per il tutor in tempo reale
        if (typeof window.checkStudentAutomaticExpulsion === 'function') {
            window.checkStudentAutomaticExpulsion(uid, courseData);
        }

        const p = courseData.progress || {};
        const settings = courseData.settings || {};

        // 0. UNIONE STORICO SESSIONI
        const rawHist1 = histSnap.val() || {};
        const rawHist2 = courseHistSnap.val() || {};

        let combinedHistory = [
            ...Object.values(rawHist1).filter(h => h && h.mode === 'course'),
            ...Object.values(rawHist2).filter(h => h)
        ];

        // Rimuoviamo eventuali duplicati basati sul timestamp
        const seenTs = new Set();
        combinedHistory = combinedHistory.filter(h => {
            if (!h || !h.date) return false;
            if (seenTs.has(h.date)) return false;
            seenTs.add(h.date);
            return true;
        }).sort((a,b) => (b.date || 0) - (a.date || 0));

        // 1. PROGRAMMA E CONFIGURAZIONE CORSISTA
        if (progCont) {
            const currentLesson = p.current_lesson || 2;
            const currentLessonChar = window.KOCH_SEQUENCE[currentLesson - 1] || '';
            const activeChars = window.KOCH_SEQUENCE.slice(0, currentLesson).join(', ');
            const studentName = name || 'Corsista';

            progCont.innerHTML = `
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px; grid-column:span 2;">
                    Lezione Attuale: <b style="color:var(--link-color);">Lezione ${currentLesson}</b> (Sbloccato fino a '${currentLessonChar}')<br>
                    <small style="color:var(--hint-color);">Caratteri: ${activeChars}</small>
                </div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">💰 Budget / XP: <b style="color:#ffc107;">${p.total_xp || 0} XP</b></div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">🎮 Partite / Sessioni: <b>${combinedHistory.length}</b></div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">Frequenza: <b>${settings.days_per_week || 3} gg/sett.</b></div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">Velocità: <b>${settings.start_wpm || 15} WPM</b> (Farns: ${settings.farnsworth_wpm || 12})</div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">Spazio Gruppi: <b>${settings.group_spacing || '3.0'}x</b></div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">Piano Elite: <b style="color:${courseData.elite_mode ? '#9c27b0' : 'var(--hint-color)'}">${courseData.elite_mode ? 'Attivo ⚡' : 'Disattivato'}</b></div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px; grid-column:span 2;">Minuti Sessioni: <b>Z2: ${settings.minutes_z2 || 10}m | WORK: ${settings.minutes_work || 7}m | LONG: ${settings.minutes_long || 17}m</b></div>
                <div id="progContPenaltyBox" style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px; display:flex; justify-content:space-between; align-items:center;">
                    <span>Richiami: <b style="color:${(p.reminders_count || 0) > 0 ? '#f44336' : '#4caf50'};">${p.reminders_count || 0} / 3</b></span>
                </div>
                <div style="background:rgba(255,255,255,0.05); padding:6px; border-radius:4px;">Giorni Consecutivi: <b>${p.consecutive_days || 0} gg</b></div>
            `;

            if ((p.reminders_count || 0) > 0) {
                const penaltyBox = document.getElementById('progContPenaltyBox');
                if (penaltyBox) {
                    const btnRemove = document.createElement('button');
                    btnRemove.className = "action-btn-small btn-secondary";
                    btnRemove.style.cssText = "padding:2px 6px; font-size:0.75em;";
                    btnRemove.title = "Rimuovi 1 richiamo";
                    btnRemove.textContent = "➖ Rimuovi 1";
                    btnRemove.onclick = () => window.removeStudentPenalty(uid, studentName);
                    penaltyBox.appendChild(btnRemove);
                }
            }
        }

        // 2. HEATMAP INTERATTIVA
        const hm = document.getElementById('tutorStudentHeatmap');
        if (hm) {
            hm.innerHTML = '';
            const stats = p.char_stats || {};
            window.KOCH_SEQUENCE.forEach((char, idx) => {
                const box = document.createElement('div');
                box.style.cssText = "width:22px; height:22px; display:flex; align-items:center; justify-content:center; font-size:0.7em; font-weight:bold; border-radius:3px; cursor:pointer; transition: transform 0.1s; position:relative;";
                box.textContent = char;
                const dbChar = window.firebaseEscape(char);
                const s = stats[dbChar] || { attempts: 0, errors: 0 };
                const acc = s.attempts > 0 ? (s.attempts - s.errors) / s.attempts : 0;

                if (idx >= (p.current_lesson || 2)) {
                    box.style.backgroundColor = 'rgba(255,255,255,0.05)';
                    box.style.opacity = '0.3';
                } else {
                    box.style.backgroundColor = s.attempts === 0 ? '#444' : (acc >= 0.9 ? '#4caf50' : acc >= 0.7 ? '#ff9800' : '#d32f2f');
                    box.style.color = '#fff';
                }

                box.onclick = () => {
                    const detailArea = document.getElementById('tutorCharDetailArea');
                    const detailTitle = document.getElementById('tutorCharDetailTitle');
                    const detailContent = document.getElementById('tutorCharDetailContent');
                    if (!detailArea || !detailTitle || !detailContent) return;

                    detailArea.style.display = 'block';
                    detailTitle.textContent = `Dettaglio Carattere: ${char}`;

                    const accuracy = s.attempts > 0 ? Math.round(acc * 100) : 0;
                    detailContent.innerHTML = `
                        <div class="stat-box" style="background:rgba(0,0,0,0.2); padding:5px; border-radius:4px;">Tentativi: <b>${s.attempts}</b></div>
                        <div class="stat-box" style="background:rgba(0,0,0,0.2); padding:5px; border-radius:4px;">Errori: <b style="color:#f44336;">${s.errors}</b></div>
                        <div class="stat-box" style="background:rgba(0,0,0,0.2); padding:5px; border-radius:4px;">Precisione: <b style="color:${accuracy > 80 ? '#4caf50' : '#ff9800'}">${accuracy}%</b></div>
                        <div class="stat-box" style="background:rgba(0,0,0,0.2); padding:5px; border-radius:4px;">Morse: <b style="letter-spacing:2px; color:var(--link-color);">${window.morseDict ? window.morseDict[char] : '--'}</b></div>
                    `;
                    detailArea.scrollIntoView({ behavior: 'smooth' });
                };
                hm.appendChild(box);
            });
        }

        // 3. RENDERING STORIA SESSIONI E DRILL-DOWN
        const hs = document.getElementById('tutorStudentHistory');
        if (hs) {
            hs.innerHTML = '';

            if (combinedHistory.length === 0) {
                hs.innerHTML = '<p style="text-align:center; opacity:0.5; padding:10px;">Nessuna sessione registrata finora.</p>';
            } else {
                let totalAcc = 0, totalWpm = 0, count = 0;

                combinedHistory.forEach(h => {
                    const details = h.details || [];
                    let sessAcc = h.accuracy || 0;

                    if (!sessAcc && details.length > 0) {
                        const correct = details.filter(d => d.points > 0).length;
                        sessAcc = Math.round((correct / details.length) * 100);
                    }

                    totalAcc += sessAcc;
                    totalWpm += (h.wpm || 20);
                    count++;

                    const div = document.createElement('div');
                    div.style.cssText = "padding:8px; background:rgba(255,255,255,0.05); border-radius:6px; margin-bottom:4px; display:flex; justify-content:space-between; align-items:center; cursor:pointer; border:1px solid rgba(255,255,255,0.05);";

                    const dateStr = h.date ? new Date(h.date).toLocaleDateString('it-IT', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}) : 'Data ignota';
                    const typeLabel = h.sessionType ? ` [${h.sessionType}]` : '';

                    div.innerHTML = `
                        <div style="display:flex; flex-direction:column;">
                            <span style="font-weight:bold; font-size:0.9em;">${dateStr}${typeLabel}</span>
                            <small style="color:var(--hint-color);">${h.score || 0} XP | ${h.wpm || 20} WPM</small>
                        </div>
                        <div style="text-align:right; display:flex; align-items:center; gap:8px;">
                            <b style="color:${sessAcc >= 90 ? '#4caf50' : sessAcc >= 70 ? '#ff9800' : '#d32f2f'}">${sessAcc}%</b>
                            <span style="opacity:0.6;">🔍</span>
                        </div>
                    `;

                    div.onclick = () => {
                        const detailArea = document.getElementById('tutorSessionDetailArea');
                        const detailContent = document.getElementById('tutorSessionDetailContent');
                        if (!detailArea || !detailContent) return;

                        detailArea.style.display = 'block';
                        document.getElementById('tutorSessionDetailTitle').textContent = `Dettaglio Sessione del ${new Date(h.date).toLocaleDateString()}`;

                        if (details.length === 0) {
                            detailContent.innerHTML = '<p style="text-align:center; opacity:0.5; padding:20px;">Dati di dettaglio non disponibili per questa sessione.</p>';
                        } else {
                            let html = '<table style="width:100%; border-collapse:collapse; font-size:0.95em; color:var(--text-color);">';
                            html += '<thead style="border-bottom:1px solid rgba(255,255,255,0.1); color:var(--hint-color);"><tr><th style="text-align:left; padding:4px;">Target</th><th style="text-align:left; padding:4px;">Input</th><th style="padding:4px;">Esito</th></tr></thead><tbody>';
                            details.forEach(d => {
                                const isCorrect = d.points > 0;
                                html += `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                                    <td style="padding:6px 4px; font-weight:bold; color:var(--link-color);">${d.real}</td>
                                    <td style="padding:6px 4px;">${d.typed || '-'}</td>
                                    <td style="text-align:center; padding:6px 4px; color:${isCorrect ? '#4caf50' : '#f44336'}; font-weight:bold;">${isCorrect ? 'OK' : 'ERR'}</td>
                                </tr>`;
                            });
                            html += '</tbody></table>';
                            detailContent.innerHTML = html;
                        }
                        detailArea.scrollIntoView({ behavior: 'smooth' });
                    };
                    hs.appendChild(div);
                });

                // 5. TREND E ANALISI
                const tr = document.getElementById('tutorStudentTrend');
                if (tr && count > 0) {
                    const avgA = Math.round(totalAcc / count);
                    const avgW = Math.round(totalWpm / count);
                    tr.innerHTML = `
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px;">
                            <div class="box-panel" style="margin:0; padding:10px; text-align:center; border-color:${avgA >= 85 ? '#4caf50' : '#ff9800'};">
                                <small style="display:block; color:var(--hint-color); text-transform:uppercase; font-size:0.7em;">Accuratezza Media</small>
                                <b style="font-size:1.3em; color:${avgA >= 85 ? '#4caf50' : '#ff9800'}">${avgA}%</b>
                            </div>
                            <div class="box-panel" style="margin:0; padding:10px; text-align:center; border-color:var(--link-color);">
                                <small style="display:block; color:var(--hint-color); text-transform:uppercase; font-size:0.7em;">Velocità Media</small>
                                <b style="font-size:1.3em; color:var(--link-color);">${avgW} WPM</b>
                            </div>
                        </div>
                    `;
                }
            }
        }
    }).catch(err => {
        console.error("Tutor Stats Error:", err);
        if (heatmap) heatmap.innerHTML = '<p style="color:red; text-align:center;">Errore caricamento dati.</p>';
    });
};

/**
 * CHAT RADIO-AULA: Gestione messaggi classe/tutor
 */
window.courseChatMode = 'aula'; // 'aula' o 'global'

window.switchCourseChatMode = function(mode) {
    window.courseChatMode = mode;
    const btnAula = document.getElementById('btnCourseChatAula');
    const btnGlobal = document.getElementById('btnCourseChatGlobal');

    if (mode === 'aula') {
        if (btnAula) { btnAula.style.color = 'var(--champ-color)'; btnAula.style.borderBottom = '2px solid var(--champ-color)'; }
        if (btnGlobal) { btnGlobal.style.color = 'var(--hint-color)'; btnGlobal.style.borderBottom = 'none'; }
    } else {
        if (btnAula) { btnAula.style.color = 'var(--hint-color)'; btnAula.style.borderBottom = 'none'; }
        if (btnGlobal) { btnGlobal.style.color = 'var(--champ-color)'; btnGlobal.style.borderBottom = '2px solid var(--champ-color)'; }
    }

    // Pulizia pallino rosso del tab appena selezionato
    const targetBtnId = mode === 'aula' ? 'btnCourseChatAula' : 'btnCourseChatGlobal';
    const targetBtn = document.getElementById(targetBtnId);
    if (targetBtn) {
        const dot = targetBtn.querySelector('.tab-dot');
        if (dot) dot.remove();
    }

    window.initCourseChat();
};

window.initCourseChat = function() {
    if (!db || !window.courseData) return;

    const isTutor = window.courseData.role === 'tutor';
    const currentUid = window.myId;

    let chatPath = 'courseChat';
    if (window.courseChatMode === 'aula') {
        const tutorId = isTutor ? currentUid : (window.courseData.tutor_id || null);
        chatPath = tutorId ? `courseChats/${tutorId}` : 'courseChat';
    }

    const messagesCont = document.getElementById('courseChatMessages');
    const inputField = document.getElementById('courseChatInput');

    if (inputField) {
        inputField.placeholder = window.courseChatMode === 'aula' ? "Scrivi alla classe..." : "Scrivi a tutti (Generale)...";
    }

    // Pulizia listener centralizzata
    if (window.listeners && window.listeners.courseChatRef) {
        window.listeners.courseChatRef.off('value', window.listeners.courseChatCallback);
    }

    const chatRef = db.ref(chatPath);
    const chatCallback = async (snap) => {
        if (!messagesCont) return;
        const data = snap.val() || {};
        messagesCont.innerHTML = '';

        const entries = Object.entries(data).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));

        if (entries.length === 0) {
            messagesCont.innerHTML = '<p style="text-align:center; opacity:0.4; font-size:0.8em; margin-top:20px;">Nessun messaggio in questa aula.<br>Inizia la conversazione!</p>';
            return;
        }

        for (const [key, msg] of entries) {
            const div = document.createElement('div');
            div.style.marginBottom = '5px';
            div.style.wordBreak = 'break-word';

            const timeStr = new Date(msg.ts || Date.now()).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});

            div.innerHTML = `
                <span style="font-size:0.75em; color:var(--hint-color);">${timeStr} </span>
                ${msg.role === 'tutor' ? '<b style="color:#673ab7; font-size:0.65em; background:#eee; padding:1px 4px; border-radius:4px; margin-right:4px;">TUTOR</b>' : ''}
                <b style="color:var(--link-color); font-size:0.85em;">${msg.name || 'Anonimo'}: </b>
                <span style="font-size:0.9em;"> ${msg.text || ""}</span>
            `;

            // Tasto elimina per il mittente o per il tutor dell'aula
            if (msg.senderId === currentUid || isTutor) {
                const delBtn = document.createElement('span');
                delBtn.innerHTML = " 🗑️";
                delBtn.style.cssText = "cursor:pointer; font-size:0.8em; opacity:0.5; margin-left:5px;";
                delBtn.onclick = () => {
                    if (confirm("Eliminare questo messaggio?")) db.ref(`${chatPath}/${key}`).remove();
                };
                div.querySelector('b:last-of-type').appendChild(delBtn);
            }

            messagesCont.appendChild(div);
        }
        messagesCont.scrollTop = messagesCont.scrollHeight;
    };

    chatRef.limitToLast(100).on('value', chatCallback);

    if (!window.listeners) window.listeners = {};
    window.listeners.courseChatRef = chatRef;
    window.listeners.courseChatCallback = chatCallback;

    // Bottone Invia
    if (els.sendCourseChatBtn && els.courseChatInput) {
        els.sendCourseChatBtn.onclick = async () => {
            const now = Date.now();
            if (window.lastChatSentTs && now - window.lastChatSentTs < 1000) return;

            const txt = els.courseChatInput.value.trim();
            if (!txt) return;

            // Controllo XP/Piano tramite canUserChat (social_manager.js)
            if (typeof window.canUserChat === 'function' && !(await window.canUserChat())) return;

            if (txt.length > 200) return alert("Messaggio troppo lungo!");

            window.lastChatSentTs = now;

            const newMsg = {
                name: window.myName,
                text: txt,
                ts: firebase.database.ServerValue.TIMESTAMP,
                senderId: currentUid,
                role: window.courseData.role || 'corsista'
            };

            console.log("Course Chat: Sending to", chatPath);
            chatRef.push(newMsg).then(() => {
                els.courseChatInput.value = '';
            }).catch(err => {
                console.error("Course Chat: Push error", err);
                showToast("Errore invio: " + err.message);
            });
        };

        els.courseChatInput.onkeypress = (e) => {
            if (e.key === 'Enter') els.sendCourseChatBtn.click();
        };
    }

    // Bottone Pulisci Aula (Solo Tutor)
    if (els.clearCourseChatBtn) {
        els.clearCourseChatBtn.style.display = isTutor ? 'block' : 'none';
        els.clearCourseChatBtn.onclick = () => {
            if (confirm("Vuoi cancellare TUTTA la cronologia di questa aula?")) {
                chatRef.remove().then(() => showToast("Aula pulita."));
            }
        };
    }
};

/**
 * WIZARD ISCRIZIONE: Step e Scelta Ruolo
 */
window.selectWizardRole = function(role) {
    window.tempWizardRole = role;
    if (role === 'tutor') {
        window.requestTutorRole();
    } else {
        // Mostriamo la scelta del tutor prima dei passi successivi
        window.nextWizardStep(0.5);
    }
};

window.requestTutorRole = function() {
    if (!confirm("Inviare richiesta per diventare TUTOR all'amministratore?")) return;
    db.ref('tutorRequests').push({
        uid: window.myId,
        name: window.myName,
        username: window.tgUsername || "N/A",
        ts: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        alert("Richiesta inviata! Verrai abilitato dopo l'approvazione.");
        goBackToMenu();
    }).catch(() => showToast("Errore nell'invio della richiesta."));
};

window.nextWizardStep = function(step) {
    const steps = { 0: 'wizardStepRole', 0.5: 'wizardStepTutor', 1: 'wizardStep1', 2: 'wizardStep2', 3: 'wizardStep3', 4: 'wizardStep4' };
    Object.values(steps).forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    const curr = document.getElementById(steps[step]);
    if (curr) curr.style.display = 'block';

    if (step === 4) {
        window.updateWizardDurationsPreview();
        if (els.wizardMinZ2) els.wizardMinZ2.oninput = window.updateWizardDurationsPreview;
    }
};

window.renderTutorSelectionList = function(containerId = null) {
    const container = containerId ? document.getElementById(containerId) : null;
    const select = document.getElementById('courseTabTutorSelect');
    if (!container && !select) return;

    // OTTIMIZZAZIONE: Usiamo courseActiveEnrollments (più piccolo) invece dell'intero nodo users
    db.ref('courseActiveEnrollments').once('value', snap => {
        const tutors = Object.entries(snap.val() || {})
            .filter(([u, d]) => d.role === 'tutor')
            .map(([u, d]) => ({ id: u, name: d.name || "Tutor" }));

        if (container) {
            container.innerHTML = tutors.length === 0 ? '<p style="font-size:0.8em; text-align:center; opacity:0.5;">Nessun Tutor disponibile.</p>' : '';
            if (tutors.length === 0) {
                const b = document.getElementById('btnConfirmTutor');
                if (b) { b.disabled = false; b.onclick = () => { window.tempSelectedTutorId = null; window.nextWizardStep(1); }; }
                return;
            }
            tutors.forEach(t => {
                const b = document.createElement('button');
                b.className = 'action-btn-small btn-secondary';
                b.style.cssText = "width:100%; text-align:left; padding:10px; margin-bottom:5px; background:rgba(255,255,255,0.05); border:1px solid var(--link-color);";
                b.innerHTML = `🎓 <b>${t.name}</b>`;
                b.onclick = () => {
                    document.querySelectorAll('#wizardTutorList button').forEach(x => x.style.background = 'rgba(255,255,255,0.05)');
                    b.style.background = 'var(--link-color)';
                    window.tempSelectedTutorId = t.id;
                    const cb = document.getElementById('btnConfirmTutor'); if (cb) cb.disabled = false;
                };
                container.appendChild(b);
            });
        }

        if (select) {
            const curr = window.courseData?.tutor_id;
            select.innerHTML = '<option value="">Aula Globale</option>';
            tutors.forEach(t => {
                const o = document.createElement('option'); o.value = t.id; o.textContent = t.name;
                if (t.id === curr) o.selected = true;
                select.appendChild(o);
            });
            select.onchange = () => {
                const chosenTutorId = select.value || null;
                window.courseData.tutor_id = chosenTutorId;
                window.saveCourseState();
                window.initCourseChat();

                if (chosenTutorId) {
                    db.ref('tutorRequests').push({
                        type: 'student_assignment',
                        tutorId: chosenTutorId,
                        uid: window.myId,
                        name: window.myName,
                        username: window.tgUsername || "N/A",
                        ts: firebase.database.ServerValue.TIMESTAMP
                    }).then(() => {
                        if (typeof sendPushNotification === 'function') {
                            const notifMsg = `🎓 Nuova richiesta Corsista! ${window.myName} ti ha scelto come Tutor per il Corso CW.`;
                            sendPushNotification(chosenTutorId, notifMsg);
                        }
                    });
                }

                showToast("Aula aggiornata!");
            };
        }
    });
};

/**
 * COMPLETAMENTO WIZARD E SALVATAGGIO INIZIALE
 */
window.finishWizard = function() {
    const role = window.tempWizardRole || 'corsista';
    const z2 = parseInt(els.wizardMinZ2?.value) || 10;
    const isElite = document.getElementById('wizardEliteMode')?.checked === true;

    window.courseData.active_plan = true;
    window.courseData.role = role;
    window.courseData.enrollment_date = new Date().toISOString();

    if (role === 'corsista') {
        const chosenTutorId = window.tempSelectedTutorId || null;
        window.courseData.tutor_id = chosenTutorId;
        window.courseData.elite_mode = isElite;
        window.courseData.progress.current_lesson = parseInt(els.wizardStartLesson?.value) || 2;
        window.courseData.settings = {
            days_per_week: els.wizardDays.value,
            start_wpm: parseInt(els.wizardWpm?.value) || 15,
            farnsworth_wpm: parseInt(els.wizardFarnsworth?.value) || 12,
            group_spacing: els.wizardGroupSpacing?.value || "3.0",
            pause_interval: parseInt(els.wizardPauseInterval?.value) || 60,
            pause_duration: parseInt(els.wizardPauseDuration?.value) || 10,
            minutes_z2: z2,
            minutes_work: Math.round(z2 * 0.66),
            minutes_long: Math.round(z2 * 1.66)
        };
        window.generateWeeklySchedule();

        if (chosenTutorId) {
            db.ref('tutorRequests').push({
                type: 'student_assignment',
                tutorId: chosenTutorId,
                uid: window.myId,
                name: window.myName,
                username: window.tgUsername || "N/A",
                ts: firebase.database.ServerValue.TIMESTAMP
            }).then(() => {
                if (typeof sendPushNotification === 'function') {
                    const notifMsg = `🎓 Nuova richiesta Corsista! ${window.myName} ti ha scelto come Tutor per il Corso CW.`;
                    sendPushNotification(chosenTutorId, notifMsg);
                }
            });
        }
    }

    window.updateGlobalEnrollmentRecord(true);
    window.renderCourseTabView();
    showToast(role === 'tutor' ? "Profilo TUTOR attivato! 🎓" : "Corso attivato! 🚀");
};

/**
 * UTILS E HELPERS UI
 */
window.toggleVisibility = function(contId, btnId) {
    const cont = document.getElementById(contId);
    const btn = document.getElementById(btnId);
    if (!cont || !btn) return;
    const vis = cont.style.display === 'none';
    cont.style.display = vis ? (contId.includes('Content') ? 'flex' : 'block') : 'none';
    btn.textContent = vis ? 'Nascondi' : 'Mostra';
};

window.populateLessonDropdowns = function() {
    const wSelect = document.getElementById('wizardStartLesson');
    const sSelect = document.getElementById('courseTabLessonInput');
    const pop = (sel) => {
        if (!sel) return; sel.innerHTML = '';
        for (let i = 2; i <= window.KOCH_SEQUENCE.length; i++) {
            const o = document.createElement('option'); o.value = i; o.textContent = `Lezione ${i} (${window.KOCH_SEQUENCE[i-1]})`;
            sel.appendChild(o);
        }
    };
    pop(wSelect); pop(sSelect);
    if (wSelect) wSelect.onchange = () => {
        const n = parseInt(wSelect.value);
        const info = document.getElementById('wizardLessonChars');
        if (info) info.textContent = `Caratteri: ${window.KOCH_SEQUENCE.slice(0, n).join(", ")}`;
    };
};

window.updateWizardDurationsPreview = function() {
    const z = parseInt(els.wizardMinZ2?.value) || 10;
    const p = document.getElementById('wizardDurationsPreview');
    if (p) p.textContent = `Base: ${z} min | Lavoro: ${Math.round(z*0.66)} min | Lungo: ${Math.round(z*1.66)} min`;
};

window.populateCourseSettingsInputs = function() {
    if (!window.courseData || !window.courseData.settings) return;
    window.populateLessonDropdowns();
    const s = window.courseData.settings, p = window.courseData.progress;
    if (els.courseTabLessonInput) els.courseTabLessonInput.value = p.current_lesson;
    if (els.courseTabDaysInput) els.courseTabDaysInput.value = s.days_per_week;
    if (els.courseTabWpmInput) els.courseTabWpmInput.value = s.start_wpm;
    if (els.courseTabFarnsworthInput) els.courseTabFarnsworthInput.value = s.farnsworth_wpm;
    if (els.courseTabGroupSpacingInput) els.courseTabGroupSpacingInput.value = s.group_spacing || "3.0";
    if (els.courseTabPauseIntervalInput) els.courseTabPauseIntervalInput.value = s.pause_interval || 60;
    if (els.courseTabPauseDurationInput) els.courseTabPauseDurationInput.value = s.pause_duration || 10;
    if (els.courseTabMinZ2) els.courseTabMinZ2.value = s.minutes_z2;
    if (els.courseTabEliteInput) els.courseTabEliteInput.checked = window.courseData.elite_mode === true;
    const notifToggle = document.getElementById('courseTabNotifToggle');
    const notifTimeSel = document.getElementById('courseTabNotifTimeSelect');
    if (notifToggle) notifToggle.checked = s.bot_notifications === true;
    if (notifTimeSel && s.bot_notif_time) notifTimeSel.value = s.bot_notif_time;
};

window.renderCourseTabDashboard = function() {
    if (!window.courseData) return;
    if (!window.courseData.progress) window.courseData.progress = { current_lesson: 2, char_stats: {} };
    if (!window.courseData.settings) window.courseData.settings = { days_per_week: 3, start_wpm: 15, farnsworth_wpm: 12 };

    // 1. Heatmap
    const heatmap = document.getElementById('courseTabHeatmap');
    const lessonInfo = document.getElementById('courseTabLessonInfo');
    if (heatmap) {
        heatmap.innerHTML = '';
        const stats = window.courseData.progress.char_stats || {};
        const lesson = window.courseData.progress.current_lesson || 2;
        window.KOCH_SEQUENCE.forEach((char, idx) => {
            const box = document.createElement('div');
            box.style.cssText = "width:24px; height:24px; display:flex; align-items:center; justify-content:center; font-size:0.75em; font-weight:bold; border-radius:4px; border:1px solid rgba(255,255,255,0.1); cursor:pointer;";
            box.textContent = char;
            const dbChar = window.firebaseEscape(char);
            const s = stats[dbChar] || { attempts: 0, errors: 0 };
            const acc = s.attempts > 0 ? (s.attempts - s.errors) / s.attempts : 0;
            if (idx >= lesson) { box.style.backgroundColor = 'rgba(255,255,255,0.05)'; box.style.opacity = '0.3'; }
            else { box.style.backgroundColor = s.attempts === 0 ? 'var(--hint-color)' : (acc >= 0.9 ? '#4caf50' : acc >= 0.7 ? '#ff9800' : '#d32f2f'); box.style.color = '#fff'; }
            box.onclick = () => window.renderAdvancedCourseStats(char);
            heatmap.appendChild(box);
        });
        if (lessonInfo) lessonInfo.textContent = `Caratteri attivi (${lesson}): ${window.KOCH_SEQUENCE.slice(0, lesson).join(", ")}`;
        if (typeof window.renderAdvancedCourseStats === 'function') {
            window.renderAdvancedCourseStats(window.KOCH_SEQUENCE[0]);
        }
    }

    // 2. Piano Settimanale
    const planList = document.getElementById('courseTabWeeklyPlan');
    if (planList) {
        planList.innerHTML = '';
        const days = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
        if (!window.courseData.weekly_schedule && typeof window.generateWeeklySchedule === 'function') {
            window.generateWeeklySchedule();
        }
        const schedule = Array.isArray(window.courseData.weekly_schedule) ? window.courseData.weekly_schedule : [];
        schedule.forEach((dayData, idx) => {
            if (!dayData) return;
            const dayDiv = document.createElement('div');
            dayDiv.style.cssText = "display:flex; flex-direction:column; gap:4px; padding:8px; background:var(--sec-bg-color); border-radius:8px;";
            dayDiv.innerHTML = `<b style="font-size:0.85em;">${days[idx] || 'Giorno'}</b>`;
            (dayData.sessions || []).forEach(session => {
                const div = document.createElement('div');
                div.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:4px 8px; background:rgba(255,255,255,0.03); border-radius:6px; font-size:0.8em;";
                const typeCfg = window.COURSE_TYPES[session.type] || { labelIt: 'Riposo', color: '#999' };
                div.innerHTML = `<span style="color:${typeCfg.color}"><b>${currentLang === 'it' ? typeCfg.labelIt : typeCfg.labelEn}${session.elite ? " ⚡" : ""}</b></span><span>${session.completed ? "✅ Fatto" : (session.type === 'REST' ? "😴" : "⏳")}</span>`;
                dayDiv.appendChild(div);
            });
            planList.appendChild(dayDiv);
        });
    }

    // 3. Bottone Avvio
    const startBtn = document.getElementById('btnTabStartCourseSession');
    if (startBtn) {
        const todayIdx = (new Date().getDay() + 6) % 7;
        const schedule = Array.isArray(window.courseData.weekly_schedule) ? window.courseData.weekly_schedule : [];
        const dayData = schedule[todayIdx] || null;
        const done = dayData ? dayData.sessions.every(s => s.completed || s.type === 'REST') : true;
        startBtn.textContent = done ? "INIZIA SESSIONE EXTRA 🧪" : "AVVIA SESSIONE ODIERNA 🚀";
        startBtn.className = done ? "btn-secondary" : "btn-success";
    }
};

window.renderAdvancedCourseStats = function(selectedChar) {
    const panel = document.getElementById('courseAdvancedStatsPanel');
    const container = document.getElementById('courseAdvancedStats');
    if (!container || !panel) return;
    panel.style.display = 'block';
    container.innerHTML = `<div style="font-size:1.1em; font-weight:bold; text-align:center; margin-bottom:10px; color:var(--champ-color);">Analisi Carattere: ${selectedChar}</div>`;
    const statsByType = window.courseData.progress.char_stats_by_type || { Z2: {}, WORK: {}, LONG: {} };
    const dbChar = window.firebaseEscape(selectedChar);
    [{ id: 'Z2', label: 'Base', icon: '🟢' }, { id: 'WORK', label: 'Lavoro', icon: '🟡' }, { id: 'LONG', label: 'Lungo', icon: '🟣' }].forEach(type => {
        const s = (statsByType[type.id] && statsByType[type.id][dbChar]) ? statsByType[type.id][dbChar] : { attempts: 0, errors: 0 };
        const acc = s.attempts > 0 ? (s.attempts - s.errors) / s.attempts : 0;
        const perc = Math.round(acc * 100);
        const row = document.createElement('div');
        row.style.cssText = "display:flex; flex-direction:column; gap:4px; margin-bottom:8px;";
        row.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-size:0.8em; font-weight:bold;">
                <span>${type.icon} ${type.label}</span><span style="color:var(--hint-color)">${s.attempts} tentativi</span>
            </div>
            <div style="height:18px; background:rgba(255,255,255,0.05); border-radius:9px; overflow:hidden; border:1px solid rgba(255,255,255,0.1); display:flex; align-items:center; position:relative;">
                <div style="width:${s.attempts > 0 ? perc : 0}%; height:100%; background:${s.attempts === 0 ? '#444' : (acc >= 0.9 ? '#4caf50' : acc >= 0.7 ? '#ff9800' : '#d32f2f')}; transition:width 0.8s;"></div>
                <span style="position:absolute; width:100%; text-align:center; font-size:0.7em; font-weight:bold; color:#fff;">${s.attempts > 0 ? perc + '%' : 'NESSUN DATO'}</span>
            </div>
        `;
        container.appendChild(row);
    });
};

window.toggleCoursePresentation = function() {
    const content = document.getElementById('courseTabPresentationContent');
    const btn = document.getElementById('btnTogglePresentation');
    if (!content || !btn) return;

    if (content.style.display === 'none') {
        content.style.display = 'block';
        btn.textContent = 'Nascondi ▲';
    } else {
        content.style.display = 'none';
        btn.textContent = 'Mostra ▼';
    }
};

/**
 * GESTIONE SESSIONE DI GIOCO (START / FINISH)
 */
window.finishCourseSession = function() {
    const p = window.courseData.progress;
    const session = window.courseData.current_day_session || {};
    const type = session.type || 'LONG';
    const isExtra = !!session.isExtra;

    // 1. CALCOLO ACCURATEZZA REALE DELLA SESSIONE CORRENTE
    let sessionAttempts = 0;
    let sessionCorrect = 0;
    let worstMap = {};

    if (window.matchDetailsArray && window.matchDetailsArray.length > 0) {
        window.matchDetailsArray.forEach(detail => {
            const real = detail.real || "";
            const typed = detail.typed || "";
            for (let i = 0; i < real.length; i++) {
                sessionAttempts++;
                if (real[i] === typed[i]) {
                    sessionCorrect++;
                } else {
                    worstMap[real[i]] = (worstMap[real[i]] || 0) + 1;
                }
            }
        });
    }

    const acc = sessionAttempts > 0 ? (sessionCorrect / sessionAttempts) : 1.0;
    const worstChars = Object.keys(worstMap).sort((a, b) => worstMap[b] - worstMap[a]);

    // 2. CALCOLO XP BASATO SULLA SESSIONE CORRENTE
    const xp = Math.round((type === 'WORK' ? 100 : type === 'LONG' ? 200 : 50) * acc);
    p.total_xp = (p.total_xp || 0) + xp;
    if (typeof window.addXP === 'function') window.addXP(xp, `Course ${type}`);
    if (type === 'Z2') p.last_z2_accuracy = acc;

    // 3. REGISTRAZIONE COMPLETAMENTO
    session.completed = true;
    const todayIdx = (new Date().getDay() + 6) % 7;
    const dayData = window.courseData.weekly_schedule ? window.courseData.weekly_schedule[todayIdx] : null;
    if (dayData) {
        const sess = dayData.sessions.find(s => s.type === type && !s.completed);
        if (sess) sess.completed = true;
    }

    // 4. DURATA E REGISTRAZIONE NELLA MEDIA LEZIONE (p.lesson_history)
    const elapsedSec = (session.total_seconds || 0) - (session.remaining_seconds || 0);
    const isValidExtra = isExtra && (elapsedSec >= 300 || session.total_seconds >= 300);

    if (!p.lesson_history) p.lesson_history = [];

    let extraNote = "";
    if (isExtra) {
        if (isValidExtra || sessionAttempts >= 20) {
            p.lesson_history.push(acc);
            extraNote = "\n\n✨ Allenamento Extra registrato! (Incide sulla media della lezione).";
        } else {
            extraNote = "\n\n⚠️ Sessione Extra troppo breve (< 5 min): XP assegnati ma non incide sulla media della lezione.";
        }
    } else {
        p.lesson_history.push(acc);
    }

    // MEDIA ATTUALE DELLA LEZIONE
    const currentLessonAvg = (p.lesson_history.length > 0)
        ? (p.lesson_history.reduce((a, b) => a + b, 0) / p.lesson_history.length)
        : acc;
    const avgPct = Math.round(currentLessonAvg * 100);

    let msg = "";

    // 5. IL VERDETTO (Promozione Automatica o Mantenimento)
    if (!isExtra && p.lesson_history.length >= 3) {
        if (avgPct >= 90 && p.current_lesson < window.KOCH_SEQUENCE.length) {
            // PROMOZIONE
            p.current_lesson++;
            p.lesson_history = []; // Reset per la nuova lezione
            msg = `\n\n🚀 PROMOSSO ALLA LEZIONE ${p.current_lesson}!\nMedia lezione: ${avgPct}% (>=90%).\nNUOVO CARATTERE SBLOCCATO: '${window.KOCH_SEQUENCE[p.current_lesson - 1]}'!`;
        } else if (type === 'LONG' && avgPct < 90) {
            // VERDETTO SETTIMANALE: Mantenimento per consolidamento
            msg = `\n\n📚 MANTENIMENTO LEZIONE ${p.current_lesson}.\nMedia lezione: ${avgPct}% (<90%). Continuiamo sulla Lezione ${p.current_lesson} per consolidare!`;
            p.lesson_history = [];
        }
    }

    // 6. GIORNI CONSECUTIVI E RIMOZIONE DI 1 RICHIAMO AD OGNI LEZIONE COMPLETATA
    const today = new Date().toISOString().split('T')[0];
    if (p.last_session_date) {
        const diff = Math.floor((new Date(today) - new Date(p.last_session_date)) / (1000 * 60 * 60 * 24));
        if (diff === 1) p.consecutive_days = (p.consecutive_days || 0) + 1;
        else if (diff > 1) p.consecutive_days = 1;
    } else {
        p.consecutive_days = 1;
    }

    if (p.reminders_count && p.reminders_count > 0) {
        p.reminders_count = Math.max(0, p.reminders_count - 1);
        if (typeof showToast === 'function') showToast("🧹 Richiamo rimosso per lezione completata!");
    }

    p.last_session_date = today;
    p.last_inactivity_check_date = today;
    window.courseData.current_day_session = null;
    window.saveCourseState();

    // Salva lo storico della sessione per la consultazione del Tutor e delle statistiche
    if (db && window.myId) {
        const histEntry = {
            date: firebase.database.ServerValue.TIMESTAMP,
            mode: 'course',
            sessionType: type,
            score: xp,
            wpm: currentWpm || 20,
            accuracy: Math.round(acc * 100),
            details: window.matchDetailsArray || []
        };
        db.ref(`users/${window.myId}/history`).push(histEntry);
        db.ref(`users/${window.myId}/course/history`).push(histEntry);
        db.ref(`courseActiveEnrollments/${window.myId}`).update({ roomCode: null });
    }

    // 7. MOSTRA RISULTATI E RESOCONTO
    const m = document.getElementById('courseResultsModal'),
          a = document.getElementById('courseResultsAccuracy'),
          ms = document.getElementById('courseResultsMessage'),
          f = document.getElementById('courseResultsFocus');

    if (m && a && ms && f) {
        a.textContent = `Accuratezza Sessione: ${Math.round(acc * 100)}%`;
        a.style.color = acc >= 0.9 ? '#4caf50' : acc >= 0.7 ? '#ff9800' : '#d32f2f';

        let avgStatus = "";
        if (avgPct >= 90) {
            avgStatus = `<div style="margin-top:8px; color:#4caf50; font-weight:bold; font-size:0.9em;">📊 Media Attuale Lezione ${p.current_lesson}: ${avgPct}% / 90% (In fascia promozione! 🚀)</div>`;
        } else {
            const missing = 90 - avgPct;
            avgStatus = `<div style="margin-top:8px; color:#ff9800; font-weight:bold; font-size:0.9em;">📊 Media Attuale Lezione ${p.current_lesson}: ${avgPct}% / 90% (Mancano +${missing}% per la promozione)</div>`;
        }

        ms.innerHTML = `"${window.getCourseDebriefing(acc, worstChars.slice(0, 3))}"${avgStatus}${extraNote ? '<div style="margin-top:6px; color:var(--link-color); font-size:0.85em;">' + extraNote + '</div>' : ''}${msg ? '<div style="margin-top:10px; color:var(--link-color); font-weight:bold;">' + msg + '</div>' : ''}`;
        f.textContent = worstChars.length > 0 ? "⚠️ Focus errore: " + worstChars.slice(0, 5).join(", ") : "Ottima sessione!";
        m.style.display = 'flex';
        const closeBtn = document.getElementById('btnCloseCourseResults');
        if (closeBtn) {
            closeBtn.onclick = () => {
                m.style.display = 'none';
                if (typeof window.showProfileScreen === 'function') window.showProfileScreen();
                if (typeof window.switchProfileTab === 'function') window.switchProfileTab('course');
            };
        }
    } else {
        alert(`Sessione completata! Accuratezza: ${Math.round(acc * 100)}% | Media Lezione: ${avgPct}%` + msg);
        if (typeof window.finishGame === 'function') window.finishGame();
    }
};

window.actualStartCourseGame = function() {
    if (!window.courseData) return;

    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

    // Se current_day_session e nullo, scaduto o di una data precedente, creiamo una nuova sessione valida!
    if (!window.courseData.current_day_session || window.courseData.current_day_session.date !== todayStr || window.courseData.current_day_session.remaining_seconds <= 0) {
        const dur = Math.max(5, parseInt(window.courseData.settings?.minutes_z2) || 5);
        window.courseData.current_day_session = {
            type: 'Z2',
            total_seconds: dur * 60,
            remaining_seconds: dur * 60,
            completed: false,
            date: todayStr,
            isExtra: true
        };
        if (typeof window.saveCourseState === 'function') window.saveCourseState();
    }

    const modal = document.getElementById('courseSessionModal');
    if (modal) modal.style.display = 'none';

    window.currentMode = 'course';
    window.isCourseMode = true;
    window.isSinglePlayer = true;
    window.gameRunning = true;
    window.currentWpm = parseInt(window.courseData.settings?.start_wpm) || 15;
    window.roomCode = "COURSE_" + window.myId;

    if (typeof stopAllMorseAudio === 'function') stopAllMorseAudio();
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    // 1. Avvio ISTANTANEO diretto senza dipendere dalle promesse di rete
    if (typeof window.startCourseSessionSequence === 'function') {
        window.startCourseSessionSequence();
    }

    // 2. Registrazione stanza per i Tutor su Firebase in sottofondo con heartbeat e onDisconnect
    if (db && window.myId) {
        const enrollRef = db.ref(`courseActiveEnrollments/${window.myId}`);
        enrollRef.update({
            roomCode: roomCode,
            lastActive: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
        enrollRef.child('roomCode').onDisconnect().remove();

        db.ref('rooms/' + roomCode).set({
            status: 'playing', type: 'single', mode: 'course', wpm: currentWpm, tone: 600,
            createdAt: firebase.database.ServerValue.TIMESTAMP, hostId: window.myId
        }).catch(() => {});
    }
};

/**
 * EVENT LISTENERS UI
 */
window.attachCourseUIListeners = function() {
    // Accordion / Toggle per tutti i pannelli
    const pairs = [
        { b: 'btnToggleTutorPanel', c: 'tutorPanelContent' },
        { b: 'btnTogglePresentation', c: 'coursePresentationContent' },
        { b: 'btnToggleCourseChat', c: 'courseChatContent' },
        { b: 'btnToggleCourseSettings', c: 'courseTabSettingsContent' },
        { b: 'btnToggleCourseHeatmap', c: 'courseTabHeatmapContent' },
        { b: 'btnToggleCoursePlan', c: 'courseTabWeeklyPlanContent' }
    ];
    pairs.forEach(p => {
        const btn = document.getElementById(p.b), cont = document.getElementById(p.c);
        if (btn && cont) btn.onclick = () => {
            const vis = cont.style.display === 'none';
            cont.style.display = vis ? (p.c.includes('Content') ? 'flex' : 'block') : 'none';
            btn.textContent = vis ? 'Nascondi' : 'Mostra';
        };
    });

    if (els.btnCloseAdvancedStats) els.btnCloseAdvancedStats.onclick = () => { if (els.courseAdvancedStatsPanel) els.courseAdvancedStatsPanel.style.display = 'none'; };

    // Salvataggio Impostazioni
    if (els.btnTabSavePlan) {
        els.btnTabSavePlan.onclick = () => {
            const z = parseInt(els.courseTabMinZ2.value) || 10;
            const newLesson = parseInt(els.courseTabLessonInput.value) || 2;

            if (window.courseData.progress.current_lesson !== newLesson) {
                window.courseData.progress.current_lesson = newLesson;
                window.courseData.progress.lesson_history = []; // Reset history for manually selected lesson
            }

            const notifToggle = document.getElementById('courseTabNotifToggle');
            const notifTimeSel = document.getElementById('courseTabNotifTimeSelect');
            window.courseData.elite_mode = els.courseTabEliteInput?.checked === true;
            window.courseData.settings = {
                ...window.courseData.settings,
                bot_notifications: notifToggle ? notifToggle.checked === true : false,
                bot_notif_time: notifTimeSel ? notifTimeSel.value : "09:00",
                days_per_week: els.courseTabDaysInput.value,
                start_wpm: els.courseTabWpmInput.value,
                farnsworth_wpm: els.courseTabFarnsworthInput.value,
                group_spacing: els.courseTabGroupSpacingInput.value,
                pause_interval: parseInt(els.courseTabPauseIntervalInput.value) || 60,
                pause_duration: parseInt(els.courseTabPauseDurationInput.value) || 10,
                minutes_z2: z,
                minutes_work: Math.round(z * 0.66),
                minutes_long: Math.round(z * 1.66)
            };
            window.generateWeeklySchedule();
            window.saveCourseState(); // Forza salvataggio immediato
            window.renderCourseTabView();
            showToast("Impostazioni salvate! 💾");
        };
    }

    if (els.btnTabResetCourse) {
        els.btnTabResetCourse.onclick = () => {
            const warn = currentLang === 'it'
                ? "⚠️ ATTENZIONE: Questa azione cancellerà DEFINITIVAMENTE il tuo piano di studi, la lezione attuale e tutti i progressi del corso.\n\nVuoi davvero procedere con la CANCELLAZIONE TOTALE?"
                : "⚠️ WARNING: This will PERMANENTLY DELETE your study plan, current lesson, and all course progress.\n\nDo you really want to proceed with TOTAL DELETION?";

            if (confirm(warn)) {
                window.updateGlobalEnrollmentRecord(false);
                window.courseData = window.getDefaultCourseData();
                window.saveCourseState();
                window.renderCourseTabView();
                showToast(currentLang === 'it' ? "Iscrizione Cancellata." : "Enrollment Deleted.");
            }
        };
    }
    if (els.btnTabExitTutor) els.btnTabExitTutor.onclick = () => { if (confirm("Rinunciare al ruolo TUTOR?")) { window.updateGlobalEnrollmentRecord(false); window.courseData = window.getDefaultCourseData(); window.saveCourseState(); window.renderCourseTabView(); showToast("Ruolo rimosso."); } };

    // Avvio Sessione
    if (els.btnTabStartCourseSession) {
        els.btnTabStartCourseSession.onclick = () => {
             const todayIdx = (new Date().getDay() + 6) % 7;
             const schedule = Array.isArray(window.courseData.weekly_schedule) ? window.courseData.weekly_schedule : [];
             const dayData = schedule[todayIdx] || null;
             let sess = dayData ? dayData.sessions.find(s => !s.completed && s.type !== 'REST') : null;
             let extra = false;
             if (!sess || (dayData && dayData.sessions.every(s => s.completed || s.type === 'REST'))) {
                 sess = { type: 'Z2', completed: false };
                 extra = true;
             }
             if (!extra && dayData.sessions.filter(s => !s.completed).length > 1) {
                 if (!confirm(`Iniziare sessione ${sess.elite ? "ELITE" : "STANDARD"}?`)) return;
             }
             let dur = (sess.type === 'Z2' ? window.courseData.settings.minutes_z2 : sess.type === 'WORK' ? window.courseData.settings.minutes_work : window.courseData.settings.minutes_long);
             if (extra) {
                 dur = Math.max(5, parseInt(dur) || 5); // Almeno 5 minuti per Extra
             }
             window.courseData.current_day_session = {
                 type: sess.type,
                 total_seconds: dur * 60,
                 remaining_seconds: dur * 60,
                 completed: false,
                 date: new Date().toISOString().split('T')[0],
                 isExtra: extra
             };
             window.saveCourseState();
             if (extra && els.btnTabStartCourseSession) els.btnTabStartCourseSession.textContent = "INIZIA EXTRA 🧪";
             if (typeof window.showCourseSessionModal === 'function') {
                 window.showCourseSessionModal(window.courseData.current_day_session, extra);
             } else {
                 window.actualStartCourseGame();
             }
        };
    }
    const btnPlayNowEl = document.getElementById('btnPlayCourseNow');
    if (btnPlayNowEl) {
        btnPlayNowEl.onclick = () => {
            const modal = document.getElementById('courseSessionModal');
            if (modal) modal.style.display = 'none';
            window.actualStartCourseGame();
        };
    }
};

/**
 * NOTIFICHE CHAT TUTOR (Badge)
 * Ascolta sia l'aula privata che il canale generale.
 */
window.initTutorCourseChatNotification = function() {
    if (!db || !window.myId) return;

    // Pulizia listener esistenti
    if (window.listeners) {
        if (window.listeners.aulaNotifRef) window.listeners.aulaNotifRef.off('child_added', window.listeners.aulaNotifCallback);
        if (window.listeners.globalNotifRef) window.listeners.globalNotifRef.off('child_added', window.listeners.globalNotifCallback);
    } else {
        window.listeners = {};
    }

    const isTutor = window.courseData && window.courseData.role === 'tutor';
    const tutorId = isTutor ? window.myId : (window.courseData?.tutor_id || null);

    // 1. Percorso Aula
    if (tutorId) {
        const aulaPath = `courseChats/${tutorId}`;
        const aulaRef = db.ref(aulaPath);
        let initAula = true;

        const aulaCallback = snap => {
            if (initAula) { initAula = false; return; }
            const m = snap.val(); if (!m || m.senderId === window.myId) return;
            if (typeof showToast === 'function') {
                showToast(`💬 Messaggio Aula da ${m.senderName || 'Studente'}: ${m.msg ? m.msg.substring(0, 30) : 'Nuovo messaggio'}`);
            }
            window.processCourseNotification('aula');
        };

        aulaRef.limitToLast(1).on('child_added', aulaCallback);
        window.listeners.aulaNotifRef = aulaRef;
        window.listeners.aulaNotifCallback = aulaCallback;
    }

    // 2. Percorso Generale
    const globalPath = 'courseChat';
    const globalRef = db.ref(globalPath);
    let initGlobal = true;

    const globalCallback = snap => {
        if (initGlobal) { initGlobal = false; return; }
        const m = snap.val(); if (!m || m.senderId === window.myId) return;
        if (typeof showToast === 'function') {
            showToast(`💬 Messaggio Chat Corso da ${m.senderName || 'Studente'}: ${m.msg ? m.msg.substring(0, 30) : 'Nuovo messaggio'}`);
        }
        window.processCourseNotification('global');
    };

    globalRef.limitToLast(1).on('child_added', globalCallback);
    window.listeners.globalNotifRef = globalRef;
    window.listeners.globalNotifCallback = globalCallback;
};

/**
 * Gestisce la logica di visualizzazione del badge in base a dove si trova l'utente
 */
window.processCourseNotification = function(source) {
    const area = document.getElementById('profileCourseArea');
    const isCourseVisible = (area && area.style.display === 'flex');
    const currentSubTab = window.courseChatMode; // 'aula' o 'global'

    // Se la sezione corso è chiusa, mostriamo sempre il badge sul bottone principale
    if (!isCourseVisible) {
        const b = document.getElementById('courseMessageBadge');
        if (b) b.style.display = 'flex';
        return;
    }

    // Se siamo già nella tab Corso, verifichiamo se il messaggio è per il sub-tab nascosto
    if (source !== currentSubTab) {
        // Mostriamo il badge sul bottone del sub-tab corrispondente
        const btnId = source === 'aula' ? 'btnCourseChatAula' : 'btnCourseChatGlobal';
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.style.position = 'relative';
            // Se non c'è già un pallino rosso, aggiungiamolo
            if (!btn.querySelector('.tab-dot')) {
                const dot = document.createElement('span');
                dot.className = 'tab-dot';
                dot.style.cssText = "position:absolute; top:-2px; right:-5px; width:8px; height:8px; background:#f44336; border-radius:50%; border:1px solid white;";
                btn.appendChild(dot);
            }
        }

        // Mostriamo comunque il badge sul bottone principale "Corso" in basso
        const b = document.getElementById('courseMessageBadge');
        if (b) b.style.display = 'flex';
    }
};

/**
 * NOTIFICHE REAL-TIME PER TUTOR QUANDO SI ISCRIVE UN NUOVO CORSISTA
 */
window.initTutorStudentNotification = function() {
    if (!db || !window.myId) return;
    const isTutor = window.courseData && window.courseData.role === 'tutor';
    if (!isTutor) return;

    if (window.listeners && window.listeners.tutorStudentNotifRef) {
        try { window.listeners.tutorStudentNotifRef.off('child_added', window.listeners.tutorStudentNotifCallback); } catch(e) {}
    } else if (!window.listeners) {
        window.listeners = {};
    }

    const enrollRef = db.ref('courseActiveEnrollments');
    const notifiedKey = `cwgame_notified_students_${window.myId}`;
    let notifiedSet = new Set(JSON.parse(localStorage.getItem(notifiedKey) || "[]"));

    const enrollCallback = async (snap) => {
        const uid = snap.key;
        if (!uid || uid === window.myId) return;

        // Se lo studente e gia stato notificato in passato a questo Tutor, ignoriamo
        if (notifiedSet.has(uid)) return;

        const val = snap.val() || {};
        const enrollTs = Number(val.ts || 0);
        const now = Date.now();

        // Notifichiamo SOLO SE l'iscrizione e avvenuta negli ultimi 60 secondi
        if (now - enrollTs > 60000) {
            notifiedSet.add(uid);
            localStorage.setItem(notifiedKey, JSON.stringify(Array.from(notifiedSet)));
            return;
        }

        try {
            const userSnap = await db.ref(`users/${uid}/course`).once('value');
            const cData = userSnap.val() || {};

            if (cData.tutor_id === window.myId) {
                notifiedSet.add(uid);
                localStorage.setItem(notifiedKey, JSON.stringify(Array.from(notifiedSet)));

                const studentName = val.name || cData.name || "Un corsista";
                if (typeof showToast === 'function') {
                    showToast(`🎓 NUOVO ISCRITTO IN AULA: ${studentName}!`);
                }
                if (typeof window.playBeep === 'function') {
                    window.playBeep(880, 0.1);
                    setTimeout(() => window.playBeep(1100, 0.15), 100);
                }
                if (typeof window.renderTutorPanel === 'function') {
                    window.renderTutorPanel();
                }
            }
        } catch(e) {
            console.warn("Tutor Student Notif Error:", e);
        }
    };

    enrollRef.limitToLast(5).on('child_added', enrollCallback);
    window.listeners.tutorStudentNotifRef = enrollRef;
    window.listeners.tutorStudentNotifCallback = enrollCallback;
};

window.hideCourseMessageBadge = function() {
    const b = document.getElementById('courseMessageBadge');
    if (b) b.style.display = 'none';
};

// Avvio listener iniziali
setTimeout(window.attachCourseUIListeners, 2000);
