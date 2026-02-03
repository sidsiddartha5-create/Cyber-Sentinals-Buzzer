// public/admin.js - UPDATED VERSION WITH REFRESH ICON
import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  runTransaction,
  remove
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-database.js";

console.log("Admin.js loaded - Icon Version");

/* ---------------- Firebase Init ---------------- */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
signInAnonymously(auth);

/* ---------------- DOM ---------------- */

const enableBtn = document.getElementById("enableBtn");
const disableBtn = document.getElementById("disableBtn");
const resetBtn = document.getElementById("resetBtn");
const clearScoreboardBtn = document.getElementById("clearScoreboardBtn");

const buzzerStateLabel = document.getElementById("buzzerStateLabel");
const adminWinnerName = document.getElementById("adminWinnerName");
const adminSecondName = document.getElementById("adminSecondName");
const adminWinnerTime = document.getElementById("adminWinnerTime");
const adminSecondTime = document.getElementById("adminSecondTime");
const adminStatusText = document.getElementById("adminStatusText");
const adminStatusPill = document.getElementById("adminStatusPill");
const scoresBody = document.getElementById("scoresBody");

/* ---------------- Helpers ---------------- */

function formatTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString();
}

function playCyberBuzzerSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch { }
}

/* ---------------- Quiz State ---------------- */

const stateRef = ref(db, "quizState");
let lastWinner = null;
let lastRunnerUp = null;

onValue(stateRef, (snap) => {
  const state = snap.val() || {};
  const { buzzerEnabled = false, winner = null, runnerUp = null } = state;

  // Play sound ONLY when new slot is filled
  if (
    (winner && !lastWinner) ||
    (runnerUp && !lastRunnerUp)
  ) {
    playCyberBuzzerSound();
  }

  lastWinner = winner;
  lastRunnerUp = runnerUp;

  buzzerStateLabel.textContent = buzzerEnabled ? "Enabled" : "Disabled";

  if (winner) {
    adminWinnerName.textContent = winner.name;
    adminWinnerName.style.color = "var(--success)";
    adminWinnerTime.textContent = formatTime(winner.pressedAt);

    if (runnerUp) {
      adminStatusText.textContent = "1st Place & 2nd Place Selected";
      adminStatusPill.className = "status-pill status-pill--winner";
    } else {
      adminStatusText.textContent = "1st Place Selected - Waiting for 2nd Place";
      adminStatusPill.className = "status-pill status-pill--active";
    }
  } else {
    adminWinnerName.textContent = "—";
    adminWinnerTime.textContent = "—";
    adminStatusText.textContent =
      buzzerEnabled ? "Waiting for Buzz…" : "Buzzer Disabled";
    adminStatusPill.className =
      "status-pill " + (buzzerEnabled ? "status-pill--active" : "status-pill--waiting");
  }

  if (runnerUp) {
    adminSecondName.textContent = runnerUp.name;
    adminSecondTime.textContent = formatTime(runnerUp.pressedAt);
  } else {
    adminSecondName.textContent = "—";
    adminSecondTime.textContent = "—";
  }

  enableBtn.disabled = buzzerEnabled;


  disableBtn.disabled = !buzzerEnabled;
});

/* ---------------- Admin Buttons ---------------- */

enableBtn.onclick = () =>
  update(stateRef, {
    buzzerEnabled: true,
    winner: null,
    runnerUp: null
  });

disableBtn.onclick = () =>
  update(stateRef, { buzzerEnabled: false });

resetBtn.onclick = () =>
  set(stateRef, {
    buzzerEnabled: false,
    winner: null,
    runnerUp: null
  });

clearScoreboardBtn.onclick = () => {
  if (confirm("EXTREME ACTION: Are you sure you want to delete ALL participants and scores?")) {
    remove(ref(db, "scores"));
  }
};

/* ---------------- Scoreboard ---------------- */

const scoresRef = ref(db, "scores");

onValue(scoresRef, (snap) => {
  const scores = snap.val() || {};
  const list = Object.entries(scores).map(([key, v]) => ({
    key,
    name: v.displayName || key,
    score: v.score || 0
  }));

  list.sort((a, b) => b.score - a.score);

  scoresBody.innerHTML = list.length === 0
    ? `<tr><td colspan="3" style="text-align:center;">No participants</td></tr>`
    : list.map(p => `
      <tr>
        <td>${p.name}</td>
        <td style="text-align:right;">${p.score}</td>
        <td style="text-align:right; display:flex; gap:4px; justify-content:flex-end;">
          <button class="btn btn-primary" data-add="10" data-key="${p.key}">+10</button>
          <button class="btn btn-danger" data-add="-5" data-key="${p.key}">-5</button>
          
          <!-- REFRESH ICON BUTTON -->
          <button class="btn btn-muted btn-icon-only" data-reset="${p.key}" title="Reset Score">
            <svg style="width:16px; height:16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20 11a8.1 8.1 0 0 0-15.5-2m-.5-4v4h4m-1 5a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"></path>
            </svg>
          </button>

          <!-- DELETE BUTTON -->
          <button class="btn btn-delete" data-delete="${p.key}" title="Delete Participant">
            <svg style="width:16px; height:16px;" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
            </svg>
          </button>
        </td>
      </tr>
    `).join("");
});

/* ---------------- Score Actions ---------------- */

scoresBody.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const key = btn.dataset.key || btn.dataset.reset || btn.dataset.delete;

  if (btn.dataset.add) {
    runTransaction(
      ref(db, `scores/${key}/score`),
      cur => (cur || 0) + Number(btn.dataset.add)
    );
  }

  if (btn.dataset.reset) {
    runTransaction(ref(db, `scores/${key}/score`), () => 0);
  }

  if (btn.dataset.delete) {
    if (confirm("Delete this participant?")) {
      remove(ref(db, `scores/${btn.dataset.delete}`));
    }
  }
});