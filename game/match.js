/* NIGHT STRIKERS — match engine (original code, written for this entry).
   Pure match logic: players, ball physics, AI, rules, clock. No DOM, no audio.
   The pitch is 1200 x 620 in world units; the canvas is 1280 x 720 and the
   pitch is offset by (40, 76) with a 56px broadcast bar on top. */

'use strict';

const MATCH = (() => {
  const PITCH = { x: 40, y: 76, w: 1200, h: 620 };
  const GOAL = { half: 78, depth: 26 }; // goal-mouth half-height, net depth
  const BALL_R = 9;
  const PLAYER_R = 16;
  const GOAL_Y = PITCH.y + PITCH.h / 2;

  const TEAMS = {
    blue: { name: 'AZURE COMETS', short: 'AZU', kit: '#2563eb', kitDark: '#1e40af', gkKit: '#f59e0b' },
    red: { name: 'CRIMSON FALCONS', short: 'CRI', kit: '#dc2626', kitDark: '#991b1b', gkKit: '#16a34a' },
  };

  // Formation anchors, as fractions of the pitch (blue attacks right).
  const FORMATION = [
    { role: 'GK', x: 0.045, y: 0.50, num: 1 },
    { role: 'DF', x: 0.24, y: 0.22, num: 2 },
    { role: 'DF', x: 0.24, y: 0.78, num: 3 },
    { role: 'MF', x: 0.48, y: 0.50, num: 7 },
    { role: 'FW', x: 0.68, y: 0.50, num: 9 },
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

  function makePlayer(team, f, mirror) {
    const fx = mirror ? 1 - f.x : f.x;
    return {
      team, role: f.role, num: f.num,
      x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.y * PITCH.h,
      vx: 0, vy: 0, face: mirror ? Math.PI : 0,
      homeX: PITCH.x + fx * PITCH.w, homeY: PITCH.y + f.y * PITCH.h,
      speed: f.role === 'FW' ? 268 : f.role === 'GK' ? 240 : 258,
      stamina: 100, sprinting: false,
      target: null, // {x,y} mouse run-to point for the controlled player
      lungeT: 0, stumbleT: 0, diveT: 0, diveX: 0, diveY: 0,
      celebrateT: 0,
    };
  }

  function newState(durationSec) {
    const players = [];
    for (const f of FORMATION) players.push(makePlayer('blue', f, false));
    for (const f of FORMATION) players.push(makePlayer('red', f, true));
    const s = {
      phase: 'menu', // menu | playing | goal | paused | fulltime
      pausedFrom: null,
      duration: durationSec || 120,
      timeLeft: durationSec || 120,
      score: { blue: 0, red: 0 },
      stats: { shots: { blue: 0, red: 0 }, saves: { blue: 0, red: 0 }, passes: { blue: 0, red: 0 } },
      ball: { x: PITCH.x + PITCH.w / 2, y: GOAL_Y, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: 'blue', owner: null, trail: [] },
      players,
      controlled: 4, // index of the blue FW at kickoff
      goalTimer: 0, goalTeam: null, goalScorer: null,
      outTimer: 0, message: '', messageT: 0,
      kickoffTimer: 0, kickoffTeam: 'blue',
      events: [], // {t, text} log for testing / dossier
      elapsed: 0,
      winner: null,
    };
    resetPositions(s, 'blue');
    return s;
  }

  function resetPositions(s, kickoffTeam) {
    for (const p of s.players) {
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
      p.face = p.team === 'blue' ? 0 : Math.PI;
      p.target = null; p.lungeT = 0; p.stumbleT = 0; p.diveT = 0; p.celebrateT = 0;
    }
    const fw = s.players.find(p => p.team === kickoffTeam && p.role === 'FW');
    s.ball.owner = fw || null;
    // the ball starts at the kickoff taker's feet, not at the centre spot
    s.ball.x = (fw ? fw.x : PITCH.x + PITCH.w / 2) + Math.cos(fw ? fw.face : 0) * 22;
    s.ball.y = (fw ? fw.y : GOAL_Y) + Math.sin(fw ? fw.face : 0) * 22;
    s.ball.z = 0;
    s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0; s.ball.trail = [];
    s.ball.protectT = 0; s.ball.protectTeam = null; s.ball.receiver = null;
    s.kickoffTeam = kickoffTeam;
    s.controlled = s.players.indexOf(s.players.find(p => p.team === 'blue' && p.role === 'FW'));
  }

  function log(s, text) {
    s.events.push({ t: s.elapsed, text });
    if (s.events.length > 200) s.events.shift();
  }

  function setMessage(s, text, secs) { s.message = text; s.messageT = secs || 2.2; }

  function startMatch(s, durationSec) {
    s.duration = durationSec; s.timeLeft = durationSec;
    s.score = { blue: 0, red: 0 };
    s.stats = { shots: { blue: 0, red: 0 }, saves: { blue: 0, red: 0 }, passes: { blue: 0, red: 0 } };
    s.events = []; s.elapsed = 0; s.winner = null; s.goalTeam = null;
    resetPositions(s, 'blue');
    s.phase = 'playing';
    s.kickoffTimer = 0;
    log(s, 'Kick-off — Azure Comets start');
  }

  function teamHasBall(s, team) { return s.ball.owner && s.ball.owner.team === team; }
  function ballCarrier(s) { return s.ball.owner; }

  function nearestPlayer(s, x, y, team) {
    let best = null, bd = Infinity;
    for (const p of s.players) {
      if (team && p.team !== team) continue;
      const d = dist(x, y, p.x, p.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ---- actions by the controlled (blue) player, or by AI carriers ----

  function passBall(s, from, target) {
    if (!from || s.ball.owner !== from) return false;
    const lead = 0.18;
    const tx = target.x + target.vx * lead, ty = target.y + target.vy * lead;
    const d = dist(from.x, from.y, tx, ty);
    if (d < 30) return false;
    const speed = clamp(430 + d * 0.35, 430, 640);
    const a = angleTo(from.x, from.y, tx, ty);
    s.ball.owner = null;
    s.ball.vx = Math.cos(a) * speed; s.ball.vy = Math.sin(a) * speed;
    s.ball.vz = 0; s.ball.z = 0;
    s.ball.receiver = target;
    s.ball.lastTouch = from.team;
    s.stats.passes[from.team]++;
    from.face = a;
    log(s, `${from.team === 'blue' ? 'Azure' : 'Crimson'} #${from.num} passes to #${target.num}`);
    return true;
  }

  function bestPassTarget(s, from) {
    let best = null, bestScore = -Infinity;
    for (const p of s.players) {
      if (p.team !== from.team || p === from) continue;
      const d = dist(from.x, from.y, p.x, p.y);
      if (d < 40 || d > 620) continue;
      const a = angleTo(from.x, from.y, p.x, p.y);
      let align = Math.cos(a - from.face); // prefer the direction the carrier faces
      const goalDir = from.team === 'blue' ? 1 : -1;
      const forward = ((p.x - from.x) * goalDir) / 620;
      let open = 1;
      for (const o of s.players) {
        if (o.team === from.team) continue;
        if (dist(p.x, p.y, o.x, o.y) < 70) open -= 0.35;
      }
      const score = align * 1.2 + forward * 1.0 + open * 0.8 - d / 900;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function shootBall(s, from) {
    if (!from || s.ball.owner !== from) return false;
    const goalX = from.team === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
    const d0 = Math.abs(goalX - from.x);
    // aim error grows with distance: close shots are usually on target,
    // long shots can miss wide; some shots sail over the bar (z >= 60 at
    // the line is no goal, the ball goes out behind)
    const gy = GOAL_Y + clamp((from.y - GOAL_Y) * 0.25, -52, 52) + (Math.random() - 0.5) * (30 + d0 * 0.16);
    const d = dist(from.x, from.y, goalX, gy);
    const speed = clamp(520 + d * 0.45, 580, 800);
    const a = angleTo(from.x, from.y, goalX, gy);
    // a defender standing on the shooting lane can block the shot
    const foes = s.players.filter(p => p.team !== from.team && p.role !== 'GK');
    for (const f of foes) {
      const t = clamp(((f.x - from.x) * Math.cos(a) + (f.y - from.y) * Math.sin(a)) / Math.max(1, d), 0, 1);
      const px = from.x + Math.cos(a) * d * t, py = from.y + Math.sin(a) * d * t;
      if (dist(f.x, f.y, px, py) < 30 && Math.random() < 0.5) {
        s.ball.owner = null;
        s.ball.vx = -Math.cos(a) * 240; s.ball.vy = (Math.random() - 0.5) * 300;
        s.ball.vz = 120; s.ball.lastTouch = f.team; s.ball.shotBy = null;
        s.stats.shots[from.team]++;
        log(s, `${f.team === 'blue' ? 'Azure' : 'Crimson'} #${f.num} blocks the shot!`);
        return true;
      }
    }
    s.ball.owner = null;
    s.ball.vx = Math.cos(a) * speed; s.ball.vy = Math.sin(a) * speed;
    s.ball.vz = 200 + Math.random() * 180; // rising arc; a high one sails over the bar
    s.ball.lastTouch = from.team;
    s.ball.shotBy = from.team;
    s.ball.receiver = null;
    s.stats.shots[from.team]++;
    from.face = a;
    log(s, `${from.team === 'blue' ? 'Azure' : 'Crimson'} #${from.num} shoots!`);
    return true;
  }

  function tackle(s, from) {
    if (!from || from.lungeT > 0 || from.stumbleT > 0) return false;
    from.lungeT = 0.28;
    const carrier = ballCarrier(s);
    if (carrier && carrier.team !== from.team) {
      const d = dist(from.x, from.y, carrier.x, carrier.y);
      if (d < 52) {
        // win the ball: poke it loose ahead of the tackler, and give the
        // tackling team a short window to collect it (no instant re-trap
        // by the player who just lost it)
        const a = angleTo(carrier.x, carrier.y, from.x, from.y);
        s.ball.owner = null;
        s.ball.x = carrier.x; s.ball.y = carrier.y;
        s.ball.vx = Math.cos(a) * 260; s.ball.vy = Math.sin(a) * 260;
        s.ball.vz = 0; s.ball.lastTouch = from.team;
        s.ball.protectTeam = from.team; s.ball.protectT = 0.7;
        carrier.stumbleT = 0.5;
        log(s, `${from.team === 'blue' ? 'Azure' : 'Crimson'} #${from.num} wins the ball with a tackle`);
        return true;
      }
    }
    return false;
  }

  // ---- goals / restarts ----

  function scoreGoal(s, team) {
    s.score[team]++;
    s.goalTeam = team;
    const scorer = ballCarrier(s) || s.players.find(p => p.team === team && p.role === 'FW');
    s.goalScorer = scorer;
    s.phase = 'goal';
    s.goalTimer = 2.6;
    for (const p of s.players) if (p.team === team) p.celebrateT = 2.6;
    setMessage(s, `GOAL! ${TEAMS[team].name} ${s.score.blue} — ${s.score.red}`, 2.6);
    log(s, `GOAL ${TEAMS[team].name} — ${s.score.blue}:${s.score.red}`);
  }

  function afterGoalKickoff(s) {
    const conceding = s.goalTeam === 'blue' ? 'red' : 'blue';
    resetPositions(s, conceding);
    s.phase = 'playing';
    s.goalTeam = null;
    setMessage(s, 'Kick-off', 1.2);
  }

  function ballOut(s) {
    // Ball left the pitch (not through a goal mouth): restore play automatically.
    const b = s.ball;
    const other = b.lastTouch === 'blue' ? 'red' : 'blue';
    b.x = clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    b.y = clamp(b.y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    const taker = nearestPlayer(s, b.x, b.y, other);
    b.owner = taker;
    s.outTimer = 0.9;
    setMessage(s, 'Ball out — play resumes', 1.4);
    log(s, 'Ball out of play, restarted');
  }

  // ---- per-frame update ----

  function update(s, dt, input) {
    s.elapsed += dt;
    if (s.messageT > 0) s.messageT -= dt;
    if (s.phase === 'goal') {
      s.goalTimer -= dt;
      updateBallTrail(s);
      if (s.goalTimer <= 0) afterGoalKickoff(s);
      return;
    }
    if (s.phase !== 'playing') return;

    // the ball always sits at its owner's feet before any action reads it
    if (s.ball.owner) {
      const o = s.ball.owner;
      s.ball.x = o.x + Math.cos(o.face) * 22;
      s.ball.y = o.y + Math.sin(o.face) * 22;
      s.ball.z = 0; s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0;
    }
    if (s.ball.protectT > 0) s.ball.protectT -= dt;
    for (const p of s.players) p.holdT = (s.ball.owner === p) ? (p.holdT || 0) + dt : 0;

    // clock
    s.timeLeft -= dt;
    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      s.phase = 'fulltime';
      s.winner = s.score.blue > s.score.red ? 'blue' : s.score.red > s.score.blue ? 'red' : 'draw';
      log(s, `Full time ${s.score.blue}:${s.score.red}`);
      return;
    }
    if (s.outTimer > 0) { s.outTimer -= dt; }

    const carrier = ballCarrier(s);

    // --- controlled blue player ---
    const ctrl = s.players[s.controlled];
    if (ctrl) {
      let mx = 0, my = 0;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;
      if (mx || my) {
        ctrl.target = null;
        const len = Math.hypot(mx, my);
        ctrl.vx = (mx / len) * ctrl.speed;
        ctrl.vy = (my / len) * ctrl.speed;
        ctrl.face = Math.atan2(my, mx);
      } else if (ctrl.target) {
        const d = dist(ctrl.x, ctrl.y, ctrl.target.x, ctrl.target.y);
        if (d < 10) { ctrl.target = null; ctrl.vx = 0; ctrl.vy = 0; }
        else {
          const a = angleTo(ctrl.x, ctrl.y, ctrl.target.x, ctrl.target.y);
          ctrl.vx = Math.cos(a) * ctrl.speed;
          ctrl.vy = Math.sin(a) * ctrl.speed;
          ctrl.face = a;
        }
      } else { ctrl.vx = 0; ctrl.vy = 0; }
      ctrl.sprinting = !!input.sprint && (mx || my || ctrl.target);
      if (ctrl.sprinting) {
        ctrl.stamina = Math.max(0, ctrl.stamina - 34 * dt);
        if (ctrl.stamina <= 0) ctrl.sprinting = false;
      } else {
        ctrl.stamina = Math.min(100, ctrl.stamina + 20 * dt);
      }
      // sprinting with the ball is slower than sprinting without it: a
      // dribbler cannot simply outrun every defender
      if (ctrl.sprinting) {
        const mult = (carrier === ctrl) ? 1.15 : 1.45;
        ctrl.vx *= mult; ctrl.vy *= mult;
      }
      if (carrier === ctrl) {
        if (input.pass) { const t = bestPassTarget(s, ctrl); if (t) passBall(s, ctrl, t); input.pass = false; }
        if (input.shoot) { shootBall(s, ctrl); input.shoot = false; }
      }
      if (input.tackle) { tackle(s, ctrl); input.tackle = false; }
    }

    // --- AI for every other player ---
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[i];
      if (p === ctrl) continue;
      aiMove(s, p, carrier, dt);
    }

    // --- integrate players ---
    for (const p of s.players) {
      if (p.stumbleT > 0) { p.stumbleT -= dt; p.vx *= 0.9; p.vy *= 0.9; }
      if (p.lungeT > 0) { p.lungeT -= dt; p.vx *= 1.9; p.vy *= 1.9; }
      if (p.diveT > 0) {
        p.diveT -= dt;
        p.x += (p.diveX - p.x) * Math.min(1, dt * 9);
        p.y += (p.diveY - p.y) * Math.min(1, dt * 9);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // keep inside the pitch (goalkeepers may step a little into the net area)
      const margin = p.role === 'GK' ? 26 : 4;
      p.x = clamp(p.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
      p.y = clamp(p.y, PITCH.y - margin, PITCH.y + PITCH.h + margin);
      if (p.celebrateT > 0) p.celebrateT -= dt;
    }

    // --- ball ---
    const b = s.ball;
    if (b.owner) {
      const o = b.owner;
      b.x = o.x + Math.cos(o.face) * 22;
      b.y = o.y + Math.sin(o.face) * 22;
      b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
      b.trail = [];
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.z > 0 || b.vz > 0) {
        b.z += b.vz * dt;
        b.vz -= 950 * dt; // gravity on the rising arc
        if (b.z <= 0) { b.z = 0; b.vz = 0; }
      }
      const fr = Math.pow(0.35, dt); // rolling friction
      b.vx *= fr; b.vy *= fr;
      if (Math.hypot(b.vx, b.vy) < 12) { b.vx = 0; b.vy = 0; }
      updateBallTrail(s);

      // goal detection: whole ball across the line inside the mouth
      const inMouth = Math.abs(b.y - GOAL_Y) < GOAL.half - 2;
      if (b.x - BALL_R <= PITCH.x && inMouth && b.z < 60) { scoreGoal(s, 'red'); return; }
      if (b.x + BALL_R >= PITCH.x + PITCH.w && inMouth && b.z < 60) { scoreGoal(s, 'blue'); return; }

      // goal posts: a ball hitting a post bounces back
      const postTop = GOAL_Y - GOAL.half, postBot = GOAL_Y + GOAL.half;
      const nearPost = Math.abs(b.y - postTop) < 12 || Math.abs(b.y - postBot) < 12;
      if ((b.x - BALL_R <= PITCH.x || b.x + BALL_R >= PITCH.x + PITCH.w) && nearPost) {
        b.vx = -b.vx * 0.5;
        b.x = clamp(b.x, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R);
        log(s, 'Off the post!');
      } else if (b.x < PITCH.x - 2 || b.x > PITCH.x + PITCH.w + 2) {
        // behind the goal line outside the mouth: goal kick / corner, play restarts
        ballOut(s); return;
      }
      // touchlines: the ball going out restores play automatically
      if (b.y - BALL_R < PITCH.y || b.y + BALL_R > PITCH.y + PITCH.h) { ballOut(s); return; }

      // goalkeeper dive on a fast shot heading at goal
      maybeDive(s);

      // trapping: a player close to a slow ball, or the intended receiver, takes it
      if (Math.hypot(b.vx, b.vy) < 420 || b.receiver) {
        const near = nearestPlayer(s, b.x, b.y, null);
        // right after a tackle only the tackling team may collect the ball
        if (b.protectT > 0 && near && near.team !== b.protectTeam) {
          // fall through without trapping
        } else if (near && dist(b.x, b.y, near.x, near.y) < 30) {
          if (!b.receiver || b.receiver === near || Math.hypot(b.vx, b.vy) < 200) {
            b.owner = near;
            b.receiver = null;
            b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
            b.lastTouch = near.team;
            if (near.team === 'blue') {
              s.controlled = s.players.indexOf(near);
              near.target = null;
            }
            log(s, `${near.team === 'blue' ? 'Azure' : 'Crimson'} #${near.num} takes the ball`);
          }
        }
      }
      // loose ball: nearest player of either team chases it (handled in aiMove)
    }

    // auto-switch control to the closest blue outfield player when red has the ball
    if (!b.owner || b.owner.team === 'red') {
      const c = s.players[s.controlled];
      if (b.owner && b.owner.team === 'red') {
        const closest = nearestPlayer(s, b.x, b.y, 'blue');
        if (closest && closest.role !== 'GK' && dist(b.x, b.y, closest.x, closest.y) < dist(b.x, b.y, c.x, c.y) - 40) {
          s.controlled = s.players.indexOf(closest);
        }
      }
    }
  }

  function updateBallTrail(s) {
    const b = s.ball;
    if (!b.owner && Math.hypot(b.vx, b.vy) > 240) {
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 10) b.trail.shift();
    } else if (b.trail.length) b.trail.shift();
  }

  function maybeDive(s) {
    const b = s.ball;
    if (b.owner || Math.hypot(b.vx, b.vy) < 420) return;
    // a fast ball heading toward either goal: that goalkeeper dives at the intercept
    const towardLeft = b.vx < 0, towardRight = b.vx > 0;
    const gk = s.players.find(p => p.role === 'GK' && p.team === (towardLeft ? 'blue' : towardRight ? 'red' : null));
    if (!gk || gk.diveT > 0) return;
    const goalX = gk.team === 'blue' ? PITCH.x : PITCH.x + PITCH.w;
    const distToGoal = Math.abs(b.x - goalX);
    if (distToGoal > 520 || distToGoal < 40) return;
    const t = distToGoal / Math.max(1, Math.abs(b.vx));
    const iy = b.y + b.vy * t;
    if (Math.abs(iy - GOAL_Y) > GOAL.half + 30) return;
    gk.diveT = 0.55;
    gk.diveX = clamp(goalX + (gk.team === 'blue' ? 14 : -14), PITCH.x - 20, PITCH.x + PITCH.w + 20);
    gk.diveY = clamp(iy, GOAL_Y - GOAL.half, GOAL_Y + GOAL.half);
    // a good dive can save the shot: long shots are easier to save than close ones.
    // A save either claims the ball or clears it hard away from goal — never a
    // soft drop at the shooter's feet for an instant tap-in.
    const saveChance = 0.25 + 0.45 * clamp(distToGoal / 520, 0, 1);
    if (Math.random() < saveChance) {
      s.stats.saves[gk.team]++;
      if (Math.random() < 0.3) {
        b.owner = gk; b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0; b.shotBy = null;
        log(s, `${gk.team === 'blue' ? 'Azure' : 'Crimson'} keeper claims the ball!`);
      } else {
        b.vx = -b.vx * 0.7;
        b.vy = (Math.random() - 0.5) * 520;
        b.vz = 180;
        b.shotBy = null;
        log(s, `${gk.team === 'blue' ? 'Azure' : 'Crimson'} keeper saves!`);
      }
    }
  }

  function aiMove(s, p, carrier, dt) {
    const b = s.ball;
    const myGoalX = p.team === 'blue' ? PITCH.x : PITCH.x + PITCH.w;
    const oppGoalX = p.team === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
    const dir = p.team === 'blue' ? 1 : -1;

    let tx, ty, speed = p.speed;

    if (p.role === 'GK') {
      // track the ball along the goal line, stay goal-side
      const t = clamp((b.y - GOAL_Y) / (PITCH.h / 2), -1, 1);
      tx = myGoalX + (p.team === 'blue' ? 22 : -22);
      ty = GOAL_Y + t * 46;
      if (b.owner && b.owner.team !== p.team && Math.abs(b.x - myGoalX) < 380) {
        tx = myGoalX + (p.team === 'blue' ? 34 : -34);
      }
      speed = p.speed * 0.9;
    } else if (carrier && carrier.team === p.team) {
      // my team has the ball
      if (carrier === p && p.role === 'GK') {
        // a keeper who claims the ball distributes it, never dribbles upfield
        tx = p.homeX; ty = p.homeY;
        speed = p.speed * 0.7;
        if ((p.holdT || 0) > 0.6) {
          const t = bestPassTarget(s, p);
          if (t) passBall(s, p, t);
        }
      } else if (carrier === p) {
        // dribble toward goal, steer around the nearest defender
        tx = oppGoalX; ty = GOAL_Y + (p.y - GOAL_Y) * 0.35;
        const near = nearestPlayer(s, p.x, p.y, p.team === 'blue' ? 'red' : 'blue');
        if (near && dist(p.x, p.y, near.x, near.y) < 90) {
          ty += (p.y < near.y ? -70 : 70);
        }
        const dGoal = Math.abs(oppGoalX - p.x);
        const nearestFoe = nearestPlayer(s, p.x, p.y, p.team === 'blue' ? 'red' : 'blue');
        const laneClear = !nearestFoe || dist(p.x, p.y, nearestFoe.x, nearestFoe.y) > 65;
        if (dGoal < 280 && laneClear && Math.random() < dt * 0.9) shootBall(s, p);
        else if (near && dist(p.x, p.y, near.x, near.y) < 55 && Math.random() < dt * 2.2) {
          const t = bestPassTarget(s, p);
          if (t) passBall(s, p, t);
        }
        speed = p.speed * 0.96;
      } else {
        // support: spread wide, make a forward run when the carrier is pressed
        const anchor = formationAnchor(s, p);
        tx = anchor.x + (carrier.x - (PITCH.x + PITCH.w / 2)) * 0.28;
        ty = anchor.y + (carrier.y - GOAL_Y) * 0.22;
        if (p.role === 'FW') tx += dir * 60; // forward run
        speed = p.speed * 0.85;
      }
    } else {
      // defending: nearest presses, second covers, rest hold shape
      const presser = nearestOutfield(s, b.x, b.y, p.team);
      if (presser === p) {
        tx = b.x; ty = b.y;
        speed = p.speed * 1.02;
        if (carrier && dist(p.x, p.y, carrier.x, carrier.y) < 46 && Math.random() < dt * 2.0) tackle(s, p);
      } else {
        const anchor = formationAnchor(s, p);
        tx = anchor.x + (b.x - (PITCH.x + PITCH.w / 2)) * 0.30;
        ty = anchor.y + (b.y - GOAL_Y) * 0.24;
        // stay goal-side of the ball
        if (dir === 1) tx = Math.min(tx, b.x + 40);
        else tx = Math.max(tx, b.x - 40);
        speed = p.speed * 0.85;
      }
    }

    // loose ball: nearest outfield player of each team chases it
    if (!carrier) {
      const chaser = nearestOutfield(s, b.x, b.y, p.team);
      if (chaser === p) { tx = b.x; ty = b.y; speed = p.speed; }
    }

    const d = dist(p.x, p.y, tx, ty);
    if (d < 8) { p.vx = 0; p.vy = 0; return; }
    const a = angleTo(p.x, p.y, tx, ty);
    const sp = Math.min(speed, d * 4);
    p.vx = Math.cos(a) * sp;
    p.vy = Math.sin(a) * sp;
    p.face = a;
  }

  function formationAnchor(s, p) {
    return { x: p.homeX, y: p.homeY };
  }

  function nearestOutfield(s, x, y, team) {
    let best = null, bd = Infinity;
    for (const p of s.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(x, y, p.x, p.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  return {
    PITCH, GOAL, GOAL_Y, BALL_R, PLAYER_R, TEAMS,
    newState, startMatch, resetPositions, update,
    passBall, shootBall, tackle, bestPassTarget, nearestPlayer,
    teamHasBall, ballCarrier, scoreGoal, clamp, dist,
  };
})();
