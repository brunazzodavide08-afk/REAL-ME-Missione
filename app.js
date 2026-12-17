// Suoni leggeri tramite Web Audio API (nessun file esterno richiesto)
let soundEnabled = true;
let audioCtx = null;

function playTone(freq = 580, duration = 0.11, type = "sine") {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {
    // Ignora se il browser blocca l'audio prima dell'interazione
  }
}

function showToast(text) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  container.appendChild(el);
  playTone(660, 0.09);
  setTimeout(() => el.remove(), 3200);
}

const MISSIONS = [
  { short: "1. Notifiche", title: "Centro notifiche" },
  { short: "2. Commenti", title: "Commenti sotto pressione" },
  { short: "3. Profilo", title: "Il profilo nascosto" },
  { short: "4. REAL ME", title: "La missione finale – REAL ME" }
];

const state = {
  screen: "intro", // "intro" | "m1" | "m2" | "m3" | "m4" | "end"
  m1Choice: null,
  m2Index: 0,
  m2Choice: null,
  m2Log: [],
  m3CluesRevealed: 0,
  m4Answers: ["", "", ""]
};

const M2_SCENARIOS = [
  {
    context: "Verifica di matematica: hai fatto un errore banale proprio all'ultimo esercizio.",
    comment: "@leo_2013: «Dai, era facilissimo, come hai fatto a sbagliarlo?»",
    options: [
      {
        label: "Rispondi sulla difensiva o ti chiudi pensando di non essere portato",
        feedback: "È normale sentirsi punti sul vivo. I commenti che puntano il dito spesso fanno sembrare un errore singolo una condanna."
      },
      {
        label: "Noti che il commento è ironico e ti ricordi che un errore non cancella l'impegno",
        feedback: "Riconoscere il tono di un commento ti aiuta a non assorbirlo come verità assoluta."
      },
      {
        label: "Scrivi: «Mi ha fregato la fretta, lo rifaccio per capire dove ho sbagliato»",
        feedback: "Trasformare la critica in un passo concreto riduce il peso delle parole degli altri."
      }
    ]
  },
  {
    context: "Partita del torneo: hai perso un punto decisivo nel finale.",
    comment: "@squadra_chat: «Peccato quel finale, ma senza di te non arrivavamo nemmeno lì.»",
    options: [
      {
        label: "Ti fermi solo sul punto perso e ignori il resto della frase",
        feedback: "Il cervello spesso mette una lente d'ingrandimento sull'errore e sfoca i complimenti."
      },
      {
        label: "Accogli anche la parte positiva: hai giocato fino alla fine con la squadra",
        feedback: "Una sconfitta in un momento non cancella tutto il percorso fatto insieme."
      }
    ]
  },
  {
    context: "In gruppo c'è stato un malinteso e non ti hanno invitato subito a un'uscita.",
    comment: "@samu: «Scusa, pensavamo fossi impegnato, ci sei per il prossimo giro?»",
    options: [
      {
        label: "Pensi: «Lo dicono solo per gentilezza, non mi vogliono davvero»",
        feedback: "Quando siamo feriti, tendiamo a leggere il peggio anche dietro parole semplici."
      },
      {
        label: "Dici chiaramente come ti sei sentito e valuti se ti va di esserci",
        feedback: "Parlare con chiarezza aiuta a evitare film mentali che spesso sono più duri della realtà."
      }
    ]
  }
];

const M3_CLUES = [
  {
    from: "Compagno di banco",
    text: "Quando nessuno capisce la consegna, è sempre il primo a chiedere al prof di spiegarla meglio."
  },
  {
    from: "Allenatore / Amico",
    text: "Non molla mai quando qualcuno del gruppo è giù: prova sempre a strappare una battuta."
  },
  {
    from: "Famiglia",
    text: "A casa si arrabbia se non gli riesce qualcosa, ma poi ci riprova finché non funziona."
  }
];

const viewEl = document.getElementById("app-view");
const progressEl = document.getElementById("progress-fill");
const labelsEl = document.getElementById("stepper-labels");

function renderStepper() {
  labelsEl.innerHTML = MISSIONS.map((m, idx) => {
    const isActive =
      (state.screen === "m1" && idx === 0) ||
      (state.screen === "m2" && idx === 1) ||
      (state.screen === "m3" && idx === 2) ||
      ((state.screen === "m4" || state.screen === "end") && idx === 3);
    return `<span class="${isActive ? "active" : ""}">${m.short}</span>`;
  }).join("");

  const pctMap = { intro: 0, m1: 25, m2: 50, m3: 75, m4: 90, end: 100 };
  progressEl.style.width = `${pctMap[state.screen] ?? 0}%`;
}

