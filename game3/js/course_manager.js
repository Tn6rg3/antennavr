// js/course_manager.js

window.KOCH_SEQUENCE = "KMRSUAPTLOWI.NJEF0YV,,G5/Q9ZH38B?427C1D6X".split("");

window.COURSE_TYPES = {
    Z2: { id: 'Z2', labelIt: 'Base (Z2)', labelEn: 'Base (Z2)', color: '#4caf50', weight: 0.3 },
    WORK: { id: 'WORK', labelIt: 'Lavoro (Nuovi)', labelEn: 'Work (New)', color: '#ff9800', weight: 0.2 },
    LONG: { id: 'LONG', labelIt: 'Lungo (Full)', labelEn: 'Long (Full)', color: '#9c27b0', weight: 0.5 }
};

window.COURSE_BRIEFING_PHRASES = {
    Z2: [
        "Sessione Base (Z2): focalizzati sulla fluidità di {chars}.",
        "Oggi l'obiettivo è il consolidamento dei caratteri {chars}.",
        "Allenamento di routine. Sintonizza l'orecchio su {chars}.",
        "Z2 in corso. I caratteri {chars} devono diventare istintivi.",
        "Costruiamo le fondamenta. Radar puntato su {chars}.",
        "Ritmo costante e orecchio rilassato per decodificare {chars}.",
        "Pratica quotidiana Z2. Caratteri: {chars}.",
        "Manteniamo caldi i riflessi su {chars}.",
        "Base Z2: nessun errore ammesso su {chars}.",
        "Riscaldamento Morse su {chars}. Let's go!",
        "Senza fretta ma senza sosta su {chars}.",
        "Solidità è la parola d'ordine per {chars}.",
        "Sessione di ossigenazione per il tuo orecchio: {chars}.",
        "Ripassiamo i fondamentali: {chars}.",
        "Z2: il ritmo del cuore batte per {chars}.",
        "Pensa al suono, non ai punti. Focus su {chars}.",
        "Base operativa attivata. Obiettivo: {chars}.",
        "Fluire con il Codice. Oggi: {chars}.",
        "Costruiamo la memoria muscolare per {chars}.",
        "Pura tecnica su {chars}. Concentrati.",
        "Z2: sintonizzati sulla frequenza di {chars}."
    ],
    WORK: [
        "Nuova sfida! Diamo il benvenuto ai caratteri {chars}.",
        "Oggi si lavora duro sui nuovi suoni: {chars}.",
        "Sessione WORK: massima allerta per intercettare {chars}.",
        "Dati in arrivo. I protagonisti del tuo studio oggi sono {chars}.",
        "Alziamo l'asticella. Vediamo come te la cavi con {chars}.",
        "Nuovo addestramento: i caratteri {chars} ti metteranno alla prova.",
        "Espandiamo la tua conoscenza di {chars}.",
        "Attacco frontale ai nuovi caratteri: {chars}.",
        "Sessione WORK: non mollare su {chars}.",
        "Nuovi suoni all'orizzonte! Ecco {chars}.",
        "Sblocchiamo il potenziale dei caratteri {chars}.",
        "Dacci dentro con {chars}. L'errore è parte del processo.",
        "Oggi si scrive la storia del tuo addestramento su {chars}.",
        "WORK: intensità massima per {chars}.",
        "Il metodo Koch ti sfida su {chars}.",
        "Ascolta con attenzione: {chars} stanno arrivando.",
        "Nuovi mattoni per la tua casa Morse: {chars}.",
        "Nessuna paura di {chars}. Dominazione totale.",
        "Allenamento intensivo: focus speciale su {chars}.",
        "Studia le pause e i suoni di {chars}.",
        "Il segreto è la ripetizione. Oggi: {chars}."
    ],
    LONG: [
        "Sessione LUNGA: resistenza e precisione su tutto il set {chars}.",
        "Oggi mettiamo alla prova tutto quello che sai su {chars}.",
        "Maratona Morse! Gestisci il flusso costante di {chars}.",
        "Nessun carattere escluso: {chars} in arrivo a velocità sostenuta.",
        "Dimostra la tua maestria su tutto l'alfabeto sbloccato: {chars}.",
        "Intercettazione totale in corso. Obiettivo: {chars}.",
        "Sfida di resistenza su {chars}.",
        "Il set completo {chars} metterà a dura prova il tuo orecchio.",
        "Maratona Morse: tieni il passo di {chars}.",
        "Sessione LUNGA: dove i veri operatori si vedono su {chars}.",
        "Non perdere un colpo su {chars}.",
        "Lungo raggio attivato. Radar sintonizzato su {chars}.",
        "Gestire la stanchezza con {chars} è l'obiettivo di oggi.",
        "Nessuno spazio per i dubbi su {chars}.",
        "Tutto quello che hai imparato finora: {chars}.",
        "Sessione Full-Set: {chars} in arrivo veloci.",
        "Mantieni la calma sotto il fuoco di {chars}.",
        "L'etere è affollato oggi: riconosci {chars}.",
        "Test di durata operativa su {chars}.",
        "Decodifica continua: non farti sfuggire {chars}.",
        "Sei pronto per il lungo viaggio tra i caratteri {chars}?"
    ],
    GENERIC: [
        "Briefing operativo: l'aria vibra per i caratteri {chars}.",
        "Pronto per l'invio? I target di oggi sono {chars}."
    ]
};

