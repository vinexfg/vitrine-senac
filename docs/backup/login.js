/* ═══════════════════════════════════════════════════════
   Login — código de 4 dígitos com fusão de vidro líquido
   Fases: idle → pulse → liquid → orb → card → painel
   ═══════════════════════════════════════════════════════ */

const CODE = '1010';
const KEY = 'senac-brc';
const PAINEL = 'index.html';

const TIMING = { freeze: 150, pulse: 380, liquid: 1000, orb: 650, enter: 1400 };

const stage = document.querySelector('.stage');
const card = document.querySelector('.card');
const hint = document.querySelector('.hint');
const inputs = Array.from(document.querySelectorAll('.slot__input'));
const slots = inputs.map(function (input) { return input.closest('.slot'); });

const reduced = window.vitrineMotion.reduced;

let phase = 'idle';
let timers = [];
let hintTimer = 0;

/* ── Som (curto e discreto) ───────────────────────────── */
let audio = null;
function ctx() {
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    audio = new Audio();
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

function beep(freq, to, duration, volume, delay, type) {
  let a;
  try { a = ctx(); } catch { return; }
  if (!a) return;
  try {
    const t = a.currentTime + (delay || 0);
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  } catch (e) { /* som é opcional */ }
}

let drops = 0;
const playDrop = function () {
  const base = 400 + (drops % 4) * 160;
  drops++;
  beep(base, base * 1.5, 0.09, 0.08);
};
const playSplash = function () {
  beep(150, 225, 0.15, 0.12);
  beep(200, 300, 0.12, 0.1, 0.12);
  beep(250, 375, 0.1, 0.08, 0.25);
};
const playSuccess = function () {
  [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
    beep(freq, freq, 0.5, 0.06, i * 0.08, 'triangle');
  });
};
const playError = function () {
  beep(210, 120, 0.2, 0.09, 0, 'triangle');
  beep(150, 90, 0.22, 0.07, 0.1, 'triangle');
};

/* ── Fases ────────────────────────────────────────────── */
function setPhase(next) {
  phase = next;
  stage.dataset.phase = next;
}

function later(fn, ms) {
  timers.push(setTimeout(fn, ms));
}

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function currentCode() {
  return inputs.map(function (input) { return input.value; }).join('');
}

function fill(value) {
  inputs.forEach(function (input, i) {
    input.value = value[i] || '';
    slots[i].classList.toggle('has-digit', Boolean(input.value));
  });
}

function lockInputs(locked) {
  inputs.forEach(function (input) {
    input.readOnly = locked;
    input.tabIndex = locked ? -1 : 0;
  });
}

function showHint(text) {
  clearTimeout(hintTimer);
  hint.textContent = text;
  hint.classList.add('is-on');
  hintTimer = setTimeout(function () { hint.classList.remove('is-on'); }, 2600);
}

/* ── Erro ─────────────────────────────────────────────── */
function fail() {
  playError();
  showHint('Código incorreto. Tente de novo.');
  card.classList.add('is-error');
  later(function () {
    card.classList.remove('is-error');
    fill('');
    drops = 0;
    inputs[0].focus();
  }, 520);
}

/* ── Sucesso ──────────────────────────────────────────── */
function enterPanel() {
  try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* modo privado */ }
  const destino = new URL(window.vitrineMotion.link(PAINEL));
  if (location.protocol === 'file:') destino.searchParams.set('demo', 'local');
  window.location.replace(destino.href);
}

function succeed() {
  lockInputs(true);
  inputs.forEach(function (input) { input.blur(); });
  inputs.forEach(function (input, i) { if (i < 3) slots[i].classList.remove('is-active'); });

  if (reduced) {
    setPhase('card');
    playSuccess();
    later(enterPanel, 900);
    return;
  }

  setPhase('pulse');
  later(function () {
    setPhase('liquid');
    playSplash();
  }, TIMING.pulse);
  later(function () {
    setPhase('orb');
  }, TIMING.pulse + TIMING.liquid);
  later(function () {
    setPhase('card');
    playSuccess();
  }, TIMING.pulse + TIMING.liquid + TIMING.orb);
  later(enterPanel, TIMING.pulse + TIMING.liquid + TIMING.orb + TIMING.enter);
}

function submit() {
  if (phase !== 'idle') return;
  if (currentCode() === CODE) succeed();
  else fail();
}

/* ── Entrada ──────────────────────────────────────────── */
function focusSlot(i) {
  slots.forEach(function (slot, n) { slot.classList.toggle('is-active', n === i); });
}

inputs.forEach(function (input, i) {
  input.addEventListener('focus', function () {
    focusSlot(i);
    input.select();
  });

  input.addEventListener('blur', function () {
    slots[i].classList.remove('is-active');
  });

  input.addEventListener('input', function () {
    if (phase !== 'idle') { input.value = input.value.slice(0, 1); return; }
    const digit = input.value.replace(/\D/g, '').slice(-1);
    input.value = digit;
    slots[i].classList.toggle('has-digit', Boolean(digit));
    if (digit) playDrop();
    if (digit && i < inputs.length - 1) inputs[i + 1].focus();
    if (currentCode().length === inputs.length) later(submit, TIMING.freeze);
  });

  input.addEventListener('keydown', function (event) {
    if (phase !== 'idle') return;
    if (event.key === 'Backspace' && !input.value && i > 0) {
      event.preventDefault();
      inputs[i - 1].value = '';
      slots[i - 1].classList.remove('has-digit');
      inputs[i - 1].focus();
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });

  input.addEventListener('paste', function (event) {
    if (phase !== 'idle') return;
    event.preventDefault();
    const digits = (event.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, inputs.length);
    if (!digits) return;
    fill(digits);
    inputs[Math.min(digits.length, inputs.length - 1)].focus();
    if (digits.length === inputs.length) later(submit, TIMING.freeze);
  });
});

/* ── Início ───────────────────────────────────────────── */


window.addEventListener('pageshow', function () {
  if (phase === 'card') return;
  clearTimers();
  setPhase('idle');
  lockInputs(false);
  fill('');
  inputs[0].focus();
});

inputs[0].focus();
