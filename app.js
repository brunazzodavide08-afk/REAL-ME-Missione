const ADMIN_PIN = "63747384527338";
const STORAGE_KEY = "realme_lavori_in_corso_records_v1";
const PLAYERS_KEY = "realme_lavori_in_corso_players_v1";

let soundEnabled = true;
let audioCtx = null;

function playTone(freq = 520, duration = 0.08) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function showToast(text) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  container.appendChild(el);
  playTone(620, 0.08);
  setTimeout(() => el.remove(), 3000);
}

const STEPS = [
  { key: "reg", short: "1. Accesso", label: "Registrazione", mins: "10 min" },
  { key: "m1", short: "2. Notifiche", label: "Cantiere Notifiche", mins: "10 min" },
  { key: "m2", short: "3. Commenti", label: "Collaudo Commenti", mins: "15 min" },
  { key: "m3", short: "4. Profilo", label: "Il Progetto Nascosto", mins: "15 min" },
  { key: "m4", short: "5. Sfida", label: "Sfida di Gruppo", mins: "15 min" },
  { key: "m5", short: "6. Muro", label: "Muro Finale", mins: "10 min" }
];

const state = {
  screen: "reg", // reg | m1 | m2 | m3 | m4 | m5 | end | admin
  previousScreen: "reg",
  participantName: "",
  m1SelectedTools: [],
  m1Reaction: "",
  m2Index: 0,
  m2Answers: [],
  m3Clues: 0,
  m3Reflection: "",
  m4TeamNote: "",
  m5Answers: ["", "", ""]
};

const TOOLS_LIST = [
  "Ascolto gli altri",
  "Faccio ridere il gruppo",
  "Non mollo subito",
  "Aiuto chi è in difficoltà",
  "Ho buone idee",
  "Mi accorgo dei dettagli",
  "So chiedere scusa",
  "Porto calma quando c'è caos"
];

const M2_SCENARIOS = [
  {
    context: "Verifica a scuola: un errore di distrazione all'ultimo minuto.",
    comment: "@compagno: «Era la parte più facile, come hai fatto a sbagliarla?»",
    options: [
      "«Ha ragione, sono proprio scarso» (chiudo il quaderno)",
      "«Mi ha fregato la fretta, la prossima volta ricontrollo prima»",
      "«Un errore singolo non cancella tutto quello che so fare»"
    ]
  },
  {
    context: "Partita / attività di gruppo: qualcosa non va come speravi.",
    comment: "@gruppo_chat: «Peccato quel finale, però hai lottato fino alla fine.»",
    options: [
      "Resto fissato solo sull'errore finale",
      "Riconosco sia l'errore che l'impegno messo fino in fondo"
    ]
  },
  {
    context: "Una foto o un messaggio in chat viene ignorato per un'ora.",
    comment: "Silenzio nella chat del gruppo...",
    options: [
      "Penso subito: «Non interesso a nessuno»",
      "Ricordo che ognuno ha la sua giornata e non dipende dal mio valore"
    ]
  }
];

const M3_CLUES = [
  { from: "Capocantiere (Compagno)", text: "Quando il gruppo si blocca, è quello che propone sempre una strada nuova." },
  { from: "Tecnico (Amico)", text: "Si preoccupa che nessuno resti indietro durante i lavori di squadra." },
  { from: "Supervisore (Famiglia)", text: "È severissimo con se stesso, ma con gli altri è sempre generoso." }
];

function loadPlayers() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYERS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch (_) {
    return [];
  }
}

function savePlayers(list) {
  localStorage.setItem(PLAYERS_KEY, JSON.stringify(list));
}

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch (_) {
    return [];
  }
}