function render() {
  renderStepper();
  playTone(520, 0.06);

  if (state.screen === "intro") {
    viewEl.innerHTML = `
      <span class="pill">2013 • Gioco interattivo • Senza punteggi</span>
      <h1>REAL ME – Missione: conoscersi</h1>
      <p class="lead">
        Un viaggio in 4 missioni tra notifiche, commenti e profili per scoprire quanto sei severo con te stesso
        e cosa vedono gli altri che tu magari non noti.
      </p>
      <p>
        Non ci sono risposte "giuste" per vincere o classifiche: serve solo curiosità e sincerità.
      </p>
      <button class="primary-btn" id="start-btn" type="button">Inizia la missione</button>
    `;
    document.getElementById("start-btn").addEventListener("click", () => {
      state.screen = "m1";
      showToast("Nuova notifica: Missione 1 sbloccata!");
      render();
    });
    return;
  }

  if (state.screen === "m1") {
    const choices = [
      "Mi viene facile notarle, le riconosco volentieri.",
      "Le noto, ma spesso le minimizzo («è normale»).",
      "Fatico a vederle: vedo prima i miei difetti."
    ];
    viewEl.innerHTML = `
      <span class="pill">Missione 1 di 4</span>
      <h2>Centro notifiche</h2>
      <p>Ti sono arrivate tre notifiche su come ti vedono gli altri:</p>
      <div class="social-feed">
        <div class="notif-card">
          <div class="avatar">M</div>
          <div class="notif-body">
            <strong>Marco • 2 min fa</strong>
            <span>«Quando c'è da dare una mano per organizzare, ci sei sempre.»</span>
          </div>
        </div>
        <div class="notif-card">
          <div class="avatar">S</div>
          <div class="notif-body">
            <strong>Sofia • 14 min fa</strong>
            <span>«Hai un'ottima memoria per i dettagli che gli altri dimenticano.»</span>
          </div>
        </div>
        <div class="notif-card">
          <div class="avatar">G</div>
          <div class="notif-body">
            <strong>Gruppo • Oggi</strong>
            <span>«Con te il clima si alleggerisce subito quando siamo tesi.»</span>
          </div>
        </div>
      </div>
      <p class="lead">Com'è per te leggere parole così su di te?</p>
      <div class="option-grid">
        ${choices
          .map(
            (c, i) => `
          <button class="option-btn ${state.m1Choice === i ? "selected" : ""}" data-m1="${i}" type="button">
            ${c}
          </button>`
          )
          .join("")}
      </div>
      ${
        state.m1Choice !== null
          ? `<div class="feedback-box">
               Spesso tendiamo a dare per scontate le nostre qualità o a metterle in secondo piano rispetto a ciò che ci riesce meno bene.
             </div>`
          : ""
      }
      <button class="primary-btn" id="next-m1" type="button" ${state.m1Choice === null ? "disabled" : ""}>
        Vai a Missione 2: Commenti sotto pressione
      </button>
    `;

    viewEl.querySelectorAll("[data-m1]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.m1Choice = Number(btn.dataset.m1);
        render();
      });
    });

    document.getElementById("next-m1").addEventListener("click", () => {
      state.screen = "m2";
      state.m2Index = 0;
      state.m2Choice = null;
      showToast("Missione 2: Commenti sotto pressione");
      render();
    });
    return;
  }

  if (state.screen === "m2") {
    const item = M2_SCENARIOS[state.m2Index];
    const picked = state.m2Choice !== null ? item.options[state.m2Choice] : null;
    const isLast = state.m2Index === M2_SCENARIOS.length - 1;

    viewEl.innerHTML = `
      <span class="pill">Missione 2 di 4 • Situazione ${state.m2Index + 1}/${M2_SCENARIOS.length}</span>
      <h2>Commenti sotto pressione</h2>
      <p class="lead">${item.context}</p>
      <div class="notif-card">
        <div class="avatar">💬</div>
        <div class="notif-body">
          <strong>Commento ricevuto</strong>
          <span>${item.comment}</span>
        </div>
      </div>
      <p style="margin-top:14px;">Quale reazione ti somiglia di più?</p>
      <div class="option-grid">
        ${item.options
          .map(
            (opt, idx) => `
          <button class="option-btn ${state.m2Choice === idx ? "selected" : ""}" data-m2="${idx}" type="button">
            ${opt.label}
          </button>`
          )
          .join("")}
      </div>
      ${picked ? `<div class="feedback-box">${picked.feedback}</div>` : ""}
      <button class="primary-btn" id="next-m2" type="button" ${picked ? "" : "disabled"}>
        ${isLast ? "Vai a Missione 3: Il profilo nascosto" : "Prossima situazione"}
      </button>
    `;

    viewEl.querySelectorAll("[data-m2]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.m2Choice = Number(btn.dataset.m2);
        render();
      });
    });

    document.getElementById("next-m2").addEventListener("click", () => {
      state.m2Log.push(picked.label);
      if (!isLast) {
        state.m2Index += 1;
        state.m2Choice = null;
      } else {
        state.screen = "m3";
        showToast("Missione 3: Il profilo nascosto");
      }
      render();
    });
    return;
  }

  if (state.screen === "m3") {
    const revealedClues = M3_CLUES.slice(0, state.m3CluesRevealed);
    const allRevealed = state.m3CluesRevealed >= M3_CLUES.length;

    viewEl.innerHTML = `
      <span class="pill">Missione 3 di 4</span>
      <h2>Il profilo nascosto</h2>
      <p>
        Hai trovato il profilo di <strong>@ombra_13</strong>. Nella sua bio ha scritto solo ciò che pensa non vada:
      </p>
      <div class="profile-box">
        <div class="profile-header">
          <div class="avatar">?</div>
          <div>
            <strong>@ombra_13</strong>
            <div style="font-size:0.82rem; color:var(--muted);">Bio: «SBAGLIO SPESSO • MI AGITO FACILMENTE • NON SPICCO»</div>
          </div>
        </div>
        <div class="tag-list">
          <span class="tag">Troppo distratto</span>
          <span class="tag">In ansia prima delle verifiche</span>
          <span class="tag">A volte troppo impulsivo</span>
        </div>
      </div>
      <p>Sblocca gli indizi lasciati da chi conosce <strong>@ombra_13</strong> nella vita reale:</p>
      <div class="social-feed">
        ${revealedClues
          .map(
            (cl) => `
          <div class="notif-card">
            <div class="avatar">✦</div>
            <div class="notif-body">
              <strong>${cl.from}</strong>
              <span>${cl.text}</span>
            </div>
          </div>`
          )
          .join("")}
      </div>
      ${
        !allRevealed
          ? `<button class="primary-btn" id="clue-btn" type="button" style="margin-bottom:10px;">
               Sblocca indizio (${state.m3CluesRevealed + 1}/${M3_CLUES.length})
             </button>`
          : `<div class="feedback-box">
               @ombra_13 si descriveva solo con i propri difetti, ma gli altri vedono anche coraggio, lealtà e voglia di fare.
             </div>`
      }
      <button class="primary-btn" id="next-m3" type="button" ${allRevealed ? "" : "disabled"}>
        Vai a Missione 4: REAL ME
      </button>
    `;

    const clueBtn = document.getElementById("clue-btn");
    if (clueBtn) {
      clueBtn.addEventListener("click", () => {
        state.m3CluesRevealed += 1;
        render();
      });
    }

    document.getElementById("next-m3").addEventListener("click", () => {
      state.screen = "m4";
      showToast("Ultima missione: REAL ME");
      render();
    });
    return;
  }

  if (state.screen === "m4") {
    const prompts = [
      "1. Quando faccio un errore, qual è la prima frase che mi dico dentro la testa?",
      "2. Qual è una cosa che so fare o che mi riesce bene, anche se non ci faccio caso?",
      "3. Se un amico si dicesse le stesse cose dure che a volte mi dico io, cosa gli risponderei?"
    ];

    viewEl.innerHTML = `
      <span class="pill">Missione 4 di 4</span>
      <h2>La missione finale – REAL ME</h2>
      <p>
        Non serve scrivere risposte lunghe: puoi anche solo abbozzare un pensiero per te (nulla viene salvato o inviato online).
      </p>
      ${prompts
        .map(
          (q, idx) => `
        <label style="display:block; font-size:0.9rem; font-weight:600; margin-bottom:6px; color:var(--text);">
          ${q}
        </label>
        <textarea class="reflect-input" data-q="${idx}" placeholder="Scrivi qui un tuo pensiero...">${state.m4Answers[idx]}</textarea>
      `
        )
        .join("")}
      <button class="primary-btn" id="finish-btn" type="button">Completa la missione</button>
    `;

    viewEl.querySelectorAll("[data-q]").forEach((ta) => {
      ta.addEventListener("input", () => {
        state.m4Answers[Number(ta.dataset.q)] = ta.value;
      });
    });

    document.getElementById("finish-btn").addEventListener("click", () => {
      state.screen = "end";
      showToast("Missione completata!");
      render();
    });
    return;
  }

  if (state.screen === "end") {
    viewEl.innerHTML = `
      <span class="pill">Missione completata</span>
      <h2>Il tuo spazio per guardarti con più gentilezza</h2>
      <p>
        Hai attraversato tutte e quattro le missioni. Ora avete uno spunto concreto per confrontarvi insieme,
        senza giudizi né gare.
      </p>
      <div class="final-quote">
        «Non sei soltanto quello che pensi di essere. Sei anche tutto quello che ancora non riesci a vedere di te.»
      </div>
      <div class="feedback-box">
        <strong>Spunto per il confronto di gruppo:</strong> qual è stata la parte più vera o più sorprendente di queste 4 missioni?
      </div>
      <button class="primary-btn" id="replay-btn" type="button">Gioca ancora</button>
    `;

    document.getElementById("replay-btn").addEventListener("click", () => {
      resetGame();
    });
  }
}

function resetGame() {
  state.screen = "intro";
  state.m1Choice = null;
  state.m2Index = 0;
  state.m2Choice = null;
  state.m2Log = [];
  state.m3CluesRevealed = 0;
  state.m4Answers = ["", "", ""];
  render();
}

document.getElementById("sound-toggle").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊 Suoni ON" : "🔇 Suoni OFF";
});

document.getElementById("restart-btn").addEventListener("click", resetGame);

render();
