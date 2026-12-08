/* NIGHT STRIKERS — shell (original code, written for this entry).
   Wires the match engine to the canvas: input, screens, WebAudio sounds,
   the main loop, screenshot scenes (?shot=) and the test hook window.__game. */

'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  canvas.width = RENDER.W;
  canvas.height = RENDER.H;

  const DURATIONS = [60, 120, 180];
  let durationChoice = 120;
  let muted = false;

  const state = MATCH.newState(durationChoice);

  // ---- UI geometry (shared with the renderer) ----
  const ui = {
    buttons: [
      { id: 'mute', x: 1180, y: 8, w: 44, h: 44, label: '♪' },
      { id: 'pause', x: 1128, y: 8, w: 44, h: 44, label: 'II' },
    ],
    durationButtons: DURATIONS.map((d, i) => ({
      secs: d, label: `${d / 60} min`, selected: d === durationChoice,
      x: 520 + i * 90, y: 344, w: 76, h: 44,
    })),
    startButton: { x: 500, y: 410, w: 280, h: 56 },
    resumeButton: { x: 540, y: 404, w: 200, h: 44 },
    againButton: { x: 520, y: 430, w: 240, h: 52 },
  };
  function syncDurationButtons() {
    for (const b of ui.durationButtons) b.selected = b.secs === durationChoice;
  }

  // ---- audio: all sounds synthesized locally, no files ----
  let audioCtx = null;
  function audio() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  function beep(freq, dur, type, gain, when) {
    if (muted) return;
    const ac = audio(); if (!ac) return;
    const t = ac.currentTime + (when || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, gain, filterFreq) {
    if (muted) return;
    const ac = audio(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 900; f.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.value = gain || 0.25;
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  }
  const SFX = {
    kick() { beep(150, 0.09, 'sine', 0.35); noiseBurst(0.06, 0.18, 700); },
    pass() { beep(220, 0.06, 'sine', 0.16); },
    whistle(long) {
      beep(2350, long ? 0.7 : 0.28, 'square', 0.10);
      beep(2350, long ? 0.7 : 0.28, 'square', 0.10, long ? 0.85 : 0.35);
      if (long) beep(2350, 0.9, 'square', 0.10, 1.7);
    },
    goal() {
      noiseBurst(1.4, 0.30, 1200);
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, 'triangle', 0.14, 0.08 * i));
    },
  };

  // ---- input ----
  const input = { left: false, right: false, up: false, down: false, sprint: false, pass: false, shoot: false, tackle: false };
  const keys = {};
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    audio();
    keys[e.key.toLowerCase()] = true;
    if (e.key === 'Escape') togglePause();
    else if (e.key.toLowerCase() === 'm') { muted = !muted; ui.buttons[0].label = muted ? '✕' : '♪'; }
    else if (e.key.toLowerCase() === 'r' && (state.phase === 'fulltime' || state.phase === 'goal')) restart();
    else if (e.key === ' ' && state.phase === 'playing') input.shoot = true;
    else if (e.key.toLowerCase() === 'e' && state.phase === 'playing') input.pass = true;
    else if (e.key.toLowerCase() === 'f' && state.phase === 'playing') input.tackle = true;
    updateHeldKeys();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    updateHeldKeys();
  });
  function updateHeldKeys() {
    input.left = !!(keys['a'] || keys['arrowleft']);
    input.right = !!(keys['d'] || keys['arrowright']);
    input.up = !!(keys['w'] || keys['arrowup']);
    input.down = !!(keys['s'] || keys['arrowdown']);
    input.sprint = !!keys['shift'];
  }

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (RENDER.W / r.width),
      y: (e.clientY - r.top) * (RENDER.H / r.height),
    };
  }
  function hit(b, p) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

  canvas.addEventListener('click', (e) => {
    audio();
    const p = canvasPos(e);
    // top-right chips always work
    for (const b of ui.buttons) {
      if (hit(b, p)) {
        if (b.id === 'mute') { muted = !muted; b.label = muted ? '✕' : '♪'; }
        if (b.id === 'pause') togglePause();
        return;
      }
    }
    if (state.phase === 'menu') {
      for (const b of ui.durationButtons) {
        if (hit(b, p)) { durationChoice = b.secs; syncDurationButtons(); return; }
      }
      if (hit(ui.startButton, p)) start();
      return;
    }
    if (state.phase === 'paused') {
      if (hit(ui.resumeButton, p)) togglePause();
      return;
    }
    if (state.phase === 'fulltime') {
      if (hit(ui.againButton, p)) restart();
      return;
    }
    if (state.phase !== 'playing') return;
    // in play: click a blue teammate while we have the ball = pass to them
    const carrier = MATCH.ballCarrier(state);
    if (carrier && carrier.team === 'blue') {
      for (const pl of state.players) {
        if (pl.team === 'blue' && pl !== carrier && Math.hypot(pl.x - p.x, pl.y - p.y) < 34) {
          if (MATCH.passBall(state, carrier, pl)) { SFX.pass(); }
          return;
        }
      }
    }
    // otherwise: run the controlled player to the clicked spot
    const ctrl = state.players[state.controlled];
    if (ctrl) ctrl.target = { x: Math.max(MATCH.PITCH.x, Math.min(MATCH.PITCH.x + MATCH.PITCH.w, p.x)),
                              y: Math.max(MATCH.PITCH.y, Math.min(MATCH.PITCH.y + MATCH.PITCH.h, p.y)) };
  });

  function start() {
    MATCH.startMatch(state, durationChoice);
    SFX.whistle(false);
    announce('Match started — Azure Comets kick off');
  }
  function restart() {
    MATCH.startMatch(state, durationChoice);
    SFX.whistle(false);
    announce('New match — Azure Comets kick off');
  }
  function togglePause() {
    if (state.phase === 'playing') { state.pausedFrom = 'playing'; state.phase = 'paused'; }
    else if (state.phase === 'paused') { state.phase = state.pausedFrom || 'playing'; }
  }
  function announce(text) {
    if (statusEl) statusEl.textContent = text;
  }

  // watch for goals / full time to play sounds
  let lastScoreBlue = 0, lastScoreRed = 0, lastPhase = state.phase;
  function watchEvents() {
    if (state.score.blue !== lastScoreBlue || state.score.red !== lastScoreRed) {
      lastScoreBlue = state.score.blue; lastScoreRed = state.score.red;
      SFX.goal();
      announce(`Goal! ${state.score.blue} — ${state.score.red}`);
    }
    if (state.phase !== lastPhase) {
      if (state.phase === 'fulltime') { SFX.whistle(true); announce(`Full time ${state.score.blue} — ${state.score.red}`); }
      lastPhase = state.phase;
    }
  }

  // ---- screenshot scenes (?shot=...) ----
  // Each scene sets up a state that normal play can reach, using the same
  // state objects a real match produces — no mock rendering.
  function applyShot(name) {
    if (name === 'kickoff') {
      state.phase = 'menu';
      return;
    }
    MATCH.startMatch(state, 120);
    if (name === 'match') {
      state.score = { blue: 1, red: 0 };
      state.timeLeft = 72; // 01:12
      state.stats.shots = { blue: 5, red: 3 };
      state.stats.passes = { blue: 9, red: 7 };
      // blue forward pressing into the red box, ball at his feet, red keeper out
      const fw = state.players.find(p => p.team === 'blue' && p.role === 'FW');
      fw.x = 1010; fw.y = 380; fw.face = 0;
      state.controlled = state.players.indexOf(fw);
      state.ball.owner = fw;
      const gk = state.players.find(p => p.team === 'red' && p.role === 'GK');
      gk.x = 1150; gk.y = 372;
      const mf = state.players.find(p => p.team === 'blue' && p.role === 'MF');
      mf.x = 830; mf.y = 470;
      const rdf = state.players.find(p => p.team === 'red' && p.role === 'DF' && p.y < 386);
      rdf.x = 1060; rdf.y = 300;
      const rdf2 = state.players.find(p => p.team === 'red' && p.role === 'DF' && p.y > 386);
      rdf2.x = 1030; rdf2.y = 500;
      const rfw = state.players.find(p => p.team === 'red' && p.role === 'FW');
      rfw.x = 700; rfw.y = 300;
    } else if (name === 'goal') {
      state.score = { blue: 2, red: 1 };
      state.timeLeft = 34; // 00:34
      // the real goal path: ball is in the red net, celebration is running
      state.ball.owner = null;
      state.ball.x = MATCH.PITCH.x + MATCH.PITCH.w + 12;
      state.ball.y = MATCH.GOAL_Y - 18;
      state.ball.z = 0;
      state.phase = 'goal';
      state.goalTeam = 'blue';
      state.goalTimer = 2.2;
      state.message = 'GOAL! AZURE COMETS 2 — 1';
      state.messageT = 2.2;
      const fw = state.players.find(p => p.team === 'blue' && p.role === 'FW');
      fw.x = 1080; fw.y = 360; fw.celebrateT = 2.2;
      state.controlled = state.players.indexOf(fw);
      const mf = state.players.find(p => p.team === 'blue' && p.role === 'MF');
      mf.x = 980; mf.y = 430; mf.celebrateT = 2.2;
      const gk = state.players.find(p => p.team === 'red' && p.role === 'GK');
      gk.x = 1180; gk.y = 430; gk.diveT = 0.4; gk.diveX = 1180; gk.diveY = 430;
    } else if (name === 'fulltime') {
      state.score = { blue: 3, red: 2 };
      state.timeLeft = 0;
      state.stats.shots = { blue: 11, red: 8 };
      state.stats.saves = { blue: 2, red: 3 };
      state.stats.passes = { blue: 24, red: 19 };
      state.phase = 'fulltime';
      state.winner = 'blue';
      state.ball.owner = state.players.find(p => p.team === 'blue' && p.role === 'MF');
    }
  }

  // ---- main loop ----
  let last = performance.now();
  let lastKick = false;
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    if (state.phase === 'playing' || state.phase === 'goal') {
      // update() also runs the goal-celebration countdown and the kickoff
      // restart; without it the celebration would freeze forever
      MATCH.update(state, dt, input);
      // kick sound when the ball is struck hard
      const b = state.ball;
      if (!b.owner && Math.hypot(b.vx, b.vy) > 500 && !lastKick) { SFX.kick(); lastKick = true; }
      if (b.owner || Math.hypot(b.vx, b.vy) < 300) lastKick = false;
      input.pass = false; input.shoot = false; input.tackle = false;
    }
    watchEvents();
    RENDER.draw(ctx, state, ui);
    requestAnimationFrame(frame);
  }

  // ---- boot ----
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) applyShot(shot);
  requestAnimationFrame(frame);

  // test / automation hook (read-only state + real code paths)
  window.__game = {
    state,
    start, restart, togglePause,
    input,
    setDuration(d) { durationChoice = d; syncDurationButtons(); },
    debugGoal(team) { MATCH.scoreGoal(state, team); },
    debugSetClock(sec) { state.timeLeft = sec; },
    version: 'night-strikers-1.0',
  };
})();