window.COURSE_DEBRIEFING_PHRASES = {
    EXCELLENT: [
        "Accuratezza chirurgica! Hai dominato {chars} senza esitazioni.",
        "Ottimo lavoro, operatore. Il tuo orecchio per {chars} è perfetto.",
        "Performance da manuale. Sei pronto per alzare la velocità!",
        "Zero sbavature. La tua padronanza di {chars} è impressionante.",
        "Missione compiuta con lode. Continua così!",
        "Riflessi pronti e zero errori. Sei una leggenda dell'etere.",
        "Eccezionale! Hai danzato tra {chars}.",
        "Maestria assoluta. {chars} non hanno segreti.",
        "Record di precisione! {chars} decodificati alla perfezione.",
        "Incredibile operatore. Sei il re di {chars}.",
        "Riflessi da Jedi su {chars}. Impressionante.",
        "Livello Elite raggiunto su {chars}. Continua così.",
        "Orecchio d'oro per {chars}. Velocità consigliata: +1!",
        "Performance perfetta. {chars} sono ormai istinto.",
        "Hai reso il Morse un'arte oggi con {chars}.",
        "Vittoria totale contro il silenzio. Brava gestione di {chars}.",
        "Nessun errore rilevato su {chars}. Sei una macchina!",
        "Top Player! {chars} sono stati intercettati con stile.",
        "Hai dominato ogni singolo bit di {chars}.",
        "Accuratezza 100%. {chars} sono tuoi schiavi.",
        "Sei sulla strada per la gloria Morse. Ottimo su {chars}."
    ],
    GOOD: [
        "Ben fatto, ma il carattere {chars} ha mostrato qualche incertezza.",
        "Dati ricevuti. Hai avuto piccoli intoppi su {chars}. Ripassali.",
        "Solidità operativa discreta. Focus per domani: {chars}.",
        "Buona media, ma occhio a non confondere i suoni di {chars}.",
        "XP guadagnati! Domani martelleremo di più su {chars}.",
        "Sessione positiva. Solo {chars} ti hanno fatto rallentare.",
        "Buona sessione, ma {chars} hanno avuto qualche incertezza.",
        "Stai crescendo! {chars} però richiedono un piccolo ripasso.",
        "Operativo e affidabile, tranne che su {chars}.",
        "Molto bene! Domani battiamo di più su {chars}.",
        "Hai perso qualche colpo su {chars}, ma la base è solida.",
        "Il radar è quasi pulito. Solo {chars} hanno creato disturbo.",
        "Punti bonus per la costanza! Occhio a {chars}.",
        "Ti stai avvicinando alla perfezione. Focus su {chars}.",
        "Bella prova! {chars} sono stati i tuoi ostacoli oggi.",
        "Dati ricevuti. Hai il controllo di {chars}, quasi.",
        "Buona media. Non farti fregare da {chars}.",
        "Stai costruendo i tuoi riflessi. {chars} sono quasi pronti.",
        "XP guadagnati! Hai superato la prova su {chars}.",
        "Solidità discreta. Le orecchie iniziano a capire {chars}.",
        "Non fermarti ora. {chars} sono il prossimo target."
    ],
    STRUGGLING: [
        "Sessione ostica. {chars} sono stati i tuoi punti deboli oggi.",
        "Analisi post-operazione: i caratteri {chars} richiedono più studio.",
        "Non abbatterti, operatore. {chars} saranno prioritari domani.",
        "Rilevate criticità su {chars}. Li riproporremo con più insistenza.",
        "L'addestramento serve a questo. Concentriamoci meglio su {chars}.",
        "Oggi {chars} ti hanno battuto. Domani sarà un'altra storia.",
        "Sessione difficile, ma {chars} saranno i tuoi maestri domani.",
        "Non mollare! {chars} sono ostici per tutti all'inizio.",
        "Cadere fa parte del volo. Domani ripartiamo da {chars}.",
        "Troppi errori su {chars}. Riduciamo i WPM e riproviamo?",
        "L'addestramento è una salita. {chars} sono la tua pendenza oggi.",
        "Focus totale necessario per domani: {chars}.",
        "Nessuno è nato imparato. Martelleremo su {chars} finché non cederanno.",
        "Rilevata stanchezza operativa su {chars}. Riposa e riprova.",
        "Analisi post-match: {chars} hanno vinto oggi. Ma non domani.",
        "Usa la heatmap per studiare {chars}. Torna più forte.",
        "Lezione imparata: {chars} hanno bisogno di più amore.",
        "Ritenta, sarai più fortunato (e preparato) su {chars}.",
        "Il Morse è pazienza. {chars} ti stanno insegnando questo.",
        "Nessuna resa su {chars}. La persistenza paga.",
        "Oggi è andata così. Domani {chars} saranno un ricordo."
    ]
};

window.COURSE_REMINDERS = [
    "Operatore, l'etere non aspetta! Hai saltato l'allenamento ieri. Non perdere il ritmo.",
    "Il tasto Morse sta prendendo polvere. Torna subito in postazione!",
    "La costanza è l'anima della telegrafia. Ieri ti sei assentato, non farlo più.",
    "Riceviamo segnali deboli... la tua memoria muscolare sta svanendo. Allenati ora!",
    "Attenzione: un giorno senza pratica è un passo indietro. Ti aspettiamo in aula.",
    "Soldato, il Codice Koch richiede disciplina! Ieri non ti sei presentato.",
    "Sintonizzati! Ieri la tua frequenza era muta. Riprendi l'esercizio.",
    "Non farti battere dalla pigrizia. Il Morse si impara giorno dopo giorno.",
    "Abbiamo notato la tua assenza. Il corso procede, non restare indietro!",
    "Ricorda: il genio è 1% talento e 99% esercizio. Torna a battere!",
    "S.O.S. - Il tuo addestramento è in pericolo! Riprendi subito gli allenamenti.",
    "Ieri il tuo manipolatore è rimasto muto. Recupera il tempo perduto.",
    "Le orecchie si arrugginiscono in fretta. Non saltare le sessioni!",
    "Un vero telegrafista non abbandona mai il campo. Ti abbiamo cercato ieri.",
    "Riprendi il filo... o meglio, il punto e la linea! Allenamento mancato ieri.",
    "Messaggio prioritario: la tua progressione è ferma. Torna operativo.",
    "La velocità si conquista con la fatica quotidiana. Ieri hai riposato troppo.",
    "Non lasciare che i nuovi caratteri vincano. Torna a studiare!",
    "La Radio-Aula è aperta. Ieri il tuo banco era vuoto. Non mancare oggi.",
    "Ultimo avviso prima del declino: riprendi l'allenamento e salva il tuo piano."
];