function saveCurrentRecord() {
  const records = loadRecords();
  const entry = {
    name: state.participantName,
    completedAt: new Date().toLocaleString("it-IT"),
    m1Tools: state.m1SelectedTools,
    m1Reaction: state.m1Reaction,
    m2Answers: state.m2Answers,
    m3Reflection: state.m3Reflection,
    m4TeamNote: state.m4TeamNote,
    m5Answers: state.m5Answers
  };
  records.push(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

const viewEl = document.getElementById("app-view");
const progressEl = document.getElementById("progress-fill");
const labelsEl = document.getElementById("stepper-labels");
const badgeEl = document.getElementById("participant-badge");

function renderStepper() {
  labelsEl.innerHTML = STEPS.map(
    (s) => `<span class="${state.screen === s.key ? "active" : ""}">${s.short}</span>`
  ).join("");

  const pct = { reg: 10, m1: 25, m2: 45, m3: 65, m4: 82, m5: 94, end: 100, admin: 100 };
  progressEl.style.width = `${pct[state.screen] ?? 0}%`;
  badgeEl.textContent = state.participantName
    ? `Operatore: ${state.participantName}`
    : "Operatore: da selezionare";
}

function render() {
  renderStepper();

  if (state.screen === "reg") {
    const players = loadPlayers();

    viewEl.innerHTML = `
      <span class="pill">Fase 1 di 6 • Registrazione</span>
      <span class="timer-box">⏱ 10 min</span>
      <h1>Seleziona il tuo vero nome</h1>
      <p class="lead">
        Benvenuto in <strong>LAVORI IN CORSO – REAL ME</strong> (durata complessiva: 1 ora e 15 minuti).
        Tocca il pulsante con il tuo <strong>vero nome</strong> per iniziare.
      </p>
      ${
        players.length === 0
          ? `<div class="feedback-box">
               L'elenco dei giocatori non è ancora stato inserito. Chiedi a un animatore di aggiungerlo nella sezione <strong>Animatori</strong>.
             </div>`
          : `<div class="player-pick-grid">
               ${players
                 .map((p) => {
                   const active = state.participantName === p;
                   return `<button type="button" class="player-pick-btn ${active ? "selected" : ""}" data-player="${p}">${p}</button>`;
                 })
                 .join("")}
             </div>`
      }
      <div id="reg-error" class="error-text"></div>
      <button id="reg-submit" class="primary-btn" type="button" ${state.participantName ? "" : "disabled"}>
        Entra nel cantiere
      </button>
    `;

    viewEl.querySelectorAll("[data-player]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.participantName = btn.dataset.player;
        render();
      });
    });

    const submitBtn = document.getElementById("reg-submit");
    if (submitBtn) {
      submitBtn.addEventListener("click", () => {
        if (!state.participantName) {
          document.getElementById("reg-error").textContent = "Seleziona prima il tuo nome dall'elenco.";
          return;
        }
        state.screen = "m1";
        showToast(`Benvenuto/a in cantiere, ${state.participantName}!`);
        render();
      });
    }
    return;
  }

  if (state.screen === "m1") {
    viewEl.innerHTML = `
      <span class="pill">Fase 2 di 6 • Cantiere Notifiche</span>
      <span class="timer-box">⏱ 10 min</span>
      <h2>La tua cassetta degli attrezzi</h2>
      <p>Seleziona <strong>almeno 2 qualità</strong> che gli altri vedono in te, anche se tu a volte le dai per scontate:</p>
      <div class="checklist-grid">
        ${TOOLS_LIST.map((t) => {
          const sel = state.m1SelectedTools.includes(t);
          return `<button type="button" class="chip-btn ${sel ? "selected" : ""}" data-tool="${t}">${t}</button>`;
        }).join("")}
      </div>
      <p>Quando qualcuno ti fa un complimento sincero, qual è la tua prima reazione?</p>
      <textarea id="m1-react" class="reflect-input" placeholder="Scrivi qui la tua risposta...">${state.m1Reaction}</textarea>
      <button id="next-m1" class="primary-btn" type="button" ${state.m1SelectedTools.length < 2 ? "disabled" : ""}>
        Procedi al Collaudo Commenti
      </button>
    `;

    viewEl.querySelectorAll("[data-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tool = btn.dataset.tool;
        if (state.m1SelectedTools.includes(tool)) {
          state.m1SelectedTools = state.m1SelectedTools.filter((x) => x !== tool);
        } else {
          state.m1SelectedTools.push(tool);
        }
        state.m1Reaction = document.getElementById("m1-react").value;
        render();
      });
    });

    document.getElementById("next-m1").addEventListener("click", () => {
      state.m1Reaction = document.getElementById("m1-react").value.trim() || "(nessuna nota)";
      state.screen = "m2";
      state.m2Index = 0;
      showToast("Fase 3: Collaudo Commenti");
      render();
    });
    return;
  }

  if (state.screen === "m2") {
    const sc = M2_SCENARIOS[state.m2Index];
    const currentAns = state.m2Answers[state.m2Index] || "";
    const isLast = state.m2Index === M2_SCENARIOS.length - 1;

    viewEl.innerHTML = `
      <span class="pill">Fase 3 di 6 • Collaudo Commenti (${state.m2Index + 1}/${M2_SCENARIOS.length})</span>
      <span class="timer-box">⏱ 15 min</span>
      <h2>Reggere il peso delle parole</h2>
      <p class="lead">${sc.context}</p>
      <div class="card-row">
        <strong>Messaggio ricevuto</strong>
        <span>${sc.comment}</span>
      </div>
      <div class="option-grid">
        ${sc.options
          .map(
            (opt) => `
          <button type="button" class="option-btn ${currentAns === opt ? "selected" : ""}" data-opt="${opt}">
            ${opt}
          </button>`
          )
          .join("")}
      </div>
      <button id="next-m2" class="primary-btn" type="button" ${currentAns ? "" : "disabled"}>
        ${isLast ? "Vai al Progetto Nascosto" : "Prossimo collaudo"}
      </button>
    `;

    viewEl.querySelectorAll("[data-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.m2Answers[state.m2Index] = btn.dataset.opt;
        render();
      });
    });

    document.getElementById("next-m2").addEventListener("click", () => {
      if (!isLast) {
        state.m2Index += 1;
      } else {
        state.screen = "m3";
        showToast("Fase 4: Il Progetto Nascosto");
      }
      render();
    });
    return;
  }

  if (state.screen === "m3") {
    const visible = M3_CLUES.slice(0, state.m3Clues);
    const done = state.m3Clues >= M3_CLUES.length;

    viewEl.innerHTML = `
      <span class="pill">Fase 4 di 6 • Il Progetto Nascosto</span>
      <span class="timer-box">⏱ 15 min</span>
      <h2>Oltre la facciata</h2>
      <div class="card-row">
        <strong>Scheda di @cantiere_13 (scritta da solo/a)</strong>
        <span>«Sono in ritardo su tutto • Faccio errori stupidi • Non sono abbastanza.»</span>
      </div>
      <div class="feed">
        ${visible
          .map(
            (c) => `
          <div class="card-row" style="border-left-color: var(--teal);">
            <strong>${c.from}</strong>
            <span>${c.text}</span>
          </div>`
          )
          .join("")}
      </div>
      ${
        !done
          ? `<button id="clue-btn" class="primary-btn" type="button" style="margin-bottom:10px;">
               Apri rapporto dal campo (${state.m3Clues + 1}/${M3_CLUES.length})
             </button>`
          : `<p style="margin-top:8px;">Cosa ti colpisce di più nella differenza tra come si vede @cantiere_13 e come lo vedono gli altri?</p>
             <textarea id="m3-refl" class="reflect-input" placeholder="Scrivi qui il tuo pensiero...">${state.m3Reflection}</textarea>`
      }
      <button id="next-m3" class="primary-btn" type="button" ${done ? "" : "disabled"}>
        Vai alla Sfida di Gruppo
      </button>
    `;

    const clueBtn = document.getElementById("clue-btn");
    if (clueBtn) {
      clueBtn.addEventListener("click", () => {
        state.m3Clues += 1;
        render();
      });
    }

    document.getElementById("next-m3").addEventListener("click", () => {
      const ta = document.getElementById("m3-refl");
      state.m3Reflection = ta ? ta.value.trim() || "(nessuna nota)" : "";
      state.screen = "m4";
      showToast("Fase 5: Sfida di Gruppo");
      render();
    });
    return;
  }

  if (state.screen === "m4") {
    viewEl.innerHTML = `
      <span class="pill">Fase 5 di 6 • Sfida di Gruppo</span>
      <span class="timer-box">⏱ 15 min</span>
      <h2>Pausa cantiere: confronto dal vivo</h2>
      <p class="lead">
        Fermatevi un momento con il vostro gruppo e con gli animatori: raccontate a voce una volta in cui un amico
        o un adulto vi ha fatto notare un pregio che voi non vedevate.
      </p>
      <p>Riassumi qui in una frase ciò che ti ha colpito di più del confronto:</p>
      <textarea id="m4-note" class="reflect-input" placeholder="Una parola o una frase emersa nel gruppo...">${state.m4TeamNote}</textarea>
      <button id="next-m4" class="primary-btn" type="button">Vai al Muro Finale</button>
    `;

    document.getElementById("next-m4").addEventListener("click", () => {
      state.m4TeamNote = document.getElementById("m4-note").value.trim() || "(nessuna nota)";
      state.screen = "m5";
      showToast("Fase 6: Muro delle Riflessioni");
      render();
    });
    return;
  }

  if (state.screen === "m5") {
    viewEl.innerHTML = `
      <span class="pill">Fase 6 di 6 • Muro Finale</span>
      <span class="timer-box">⏱ 10 min</span>
      <h2>REAL ME – Il tuo progetto in costruzione</h2>
      <p>Ultimi tre passi prima di chiudere il cantiere di oggi:</p>
      <label style="display:block; font-size:0.88rem; font-weight:700; margin-bottom:5px;">
        1. Un "difetto" su cui oggi sono troppo severo con me stesso:
      </label>
      <textarea id="m5-0" class="reflect-input">${state.m5Answers[0]}</textarea>
      <label style="display:block; font-size:0.88rem; font-weight:700; margin-bottom:5px;">
        2. Una parte di me che è davvero "in costruzione" ma sta crescendo bene:
      </label>
      <textarea id="m5-1" class="reflect-input">${state.m5Answers[1]}</textarea>
      <label style="display:block; font-size:0.88rem; font-weight:700; margin-bottom:5px;">
        3. Una frase gentile che vorrei portarmi a casa da questo incontro:
      </label>
      <textarea id="m5-2" class="reflect-input">${state.m5Answers[2]}</textarea>
      <button id="finish-btn" class="primary-btn" type="button">Chiudi e salva la missione</button>
    `;

    document.getElementById("finish-btn").addEventListener("click", () => {
      state.m5Answers = [
        document.getElementById("m5-0").value.trim() || "(nessuna nota)",
        document.getElementById("m5-1").value.trim() || "(nessuna nota)",
        document.getElementById("m5-2").value.trim() || "(nessuna nota)"
      ];
      saveCurrentRecord();
      state.screen = "end";
      showToast("Risposte salvate nell'area animatori.");
      render();
    });
    return;
  }

  if (state.screen === "end") {
    viewEl.innerHTML = `
      <span class="pill">Cantiere completato • 1h 15m</span>
      <h2>Grazie, ${state.participantName}</h2>
      <p>Hai completato tutte le fasi del percorso <strong>LAVORI IN CORSO – REAL ME</strong>.</p>
      <div class="final-quote">
        «Non sei soltanto quello che pensi di essere. Sei anche tutto quello che ancora non riesci a vedere di te.»
      </div>
      <div class="feedback-box">
        Ora potete riconsegnare il dispositivo o ascoltare la chiusura degli animatori.
      </div>
    `;
    return;
  }

  if (state.screen === "admin") {
    const players = loadPlayers();
    const records = loadRecords();

    viewEl.innerHTML = `
      <span class="pill">Area Animatori</span>
      <h2>Gestione Giocatori (${players.length})</h2>
      <p>Inserisci i veri nomi dei partecipanti (anche più nomi separati da virgola o a capo). I ragazzi dovranno solo cliccare sul proprio nome all'inizio.</p>
      <textarea
        id="new-players-input"
        class="reflect-input"
        placeholder="Es. Marco Rossi, Giulia Bianchi&#10;Luca Verdi"
      ></textarea>
      <button id="add-players-btn" class="primary-btn small" type="button">+ Aggiungi all'elenco</button>

      <div class="admin-list">
        ${
          players.length === 0
            ? `<span style="color:var(--muted); font-size:0.86rem;">Nessun giocatore inserito.</span>`
            : players
                .map(
                  (p) => `
                <span class="admin-chip">
                  ${p}
                  <button type="button" data-remove-player="${p}" title="Rimuovi">✕</button>
                </span>`
                )
                .join("")
        }
      </div>

      <hr class="divider" />

      <h2>Risposte dei partecipanti (${records.length})</h2>
      <p>Elenco delle schede completate su questo browser (ordinate dalla più recente):</p>
      ${
        records.length === 0
          ? `<div class="feedback-box">Nessuna risposta registrata al momento su questo dispositivo.</div>`
          : [...records]
              .reverse()
              .map(
                (r) => `
              <div class="record-card">
                <h4>${r.name} • <span style="color:var(--muted); font-weight:400;">${r.completedAt}</span></h4>
                <div><strong>Qualità scelte:</strong> ${r.m1Tools.join(", ")}</div>
                <div><strong>Reazione ai complimenti:</strong> ${r.m1Reaction}</div>
                <div><strong>Scelte commenti:</strong> ${r.m2Answers.join(" | ")}</div>
                <div><strong>Riflessione profilo nascosto:</strong> ${r.m3Reflection}</div>
                <div><strong>Confronto di gruppo:</strong> ${r.m4TeamNote}</div>
                <div><strong>Muro finale:</strong> (1) ${r.m5Answers[0]} — (2) ${r.m5Answers[1]} — (3) ${r.m5Answers[2]}</div>
              </div>`
              )
              .join("")
      }
      <button id="back-from-admin" class="primary-btn" type="button" style="margin-top:12px;">Torna al gioco</button>
    `;

    document.getElementById("add-players-btn").addEventListener("click", () => {
      const rawText = document.getElementById("new-players-input").value;
      const incoming = rawText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (incoming.length === 0) return;

      const current = loadPlayers();
      const merged = [...current];
      incoming.forEach((name) => {
        if (!merged.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
          merged.push(name);
        }
      });
      savePlayers(merged);
      showToast(`Aggiunti ${incoming.length} nome/i all'elenco.`);
      render();
    });

    viewEl.querySelectorAll("[data-remove-player]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.removePlayer;
        const updated = loadPlayers().filter((p) => p !== target);
        savePlayers(updated);
        if (state.participantName === target) state.participantName = "";
        render();
      });
    });

    document.getElementById("back-from-admin").addEventListener("click", () => {
      state.screen = state.previousScreen;
      render();
    });
  }
}

document.getElementById("sound-toggle").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊 Audio ON" : "🔇 Audio OFF";
});

const pinModal = document.getElementById("pin-modal");
const pinInput = document.getElementById("pin-input");
const pinError = document.getElementById("pin-error");

document.getElementById("admin-btn").addEventListener("click", () => {
  pinInput.value = "";
  pinError.textContent = "";
  pinModal.classList.remove("hidden");
  pinInput.focus();
});

document.getElementById("pin-cancel").addEventListener("click", () => {
  pinModal.classList.add("hidden");
});

document.getElementById("pin-submit").addEventListener("click", () => {
  if (pinInput.value.trim()
