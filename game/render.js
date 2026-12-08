/* NIGHT STRIKERS — renderer (original code, written for this entry).
   Canvas 2D drawing only. Reads a MATCH state and draws the pitch, players,
   ball, broadcast scoreboard and overlays. */

'use strict';

const RENDER = (() => {
  const W = 1280, H = 720;
  const P = MATCH.PITCH, GOAL_Y = MATCH.GOAL_Y;

  function fmtClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPitch(ctx) {
    // stadium backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1e3a');
    bg.addColorStop(0.35, '#0d2b4d');
    bg.addColorStop(1, '#081426');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // floodlight glows
    for (const [gx, gy] of [[70, 20], [1210, 20], [70, 700], [1210, 700]]) {
      const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 190);
      g.addColorStop(0, 'rgba(190,220,255,0.20)');
      g.addColorStop(1, 'rgba(190,220,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - 190, gy - 190, 380, 380);
    }

    // striped grass
    const stripes = 12, sw = P.w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#28a047';
      ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
    }
    // subtle vignette on the grass
    const vg = ctx.createRadialGradient(640, 386, 200, 640, 386, 760);
    vg.addColorStop(0, 'rgba(255,255,255,0.05)');
    vg.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(P.x, P.y, P.w, P.h);

    // lines
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.beginPath();
    ctx.moveTo(P.x + P.w / 2, P.y);
    ctx.lineTo(P.x + P.w / 2, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, GOAL_Y, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(P.x + P.w / 2, GOAL_Y, 4, 0, Math.PI * 2); ctx.fill();
    // penalty boxes
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, GOAL_Y - 150, 150, 300);
    ctx.strokeRect(P.x + P.w - 150, GOAL_Y - 150, 150, 300);
    ctx.strokeRect(P.x, GOAL_Y - 78, 62, 156);
    ctx.strokeRect(P.x + P.w - 62, GOAL_Y - 78, 62, 156);
    ctx.beginPath(); ctx.arc(P.x + 104, GOAL_Y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(P.x + P.w - 104, GOAL_Y, 4, 0, Math.PI * 2); ctx.fill();
    // corner arcs
    ctx.lineWidth = 2.5;
    for (const [cx, cy, a0, a1] of [
      [P.x, P.y, 0, Math.PI / 2], [P.x + P.w, P.y, Math.PI / 2, Math.PI],
      [P.x + P.w, P.y + P.h, Math.PI, Math.PI * 1.5], [P.x, P.y + P.h, Math.PI * 1.5, Math.PI * 2]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a1); ctx.stroke();
    }
    // corner flags
    ctx.fillStyle = '#facc15';
    for (const [cx, cy] of [[P.x, P.y], [P.x + P.w, P.y], [P.x, P.y + P.h], [P.x + P.w, P.y + P.h]]) {
      ctx.fillRect(cx - 1, cy - 26, 2, 26);
      ctx.beginPath(); ctx.moveTo(cx + 1, cy - 26); ctx.lineTo(cx + 13, cy - 21); ctx.lineTo(cx + 1, cy - 16); ctx.closePath(); ctx.fill();
    }
  }

  function drawGoal(ctx, side) {
    // side: 'left' | 'right' — net box outside the pitch line
    const depth = MATCH.GOAL.depth, half = MATCH.GOAL.half;
    const x0 = side === 'left' ? P.x - depth : P.x + P.w;
    const y0 = GOAL_Y - half;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x0, y0, depth, half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const yy = y0 + (i * half * 2) / 6;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + depth, yy); ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const xx = x0 + (i * depth) / 2;
      ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx, y0 + half * 2); ctx.stroke();
    }
    // posts and crossbar
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side === 'left' ? P.x : P.x + P.w, GOAL_Y - half);
    ctx.lineTo(side === 'left' ? P.x : P.x + P.w, GOAL_Y + half);
    ctx.stroke();
  }

  function drawPlayer(ctx, s, p, controlled) {
    const team = MATCH.TEAMS[p.team];
    const kit = p.role === 'GK' ? team.gkKit : team.kit;
    const dark = p.role === 'GK' ? '#92400e' : team.kitDark;
    const bob = p.celebrateT > 0 ? Math.sin(p.celebrateT * 14) * 4 : 0;
    const diving = p.diveT > 0;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 15, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // selection ring under the controlled player
    if (controlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 14, 24, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 34 + bob);
      ctx.lineTo(p.x - 7, p.y - 46 + bob);
      ctx.lineTo(p.x + 7, p.y - 46 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // body
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (diving) ctx.rotate(p.team === 'blue' ? -0.9 : 0.9);
    ctx.fillStyle = kit;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, MATCH.PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // facing tick
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(p.face) * 8, Math.sin(p.face) * 8);
    ctx.lineTo(Math.cos(p.face) * 17, Math.sin(p.face) * 17);
    ctx.stroke();
    // number
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), 0, 1);
    ctx.restore();

    // stamina bar for the controlled player
    if (controlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, p.x - 22, p.y + 24, 44, 6, 3);
      ctx.fill();
      ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
      roundRect(ctx, p.x - 21, p.y + 25, 42 * (p.stamina / 100), 4, 2);
      ctx.fill();
    }
  }

  function drawBall(ctx, s) {
    const b = s.ball;
    // trail
    for (let i = 0; i < b.trail.length; i++) {
      const t = b.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.06 + 0.20 * (i / b.trail.length)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - (t.z || 0), 5 + 3 * (i / b.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
    // ground shadow
    const shScale = 1 - Math.min(0.45, b.z / 120);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 8, 10 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // ball (lifted by z for the shot arc)
    const by = b.y - b.z;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, MATCH.BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(b.x - 2, by - 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 4, by + 4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(ctx, s) {
    const bw = 560, bx = (W - bw) / 2, by = 8, bh = 46;
    ctx.fillStyle = 'rgba(6,12,24,0.88)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // blue side
    ctx.fillStyle = '#3b82f6';
    roundRect(ctx, bx + 8, by + 8, 26, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AZU', bx + 21, by + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('AZURE', bx + 42, by + 24);
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${s.score.blue} — ${s.score.red}`, W / 2, by + 25);
    // red side
    ctx.fillStyle = '#ef4444';
    roundRect(ctx, bx + bw - 34, by + 8, 26, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('CRI', bx + bw - 21, by + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('CRIMSON', bx + bw - 42, by + 24);
    // clock chip
    ctx.fillStyle = '#facc15';
    roundRect(ctx, W / 2 - 34, by + bh - 2, 68, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fmtClock(s.timeLeft), W / 2, by + bh + 10);
  }

  function drawButtons(ctx, s, ui) {
    // mute + pause chips, top-right
    for (const b of ui.buttons) {
      ctx.fillStyle = b.hover ? 'rgba(255,255,255,0.28)' : 'rgba(6,12,24,0.75)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(5,10,22,0.92)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawMenu(ctx, s, ui) {
    panel(ctx, 340, 150, 600, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('NIGHT STRIKERS', 640, 222);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Azure Comets  vs  Crimson Falcons  ·  5 v 5 under the lights', 640, 258);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('You control the BLUE team. Pass, shoot and outplay the red AI.', 640, 288);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('MATCH LENGTH', 640, 330);
    for (const b of ui.durationButtons) {
      ctx.fillStyle = b.selected ? '#facc15' : 'rgba(255,255,255,0.14)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = b.selected ? '#111827' : '#ffffff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
    const st = ui.startButton;
    ctx.fillStyle = '#22c55e';
    roundRect(ctx, st.x, st.y, st.w, st.h, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('▶  KICK OFF', st.x + st.w / 2, st.y + st.h / 2 + 1);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows move · Space shoot · E pass · F tackle · Shift sprint · Esc pause', 640, 528);
    ctx.fillText('Mouse: click empty space to run there · click a teammate to pass to them', 640, 552);
  }

  function drawGoalBanner(ctx, s) {
    if (s.phase !== 'goal') return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.goalTimer);
    ctx.fillStyle = 'rgba(5,10,22,0.72)';
    roundRect(ctx, 380, 300, 520, 92, 16);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 640, 334);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${MATCH.TEAMS[s.goalTeam].name}  ${s.score.blue} — ${s.score.red}`, 640, 372);
    ctx.restore();
  }

  function drawToast(ctx, s) {
    if (s.messageT <= 0 || !s.message || s.phase === 'goal') return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.messageT);
    ctx.fillStyle = 'rgba(5,10,22,0.78)';
    const w = ctx.measureText(s.message).width + 44;
    roundRect(ctx, 640 - w / 2, 66, w, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.message, 640, 84);
    ctx.restore();
  }

  function drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4,8,18,0.62)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 440, 280, 400, 160);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', 640, 330);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press Esc or click Resume to continue', 640, 380);
    ctx.fillStyle = '#22c55e';
    roundRect(ctx, 540, 404, 200, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('▶  RESUME', 640, 427);
  }

  function drawFullTime(ctx, s) {
    ctx.fillStyle = 'rgba(4,8,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 390, 190, 500, 340);
    const title = s.winner === 'blue' ? 'YOU WIN!' : s.winner === 'red' ? 'CRIMSON WIN' : 'DRAW';
    ctx.fillStyle = s.winner === 'blue' ? '#4ade80' : s.winner === 'red' ? '#f87171' : '#facc15';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 640, 258);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`AZURE  ${s.score.blue} — ${s.score.red}  CRIMSON`, 640, 318);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(`Shots  ${s.stats.shots.blue} — ${s.stats.shots.red}      Saves  ${s.stats.saves.blue} — ${s.stats.saves.red}      Passes  ${s.stats.passes.blue} — ${s.stats.passes.red}`, 640, 362);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Full time — thanks for playing under the lights', 640, 392);
    ctx.fillStyle = '#22c55e';
    roundRect(ctx, 520, 430, 240, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('↻  PLAY AGAIN  (R)', 640, 457);
  }

  function draw(ctx, s, ui) {
    ctx.clearRect(0, 0, W, H);
    drawPitch(ctx);
    drawGoal(ctx, 'left');
    drawGoal(ctx, 'right');
    // draw players sorted by y so nearer ones overlap correctly
    const order = [...s.players].sort((a, b) => a.y - b.y);
    for (const p of order) drawPlayer(ctx, s, p, s.players.indexOf(p) === s.controlled && s.phase !== 'menu');
    drawBall(ctx, s);
    drawScoreboard(ctx, s);
    drawToast(ctx, s);
    drawGoalBanner(ctx, s);
    if (s.phase === 'menu') drawMenu(ctx, s, ui);
    else if (s.phase === 'paused') drawPaused(ctx);
    else if (s.phase === 'fulltime') drawFullTime(ctx, s);
    drawButtons(ctx, s, ui);
  }

  return { W, H, draw, fmtClock };
})();