window.getCourseBriefing = function(typeId, chars) {
    const pool = window.COURSE_BRIEFING_PHRASES[typeId] || window.COURSE_BRIEFING_PHRASES.GENERIC;
    const p = pool[Math.floor(Math.random() * pool.length)];
    return p.replace('{chars}', chars).replace('{type}', typeId);
};

window.getCourseDebriefing = function(accuracy, worstChars) {
    let pool = window.COURSE_DEBRIEFING_PHRASES.GOOD;
    if (accuracy >= 0.95) pool = window.COURSE_DEBRIEFING_PHRASES.EXCELLENT;
    else if (accuracy < 0.8) pool = window.COURSE_DEBRIEFING_PHRASES.STRUGGLING;

    const p = pool[Math.floor(Math.random() * pool.length)];
    const charStr = worstChars.length > 0 ? worstChars.join(", ") : "tutti i caratteri";
    return p.replace('{chars}', charStr);
};

window.firebaseEscape = function(key) {
    if (!key) return key;
    return key.toString()
        .replace(/\./g, '_dot_')
        .replace(/\//g, '_slash_')
        .replace(/#/g, '_hash_')
        .replace(/\$/g, '_dollar_')
        .replace(/\[/g, '_lbrac_')
        .replace(/\]/g, '_rbrac_')
        .replace(/\?/g, '_ques_');
};

window.firebaseUnescape = function(key) {
    if (!key) return key;
    return key.toString()
        .replace(/_dot_/g, '.')
        .replace(/_slash_/g, '/')
        .replace(/_hash_/g, '#')
        .replace(/_dollar_/g, '$')
        .replace(/_lbrac_/g, '[')
        .replace(/_rbrac_/g, ']')
        .replace(/_ques_/g, '?');
};

window.initCourseManager = function() {
    console.log("Course: Initializing...");

    if (!myId || !db) {
        console.warn("Course Init: Missing Auth or DB, retrying in 500ms...");
        setTimeout(window.initCourseManager, 500);
        return;
    }

    // Iniziamo subito l'ascolto degli iscritti globali
    window.listenToCourseEnrollment();

    window.loadCourseState().then(() => {
        console.log("Course: State loaded, rendering view...");
        window.renderCourseTabView();
        window.checkWeeklyReview();
        window.checkCourseInactivity();
        window.checkCourseStartupNotification();
    });
};

window.checkCourseInactivity = function() {
    if (!window.courseData) return;

    // Se l'utente è stato espulso in background (mentre era offline o durante la verifica del tutor)
    if (window.courseData.active_plan === false && window.courseData.expelled_reason) {
        const reason = window.courseData.expelled_reason;
        alert("⛔ SEI STATO ESPULSO DAL CORSO PER INATTIVITÀ.\n\nMotivo: " + reason + "\n\nIl tuo piano di studi è stato revocato.");
        window.updateGlobalEnrollmentRecord(false);
        window.courseData = window.getDefaultCourseData();
        window.saveCourseState();
        if (typeof window.renderCourseTabView === 'function') window.renderCourseTabView();
        return;
    }

    if (window.courseData.active_plan !== true) return;

    const isExpelled = window.checkStudentAutomaticExpulsion(window.myId, window.courseData);
    if (isExpelled) {
        alert("⛔ SEI STATO ESPULSO DAL CORSO PER INATTIVITÀ.\n\nMotivo: Accumulati 3 richiami per lezioni saltate (3/3).\n\nIl tuo piano di studi è stato revocato.");
        window.updateGlobalEnrollmentRecord(false);
        window.courseData = window.getDefaultCourseData();
        window.saveCourseState();
        if (typeof window.renderCourseTabView === 'function') window.renderCourseTabView();
    }
};

window.checkStudentAutomaticExpulsion = function(uid, cData) {
    if (!uid || !cData || cData.active_plan !== true || !db) return false;

    // Se l'utente è un Tutor, non viene soggetto ad espulsione come corsista
    if (cData.role === 'tutor') return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    const lastCheckStr = cData.progress && cData.progress.last_inactivity_check_date;
    const lastSessionStr = cData.progress && cData.progress.last_session_date;
    const enrollStr = cData.enrollment_date;

    // Se l'utente ha svolto la lezione oggi o ieri, non c'è alcuna inattività!
    if (lastSessionStr === todayStr) {
        if (lastCheckStr !== todayStr) {
            db.ref("users/" + uid + "/course/progress").update({ last_inactivity_check_date: todayStr }).catch(() => {});
            if (cData.progress) cData.progress.last_inactivity_check_date = todayStr;
        }
        return false;
    }

    const refDateStr = lastSessionStr || enrollStr || lastCheckStr;
    if (!refDateStr) return false;

    const refDate = new Date(refDateStr);
    refDate.setHours(0, 0, 0, 0);

    // Periodo di grazia iniziale: almeno 3 giorni pieni di tolleranza dopo l'iscrizione o l'ultima sessione
    const daysDiff = Math.floor((today - refDate) / (1000 * 60 * 60 * 24));
    if (daysDiff <= 3) {
        if (lastCheckStr !== todayStr) {
            db.ref("users/" + uid + "/course/progress").update({ last_inactivity_check_date: todayStr }).catch(() => {});
            if (cData.progress) cData.progress.last_inactivity_check_date = todayStr;
        }
        return false;
    }

    // Conteggio effettivo dei soli giorni lavorativi (escludendo i giorni REST)
    let missedTrainingDays = 0;
    let tempDate = new Date(refDate);
    tempDate.setDate(tempDate.getDate() + 1);

    while (tempDate < today) {
        const dayIdx = (tempDate.getDay() + 6) % 7; // Converti Dom=0 a Lun=0
        const dayData = cData.weekly_schedule ? cData.weekly_schedule[dayIdx] : null;
        if (dayData && dayData.sessions && dayData.sessions.some(s => s.type !== 'REST')) {
            missedTrainingDays++;
        }
        tempDate.setDate(tempDate.getDate() + 1);
    }

    // 1 richiamo ogni 3 giorni lavorativi consecutivi saltati (3 giorni = 1 richiamo, 6 giorni = 2 richiami, 9 giorni = 3 richiami)
    const calculatedReminders = Math.min(3, Math.floor(missedTrainingDays / 3));
    const baseReminders = (cData.progress && cData.progress.reminders_count) || 0;

    if (calculatedReminders > baseReminders) {
        const currentReminders = calculatedReminders;

        if (currentReminders >= 3) {
            console.log("Course: Auto-expelling inactive student " + uid + " (Reminders: " + currentReminders + ")");
            db.ref("users/" + uid + "/course").update({
                active_plan: false,
                "progress/reminders_count": 3,
                "progress/last_inactivity_check_date": todayStr,
                expelled_reason: "Accumulati 3 richiami per prolungata inattività e lezioni saltate (3/3)"
            });
            db.ref("courseActiveEnrollments/" + uid).remove();
            return true;
        } else {
            db.ref("users/" + uid + "/course/progress").update({
                reminders_count: currentReminders,
                last_inactivity_check_date: todayStr
            });
            if (cData.progress) {
                cData.progress.reminders_count = currentReminders;
                cData.progress.last_inactivity_check_date = todayStr;
            }
        }
    } else {
        db.ref("users/" + uid + "/course/progress").update({
            last_inactivity_check_date: todayStr
        });
        if (cData.progress) cData.progress.last_inactivity_check_date = todayStr;
    }

    return false;
};

window.showCourseReminderModal = function(count, message) {
    const modal = document.getElementById('courseReminderModal');
    const countTxt = document.getElementById('courseReminderCount');
    const msgP = document.getElementById('courseReminderText');

    if (modal && countTxt && msgP) {
        countTxt.textContent = `Richiamo ${count} di 3`;
        msgP.textContent = message;
        modal.style.display = 'flex';
    }
};

window.loadCourseState = function() {
    if (!myId || !db) return Promise.resolve();

    return new Promise(resolve => {
        let isFirstLoad = true;
        db.ref(`users/${myId}/course`).off('value');
        db.ref(`users/${myId}/course`).on('value', snap => {
            let data = snap.val();
            if (data) {
                if (data.active_plan === "true") data.active_plan = true;
                if (data.active_plan === "false") data.active_plan = false;

                // FIX: Se c'è una sessione in corso gestita localmente dal timer, preserviamo i secondi rimanenti
                // per evitare che sincronizzazioni esterne di Firebase facciano "saltare" il tempo.
                if (courseSessionTimer && window.courseData && window.courseData.current_day_session && data.current_day_session) {
                    data.current_day_session.remaining_seconds = window.courseData.current_day_session.remaining_seconds;
                }

                window.courseData = data;
            } else {
                window.courseData = window.getDefaultCourseData();
            }

            if (window.courseData.active_plan === true) {
                window.updateGlobalEnrollmentRecord(true);
                // NOTIFICHE: Sempre attive in background se il piano è attivo
                if (typeof window.initTutorCourseChatNotification === 'function') {
                    window.initTutorCourseChatNotification();
                }
                // RENDER: Solo se la scheda è effettivamente aperta
                if (els.courseTabActiveView && els.courseTabActiveView.offsetParent !== null) {
                    window.renderCourseTabView();
                }
            }
            if (isFirstLoad) {
                isFirstLoad = false;
                resolve();
            }
        }, (error) => {
            console.error("Course Manager: Error syncing course state:", error);
            if (isFirstLoad) resolve();
        });
    });
};

window.getDefaultCourseData = function() {
    return {
        active_plan: false,
        elite_mode: false,
        role: 'corsista',
        tutor_id: null,
        enrollment_date: "",
        settings: {
            days_per_week: 3,
            start_wpm: 15,
            farnsworth_wpm: 12,
            group_spacing: "3.0",
            pause_interval: 60,
            pause_duration: 10,
            minutes_z2: 10,
            minutes_work: 7,
            minutes_long: 17
        },
        progress: {
            current_lesson: 2,
            weekly_completed_days: 0,
            last_session_date: "",
            last_inactivity_check: "",
            reminders_count: 0,
            consecutive_days: 0,
            total_xp: 0,
            char_stats: {},
            char_stats_by_type: { Z2: {}, WORK: {}, LONG: {} },
            last_z2_accuracy: 1.0
        },
        current_day_session: null
    };
};

window.saveCourseState = function() {
    if (!myId || !db || !window.courseData) return;
    db.ref(`users/${myId}/course`).set(window.courseData);
};

window.updateGlobalEnrollmentRecord = function(isActive) {
    if (!myId || !db) return;
    const activeRef = db.ref('courseActiveEnrollments/' + myId);

    if (isActive) {
        activeRef.once('value', snap => {
            const updateData = { name: myName, role: window.courseData?.role || 'corsista', ts: firebase.database.ServerValue.TIMESTAMP };
            if (!snap.exists()) {
                activeRef.set(updateData);
            } else {
                activeRef.update({ name: myName, role: window.courseData?.role || 'corsista' });
            }
        });
    } else {
        activeRef.once('value', snap => {
            if (snap.exists()) activeRef.remove();
        });
    }
};

window.generateWeeklySchedule = function() {
    if (!window.courseData || !window.courseData.settings) return;
    const daysPerWeek = parseInt(window.courseData.settings.days_per_week);
    const isElite = window.courseData.elite_mode === true;

    let isSoftStart = false;
    if (window.courseData.enrollment_date) {
        const enrollDate = new Date(window.courseData.enrollment_date);
        const today = new Date();
        if (enrollDate.getDay() !== 1) {
            const enrollMonday = new Date(enrollDate);
            const day = enrollMonday.getDay();
            const diff = enrollMonday.getDate() - day + (day === 0 ? -6 : 1);
            enrollMonday.setDate(diff);
            enrollMonday.setHours(0,0,0,0);
            const currentMonday = new Date(today);
            const cDay = currentMonday.getDay();
            const cDiff = currentMonday.getDate() - cDay + (cDay === 0 ? -6 : 1);
            currentMonday.setDate(cDiff);
            currentMonday.setHours(0,0,0,0);
            if (currentMonday.getTime() === enrollMonday.getTime()) {
                isSoftStart = true;
                console.log("Course: Soft Start active for this week (Z2 only).");
            }
        }
    }

    let schedule = Array(7).fill(null).map(() => ({ sessions: [{ type: 'REST', completed: false }] }));
    let workDays = [];
    if (daysPerWeek === 1) workDays = [6];
    else {
        const step = 7 / daysPerWeek;
        for (let i=0; i<daysPerWeek; i++) workDays.push(Math.floor(i * step));
    }

    workDays.forEach((dayIdx, i) => {
        let type = isSoftStart ? 'Z2' : 'WORK';
        if (!isSoftStart) {
            if (i === workDays.length - 1) type = 'LONG';
            else if (i % 2 === 0) type = 'Z2';
        }
        let sessions = [{ type: type, completed: false }];
        if (isElite) sessions.push({ type: 'Z2', completed: false, elite: true });
        schedule[dayIdx] = { sessions: sessions };
    });

    window.courseData.weekly_schedule = schedule;
    window.saveCourseState();
};

window.generateAdaptiveGroup = function() {
    if (!window.courseData) return "ERROR";
    const currentLesson = window.courseData.progress.current_lesson;
    const activeChars = window.KOCH_SEQUENCE.slice(0, currentLesson);
    const sessionType = window.courseData.current_day_session?.type || 'LONG';

    if (sessionType === 'Z2') {
        let group = "";
        for(let i=0; i<5; i++) group += activeChars[Math.floor(Math.random() * activeChars.length)];
        return group;
    }

    const stats = window.courseData.progress.char_stats || {};
    let weights = activeChars.map(char => {
        const dbChar = window.firebaseEscape(char);
        const charStat = stats[dbChar] || { attempts: 0, errors: 0 };
        let weight = 1.0;
        if (charStat.attempts > 5) {
            const errorRate = charStat.errors / charStat.attempts;
            weight += errorRate * 5;
        }
        return { char, weight };
    });

    if (sessionType === 'WORK') {
        const lastChar = activeChars[activeChars.length - 1];
        const lastWeight = weights.find(w => w.char === lastChar);
        if (lastWeight) lastWeight.weight *= 3;
    }

    let group = "";
    for (let i = 0; i < 5; i++) {
        let currentWeights = [...weights];
        let found = false;
        while (currentWeights.length > 0) {
            let totalWeight = currentWeights.reduce((acc, w) => acc + w.weight, 0);
            let random = Math.random() * totalWeight;
            let selectedIdx = -1;
            for (let j = 0; j < currentWeights.length; j++) {
                random -= currentWeights[j].weight;
                if (random <= 0) { selectedIdx = j; break; }
            }
            if (selectedIdx === -1) selectedIdx = currentWeights.length - 1;
            const selected = currentWeights[selectedIdx];
            const count = group.split(selected.char).length - 1;
            if (count < 3) {
                group += selected.char;
                found = true;
                break;
            } else {
                currentWeights.splice(selectedIdx, 1);
            }
        }
        if (!found) group += activeChars[Math.floor(Math.random() * activeChars.length)];
    }
    return group;
};

window.preGenerateCourseGroups = function() {
    if (!window.courseData || !window.courseData.current_day_session) return;
    const session = window.courseData.current_day_session;
    const farnsworth = parseInt(window.courseData.settings.farnsworth_wpm) || 12;
    const spacing = parseFloat(window.courseData.settings.group_spacing) || 3.0;
    const estimatedSecPerGroup = (60 / farnsworth) + (spacing * 2);
    const numGroups = Math.ceil((session.total_seconds / estimatedSecPerGroup) * 1.5);
    gameWords = [];
    for (let i = 0; i < numGroups; i++) {
        gameWords.push(window.generateAdaptiveGroup());
    }
    requestedWordCount = gameWords.length;
};

window.startCourseSessionSequence = function() {
    isCourseMode = true;
    window.isCourseMode = true;
    window.showScreen('gameArea');
    if (els.permanentGameInput) {
        els.permanentGameInput.value = "";
        els.permanentGameInput.disabled = false;
        setTimeout(() => els.permanentGameInput.focus(), 500);
    }
    if (els.tableBody) els.tableBody.innerHTML = "";
    if (els.scoreDisplay) els.scoreDisplay.textContent = "Sessione Corso";
    if (courseSessionTimer) { clearInterval(courseSessionTimer); courseSessionTimer = null; }

    window.courseSessionTotalSec = window.courseData.current_day_session.total_seconds;
    window.courseSessionPauseDuration = parseInt(window.courseData.settings.pause_duration) || 0;
    window.courseSessionPauseInterval = parseInt(window.courseData.settings.pause_interval) || 60;
    window.courseSessionNextPauseTs = Date.now() + (window.courseSessionPauseInterval * 1000);
    window.courseIsPaused = false;
    window.coursePausePending = false;

    window.preGenerateCourseGroups();
    wordIndex = 0;
    window.courseTimeIsUp = false;
    window.updateCourseTimerUI();
    courseSessionTimer = setInterval(() => {
        if (!gameRunning || !window.courseData.current_day_session) return;
        if (window.courseIsPaused || document.hidden) return;

        // Garantiamo che il timer scenda solo se maggiore di zero
        if (window.courseData.current_day_session.remaining_seconds > 0) {
            window.courseData.current_day_session.remaining_seconds--;
            window.updateCourseTimerUI();

            // Heartbeat ogni 5 secondi per notificare la presenza attiva ai Tutor
            if (window.courseData.current_day_session.remaining_seconds % 5 === 0 && db && window.myId) {
                db.ref(`courseActiveEnrollments/${window.myId}`).update({
                    roomCode: roomCode,
                    lastActive: firebase.database.ServerValue.TIMESTAMP
                }).catch(() => {});
            }
        }

        if (window.courseSessionPauseDuration > 0 && Date.now() >= window.courseSessionNextPauseTs) {
            window.coursePausePending = true;
        }

        if (window.courseData.current_day_session.remaining_seconds <= 0) {
            clearInterval(courseSessionTimer);
            courseSessionTimer = null;
            window.courseTimeIsUp = true;
            showToast(currentLang === 'it' ? "Tempo scaduto! Finisci l'ultima parola." : "Time's up! Finish the last word.");
        }
    }, 1000);

    setTimeout(() => { if (gameRunning) window.playNextCourseGroup(); }, 800);
};

window.triggerCoursePause = function() {
    if (typeof stopAllMorseAudio === 'function') stopAllMorseAudio();
    window.courseIsPaused = true;
    inputActive = false;
    if (els.permanentGameInput) {
        els.permanentGameInput.value = "";
        els.permanentGameInput.placeholder = "PAUSA CAFFÈ...";
        els.permanentGameInput.disabled = true;
    }
    let timeLeft = window.courseSessionPauseDuration;
    const updatePauseUI = () => {
        if (els.scoreDisplay) els.scoreDisplay.innerHTML = `<span style="color:#ff9800; font-weight:bold; animation: pulse 1s infinite;">☕ PAUSA: ${timeLeft}s</span>`;
    };
    updatePauseUI();
    if (coursePauseInterval) clearInterval(coursePauseInterval);
    coursePauseInterval = setInterval(() => {
        if (!gameRunning || !isCourseMode) {
            clearInterval(coursePauseInterval);
            coursePauseInterval = null;
            return;
        }
        timeLeft--;
        if (timeLeft <= 0) {
            clearInterval(coursePauseInterval);
            coursePauseInterval = null;
            window.courseIsPaused = false;
            window.courseSessionNextPauseTs = Date.now() + (window.courseSessionPauseInterval * 1000);
            if (els.scoreDisplay) els.scoreDisplay.textContent = "Sessione Corso";
            if (els.permanentGameInput) {
                els.permanentGameInput.disabled = false;
                els.permanentGameInput.placeholder = "Digita qui...";
                els.permanentGameInput.focus();
            }
            inputActive = true;
            if (gameRunning) window.playNextCourseGroup();
        } else {
            updatePauseUI();
        }
    }, 1000);
};

window.updateCourseTimerUI = function() {
    if (!window.courseData.current_day_session || !els.wpmDisplay) return;
    const s = Math.max(0, window.courseData.current_day_session.remaining_seconds);
    const min = Math.floor(s / 60);
    const sec = s % 60;
    let displayWpm = window.calculateDynamicCourseWpm();
    els.wpmDisplay.textContent = `⏱️ ${min}:${sec.toString().padStart(2, '0')} | WPM: ${displayWpm}`;
};

window.calculateDynamicCourseWpm = function() {
    if (!window.courseData || !window.courseData.current_day_session) return currentWpm;
    const session = window.courseData.current_day_session;
    const baseWpm = parseInt(window.courseData.settings.start_wpm);
    const lastAccuracy = window.courseData.progress.last_z2_accuracy || 0;
    if (session.type === 'Z2') return baseWpm;
    const calculateBonus = (acc) => {
        if (acc >= 1.0) return 3;
        if (acc >= 0.9) return 2;
        if (acc >= 0.8) return 1;
        return 0;
    };
    if (session.type === 'WORK') return baseWpm + calculateBonus(lastAccuracy);
    if (session.type === 'LONG') {
        const total = session.total_seconds;
        const elapsed = total - session.remaining_seconds;
        if (elapsed < total / 3) return baseWpm;
        if (elapsed < (2 * total) / 3) return baseWpm + calculateBonus(lastAccuracy);
        return baseWpm;
    }
    return baseWpm;
};

window.playNextCourseGroup = function() {
    if (!gameRunning || !isCourseMode) return;

    // Se il tempo è scaduto, non iniziamo nuovi gruppi (es. dopo una pausa o fine parola)
    if (window.courseTimeIsUp) {
        console.log("Course: Time is up, ignoring next group request.");
        return;
    }

    if (window.coursePausePending) {
        window.coursePausePending = false;
        window.triggerCoursePause();
        return;
    }
    let group = gameWords[wordIndex];
    if (!group) {
        group = window.generateAdaptiveGroup();
        gameWords[wordIndex] = group;
        requestedWordCount = gameWords.length;
    }
    inputActive = true;
    const charWpm = window.calculateDynamicCourseWpm();
    const farnsworthWpm = parseInt(window.courseData.settings.farnsworth_wpm);
    const groupSpacingMult = parseFloat(window.courseData.settings.group_spacing || 2.0);
    window.charSpaceWpm = farnsworthWpm;
    window.wordSpaceMult = groupSpacingMult;
    currentWpm = charWpm;
    if (typeof playMorseAudio === 'function') {
        setTimeout(() => { if (gameRunning && isCourseMode) playMorseAudio(group, charWpm); }, 300);
    }
    if (roomCode) {
        db.ref(`rooms/${roomCode}/liveAudio`).set({
            word: group,
            wpm: charWpm,
            ts: Date.now(),
            wordId: wordIndex
        });
    }
    lastWordStartTime = Date.now();
};

window.getWeekNumber = function(d) {
    if (!d) d = new Date();
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${weekNo < 10 ? '0' + weekNo : weekNo}`;
};

window.checkWeeklyReview = function() {
    if (!window.courseData || !window.courseData.active_plan) return;
    const now = new Date();
    const lastReview = window.courseData.progress.last_weekly_review || "";
    const currentWeek = window.getWeekNumber(now);
    if (lastReview !== currentWeek && window.courseData.weekly_schedule) {
        const completedCount = window.courseData.weekly_schedule.filter(day => {
            return day.sessions.every(s => s.completed || s.type === 'REST');
        }).length;
        if (completedCount === 7) {
            if (confirm("Settimana completata con successo! 🏆\nVuoi aumentare il volume di allenamento (minuti) del 10% per la prossima settimana?")) {
                window.courseData.settings.minutes_z2 = Math.round(window.courseData.settings.minutes_z2 * 1.1);
                window.courseData.settings.minutes_work = Math.round(window.courseData.settings.minutes_work * 1.1);
                window.courseData.settings.minutes_long = Math.round(window.courseData.settings.minutes_long * 1.1);
            }
        }
        window.courseData.progress.last_weekly_review = currentWeek;
        window.generateWeeklySchedule();
    }
};

window.lastGlobalInactivityCheck = 0;

window.checkAllInactiveStudents = function() {
    if (!db || !window.myId) return;

    // OTTIMIZZAZIONE MASSIVA BANDA: Il controllo inattività degli studenti viene eseguito SOLO dagli Admin o Tutor!
    const isTutorOrAdmin = window.isAdmin || (window.courseData && window.courseData.role === 'tutor');
    if (!isTutorOrAdmin) return;

    const now = Date.now();
    // Eseguiamo il controllo globale al massimo una volta ogni 10 minuti
    if (now - window.lastGlobalInactivityCheck < 600000) return;
    window.lastGlobalInactivityCheck = now;

    db.ref('courseActiveEnrollments').once('value').then(snap => {
        const enrollments = snap.val() || {};
        const uids = Object.keys(enrollments);

        uids.forEach(async (uid) => {
            try {
                const userSnap = await db.ref(`users/${uid}/course`).once('value');
                const cData = userSnap.val();
                if (cData && typeof window.checkStudentAutomaticExpulsion === 'function') {
                    window.checkStudentAutomaticExpulsion(uid, cData);
                }
            } catch (e) {
                console.error("Course: Error checking global inactivity for " + uid, e);
            }
        });
    });
};

window.listenToCourseEnrollment = function() {
    if (!db) return;
    db.ref('appConfig/courseEnrollmentCount').once('value', snap => {
        const studentCount = snap.exists() ? Number(snap.val()) : 0;
        const badge = document.getElementById('courseEnrollmentBadgeGlobal');
        if (badge) {
            badge.textContent = studentCount;
            if (studentCount > 0) {
                badge.style.display = 'flex';
                badge.classList.add('badge-active');
            } else {
                badge.style.display = 'none';
                badge.classList.remove('badge-active');
            }
        }
    }).catch(() => {});
};

window.checkAndResetCourseDailySession = function() {
    if (!window.courseData) return;
    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];

    // Se esiste una sessione memorizzata ma appartiene ad una data precedente, resettala!
    if (window.courseData.current_day_session && window.courseData.current_day_session.date !== todayStr) {
        console.log("Course: Resetting old course session from date", window.courseData.current_day_session.date);
        window.courseData.current_day_session = null;
        window.saveCourseState();
    }
};

window.sendCourseBotNotificationReminder = async function() {
    if (!window.courseData || !window.courseData.settings?.bot_notifications || !db || !window.myId) return;

    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
    if (window.courseData.progress?.last_bot_notif_date === todayStr) return;

    const todayIdx = (new Date().getDay() + 6) % 7;
    const schedule = Array.isArray(window.courseData.weekly_schedule) ? window.courseData.weekly_schedule : [];
    const dayData = schedule[todayIdx] || null;
    const hasTrainingToday = dayData && dayData.sessions.some(s => !s.completed && s.type !== 'REST');

    if (hasTrainingToday) {
        if (!window.courseData.progress) window.courseData.progress = {};
        window.courseData.progress.last_bot_notif_date = todayStr;
        window.saveCourseState();

        let serverUrl = window.VALIDATION_SERVER_URL;
        if (!serverUrl && typeof window.getValidationServerUrlAsync === 'function') {
            serverUrl = await window.getValidationServerUrlAsync();
        }
        if (!serverUrl) return;

        const msgText = encodeURIComponent(`📻 CORSO MORSE KOCH:\n\nOggi è il tuo giorno di allenamento! Apri l'app per svolgere la tua sessione del giorno e mantenere i tuoi progressi! 🚀`);
        Promise.all([
            fetch(`${serverUrl}?action=notify&targetId=${window.myId}&text=${msgText}`),
            fetch(`${serverUrl}?action=send_push_notification&userId=${window.myId}&message=${msgText}`),
            fetch(`${serverUrl}?action=notify_course&targetId=${window.myId}&text=${msgText}`)
        ]).catch(() => {});
        console.log("Course: Sent Telegram Bot notification reminder for training day!");
    }
};

window.testCourseBotNotification = async function() {
    if (!window.myId) return alert("⚠️ Identificativo utente non trovato.");

    let serverUrl = window.VALIDATION_SERVER_URL;
    if (!serverUrl && typeof window.getValidationServerUrlAsync === 'function') {
        serverUrl = await window.getValidationServerUrlAsync();
    }
    if (!serverUrl && db) {
        try {
            const snap = await db.ref('appConfig/validation_server_url').once('value');
            if (snap.exists() && snap.val()) serverUrl = snap.val().trim();
        } catch(e) {}
    }

    if (!serverUrl || !serverUrl.startsWith('http')) {
        return alert("⚠️ L'URL dello Script per le notifiche (validation_server_url) non è ancora caricato da Firebase. Riprova tra un istante!");
    }

    const msgText = encodeURIComponent("📻 TEST NOTIFICA CORSO MORSE: La notifica Bot funziona correttamente! 🚀");
    if (typeof showToast === 'function') showToast("Invio notifica di test al Bot Telegram...");

    try {
        await Promise.all([
            fetch(`${serverUrl}?action=notify&targetId=${window.myId}&text=${msgText}`),
            fetch(`${serverUrl}?action=send_push_notification&userId=${window.myId}&message=${msgText}`)
        ]);
        alert("🤖 Notifica di Test Inviata al Bot Telegram!\n\nSe non ricevi il messaggio in chat Telegram, assicurati di aver aperto ed avviato il Bot (@cwappgame_bot) cliccando su Avvia almeno una volta.");
    } catch(e) {
        alert("Errore invio notifica: " + e.message);
    }
};

window.checkCourseStartupNotification = function() {
    if (!window.courseData || window.courseData.active_plan !== true) return;
    if (window.courseData.role === 'tutor') return;

    window.checkAndResetCourseDailySession();
    if (typeof window.sendCourseBotNotificationReminder === 'function') {
        window.sendCourseBotNotificationReminder();
    }

    const todayStr = (typeof window.getLocalDateString === 'function') ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const dayData = window.courseData.weekly_schedule ? window.courseData.weekly_schedule[todayIdx] : null;
    let session = dayData ? dayData.sessions.find(s => !s.completed && s.type !== 'REST') : null;

    if (session) {
        if (window.courseData.current_day_session && (window.courseData.current_day_session.isExtra || courseSessionTimer)) {
            window.showCourseSessionModal(session, !!window.courseData.current_day_session.isExtra);
            return;
        }

        if (!window.courseData.current_day_session || window.courseData.current_day_session.type !== session.type || window.courseData.current_day_session.date !== todayStr) {
            let duration = 15;
            if (session.type === 'Z2') duration = parseInt(window.courseData.settings?.minutes_z2) || 10;
            else if (session.type === 'WORK') duration = parseInt(window.courseData.settings?.minutes_work) || 7;
            else if (session.type === 'LONG') duration = parseInt(window.courseData.settings?.minutes_long) || 17;
            window.courseData.current_day_session = {
                type: session.type, total_seconds: duration * 60,
                remaining_seconds: duration * 60, completed: false,
                date: todayStr
            };
            window.saveCourseState();
        }
        window.showCourseSessionModal(session, false);
    }
};

window.showCourseSessionModal = function(session, isExtra = false) {
    const modal = document.getElementById('courseSessionModal');
    const text = document.getElementById('courseModalText');
    const warmupCont = document.getElementById('courseModalWarmupContainer');

    if (modal && text) {
        const currentLesson = window.courseData.progress.current_lesson;
        const activeChars = window.KOCH_SEQUENCE.slice(0, currentLesson);
        const newChars = (currentLesson <= 2) ? activeChars : activeChars.slice(-2);
        const charStr = activeChars.join(", ");

        if (isExtra) {
            text.innerHTML = `🏆 <b>Allenamento Extra 🧪</b><br><br>Vuoi svolgere una sessione di allenamento aggiuntiva sui caratteri sbloccati?<br><br>
            <div style="background:rgba(33, 150, 243, 0.1); padding:8px 10px; border-radius:6px; border-left:3px solid var(--link-color); font-size:0.85em; text-align:left;">
                💡 <b>Nota:</b> Affinché la sessione Extra incida sulla tua <b>media della lezione</b> per alzare la percentuale di correttezza, deve durare <b>almeno 5 minuti</b>!
            </div>`;
        } else {
            const typeCfg = window.COURSE_TYPES[session.type];
            const typeLabel = currentLang === 'it' ? typeCfg.labelIt : typeCfg.labelEn;
            const briefing = window.getCourseBriefing(session.type, charStr);
            text.innerHTML = `Oggi il tuo piano prevede una sessione di <b>${typeLabel}</b>.<br><br>`;
            const bDiv = document.createElement('div');
            bDiv.style.cssText = "background:var(--sec-bg-color); padding:10px; border-radius:8px; border-left:4px solid var(--link-color); font-style:italic; font-size:0.9em; text-align:left;";
            bDiv.textContent = `"${briefing}"`;
            text.appendChild(bDiv);
        }
        if (warmupCont) {
            warmupCont.style.display = 'block';
            window.populateCourseWarmup(newChars);
        }
        modal.style.display = 'flex';
    }
};

window.declineCourseSession = function() {
    const modal = document.getElementById('courseSessionModal');
    if (modal) modal.style.display = 'none';

    // Rimuoviamo la sessione temporanea dallo stato globale per evitare conflitti con altre modalità
    if (window.courseData) {
        window.courseData.current_day_session = null;
        console.log("Course Manager: Session declined and cleared.");
    }
};

window.populateCourseWarmup = function(chars) {
    const container = document.getElementById('courseModalWarmup');
    if (!container) return;
    container.innerHTML = '';
    chars.forEach(char => {
        const btn = document.createElement('button');
        btn.style.cssText = "width:50px; height:50px; padding:0; display:flex; align-items:center; justify-content:center; font-size:1.4em; font-weight:bold; background:rgba(255,255,255,0.1); border:2px solid var(--link-color); color:var(--link-color); border-radius:12px; cursor:pointer; box-shadow: 0 0 10px rgba(0,0,0,0.2);";
        btn.textContent = char;
        btn.onclick = (e) => {
            e.stopPropagation();
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            if (typeof stopAllMorseAudio === 'function') stopAllMorseAudio();
            const wpm = parseInt(window.courseData?.settings?.start_wpm) || 20;
            if (typeof playMorseAudio === 'function') playMorseAudio(char, wpm, true);
        };
        container.appendChild(btn);
    });
};
