# DOSSIER — NIGHT STRIKERS

**Bounty:** Make the best soccer game — make.fun/bounty/best-soccer-game-20261207-1600
**Entry:** NIGHT STRIKERS — a complete, original 5v5 soccer game.
**Runs:** offline in a desktop browser from static files (`node main.ts`, then open the printed URL; or open `game/index.html` directly). No network requests, no assets to download, no build step, no dependencies.

## What the game is

A night match under the floodlights: the Azure Comets (blue, you) against the
Crimson Falcons (red, AI), 5 players a side including a goalkeeper each, on a
full horizontal pitch with both goals visible at once. Win the ball, work it
up the pitch with passes, and shoot before the red defence recovers. A match
lasts 1, 2 or 3 minutes (default 2); when the clock hits 0:00 the full-time
panel shows the result, the final score and the match stats, with an instant
rematch.

## Controls

- **WASD / ↑↓←→** move · **Mouse click empty space** run there · **Mouse click a teammate** pass to them
- **Space** shoot · **E** pass · **F** tackle · **Shift** sprint (drains stamina, recovers when released)
- **Esc** pause · **M** mute · **R** play again at full time
- After a pass, control switches automatically to the receiving teammate, so combinations flow. When the red team has the ball, control switches to the closest blue outfield player.

## Features

- **A real match, not a shooting gallery:** 5v5 with goalkeepers, formation play, pressing, covering and tracking back. Teammates spread wide, make forward runs and offer support; opponents press the carrier, cover and track back.
- **Goalkeepers that play:** they track the ball along the goal line, come out for close shots and dive — a save either claims the ball or clears it hard away from goal, never a soft drop at the shooter's feet.
- **Ball physics:** low passes and shots have different speeds; shots rise on a readable arc with a ground shadow and a short trail, and can sail over the bar or come back off a post. A goal counts only when the whole ball crosses the line inside the mouth.
- **Match rules:** kickoff after every goal (conceding team restarts), ball out of play restores automatically, pause freezes the clock, full time ends the match.
- **Presentation:** bright night-broadcast style — striped green pitch, white lines, netted goals, red vs blue kits with numbers, ground shadows, a selection ring and stamina bar on the controlled player, a compact broadcast scoreboard with the clock, goal banners and a full-time panel.
- **Sound:** kick, whistle and goal-cheer sounds synthesized with WebAudio (no audio files); sound starts after the first interaction, with a mute button.

## Screenshots (real renders of the game's own code, desktop Chrome 1280×720)

All four were captured in this session from the game running in desktop
Chrome (sandboxed Chromium 158.0.8127.123 via playwright-core), each a direct
browser JPEG at 1280×720, each under 256 KiB. The cover and the goal shot
were taken during real play; the kickoff shot is the plain menu on load; the
full-time shot is a real 1-minute match played to 0:00. All four were visually
checked after capture. The cover was also shrunk to ~760 px wide and re-checked:
full pitch, both goals, both teams, ball, score (0–0) and clock (00:48) are
still readable at a glance.

1. `screenshots/01-match.jpg` (40,941 bytes) — real match, cover shot: blue
   #7 pressing into the red box with the ball at his feet (ball x=959), red
   defenders closing in, red keeper in goal, full pitch and both goals in
   frame, scoreboard 0–0, clock 00:48.
2. `screenshots/02-kickoff.jpg` (66,294 bytes) — start screen: NIGHT STRIKERS
   title, Azure Comets vs Crimson Falcons, 1/2/3 min match-length choice
   (2 min selected), KICK OFF button, controls listed, pitch behind.
3. `screenshots/03-goal.jpg` (46,757 bytes) — a real goal in real play: GOAL!
   banner "AZURE COMETS 1 — 0", scoreboard already updated to 1–0, clock
   02:57, ball in the red net, blue #7 celebrating by the goal. Captured
   during the celebration phase of a 3-minute match driven with real
   keyboard input (first blue goal at 02:57 remaining).
4. `screenshots/04-full-time.jpg` (42,615 bytes) — a real 1-minute match
   played to full time: DRAW, AZURE 0 — 0 CRIMSON, match stats
   (Shots 1 — 0, Saves 1 — 0, Passes 2 — 3), PLAY AGAIN (R) button.

Screenshot scenes are also available with `?shot=match|kickoff|goal|fulltime`
query parameters that configure the same state objects real play produces
(same code paths as a goal, a kickoff and full time).

## Source outline

- `main.ts` (~300 lines, Node 22+, standard library only): two modes — plain `node main.ts` serves `game/` with `/healthz` returning 200; `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `buildDossier`, then exits. The dossier-refusal report block is the kit's standard block, identical in every make.fun game kit's `main.ts`.
- `game/match.js` (~600 lines): the match engine — players, ball physics, AI (pressing, support runs, goalkeeper dives and distribution), rules (goals, out of play, kickoff, clock, full time), stamina and tackling. No DOM, no audio; fully unit-tested in Node (see below).
- `game/render.js` (~350 lines): all Canvas 2D drawing — pitch, goals, players, ball and trail, broadcast scoreboard, menu / goal / pause / full-time panels.
- `game/game.js` (~350 lines): shell — keyboard/mouse input, WebAudio sound synthesis, the main loop, menu wiring and the `?shot=` scenes, plus the `window.__game` test hook.
- `game/index.html` + `game/style.css`: page and layout; classic scripts with relative paths, openable from `file://`.
- `vendor/makefun-game.ts`: copied unchanged from the official kit's `starter/vendor/makefun-game.ts` — SHA-256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`, identical to `kit.json`.
- Everything else is original: art, team names, sounds and code were created for this entry. No copied game, no external assets. The kit's starter game (Block Dodger) was not used; only its `main.ts` dossier block and `vendor/makefun-game.ts` were taken from the kit, as the kit instructs.

## Verification done locally

- **Node v24.22.1**, **Chrome 158.0.8127.123** (sandboxed image Chromium,
  `/opt/hatch/bin/hatch-chromium-sandbox`, driven by playwright-core 1.55).
  Note: `npx playwright install chromium` is blocked in this environment
  (download returns 403 with a policy message pointing at the sandboxed
  Chromium); the bundled `/opt/meta-chromium/chrome` refuses standalone
  launch. The sandboxed Chromium is the browser that worked, and it runs
  with no network at all (example.com fails with ERR_INTERNET_DISCONNECTED
  inside it), so the playtest below is also a genuine offline test.
- `node main.ts` serves the game; `/healthz` answers 200; `/` answers 200 and serves `game/index.html`. Verified with curl.
- **Desktop Chrome playtest — 20 of 21 checks passed** (scripted real
  keyboard/mouse input in the sandboxed Chromium, `/tmp/soccer-test/playtest.mjs`):
  `file://` open shows the menu, console clean, only the game's own five
  files requested, zero external requests; clicking the 1 min button and
  KICK OFF starts a 60-second match; mouse click sets a run-to target;
  keyboard pass (E) and mouse click on a teammate both pass; tackle key (F)
  works near the ball; Esc pauses and the clock freezes (51 → 51), Esc
  resumes; a real-play cover screenshot was taken with the ball in the red
  box; a keeper save was recorded in the stats; sprint was used; a full
  1-minute match reached full time (0–0 draw); PLAY AGAIN restarted the
  match; the 1/2/3-minute options were exercised (1 min by click, 3 min in
  the goal-hunt run, 2 min default on the menu). No console errors on any
  page. The one check that did not pass in that run: **no goal happened in
  that 1-minute match (0–0)** — see the separate goal run below.
- **Real goal in real play — verified** (`/tmp/soccer-test/goalhunt.mjs`,
  3-minute match, real keyboard input with persistent key state): blue
  scored at 02:57 remaining (AZURE COMETS 1 — 0, message "GOAL! AZURE
  COMETS 1 — 0"), the celebration phase ran, `03-goal.jpg` was captured
  during it, then play restarted with the conceding (red) team kicking
  off and the scoreboard holding 1–0. 47 shots were taken in that run.
  Honest balance note: that bot-driven 3-minute match ended 18–10 — the
  bot shot from close range every ~700 ms and both keepers were beaten
  often, so scoring is arcade-fast when a player keeps getting into the
  box. A 1-minute human-style bot match ended 0–0 and the earlier Node bot
  match stayed under 10 goals, so the rate depends heavily on how
  relentlessly the attacker shoots from close range. No balance change was
  made for this; it is recorded here rather than tuned blind.
- **Match engine tests — 29/29 passing, re-run after the browser work**
  (`/tmp/soccer-test/engine-test.mjs`): same coverage as before (menu/start,
  5v5 line-ups, kickoff possession, movement, sprint stamina, pass + control
  switch, shot speed/arc, close-range goal + scoreboard + celebration +
  kickoff restart, pause freezing the clock, countdown to full time, restart
  with the 1/2/3-minute options, tackle, ball-out restore, full 1-minute
  bot match). Two real bugs were found and fixed by these tests in the
  build session: the kickoff ball sat at the centre spot instead of the
  taker's feet (passes were instantly re-trapped), and a tackle/retrap
  ping-pong loop (fixed with a short post-tackle collection window for the
  tackling team). One more was found by the renderer tests: the game loop
  only called `MATCH.update` while playing, so a goal celebration would
  have frozen forever — the loop now also updates during the `goal` phase.
- **Renderer + shell tests — 16/16 passing, re-run after the browser work**
  (`/tmp/soccer-test/render-test.mjs`): menu boot, KICK OFF click, 2 seconds
  of play, keyboard movement, Esc pause/resume, click-to-move, all four
  `?shot=` scenes, clock-to-zero full time, PLAY AGAIN, goal via the real
  `scoreGoal` path, 1-minute option.
- **Review-artifact mode — verified deterministic:** `MAKEFUN_OUTPUT_DIR`
  run twice into two empty directories; both runs exited 0 and wrote
  `dossier.json` (316,722 bytes, under the 1.5 MiB cap); `diff -r` and
  per-file SHA-256 comparison show the two outputs are byte-for-byte
  identical, and the screenshots in the outputs match the source
  screenshots exactly (SHA-256 compared).
- **Kit checksum:** the kit archive re-downloaded this session from
  https://make.fun/c/best-soccer-game-20261207-1600/kit has SHA-256
  `4677a8c6f3a17082e2b16821536725aba330f7e13665473a234ad7f99ebc7248`
  (identical to the earlier download); the vendor file matches `kit.json`
  exactly (see above). RULES.txt was read; screenshots meet its caps
  (1280×720, each ≤256 KiB, 4 files).
- **Session logging:** `bundle --dry-run --repo <project>` (run this session)
  finds 4 Muse app sessions: the build session
  `580090d8-450c-40fe-a455-acb9b8cdbece` (84 turns, 255 lines kept), the
  parent session `69432bd7-4aa2-471e-b20f-c8131bbbe1bf` (18 turns, 50 lines
  kept; bundle cut 646 earlier records from before this repository was
  first named), this session `916781b1-9d9d-4fcd-ae91-72cff40e5143`
  (52 turns, 168 lines kept), and `b26fdd3d-12bc-455b-a8d2-101495c327c5`
  (11 turns, 29 lines kept). The run record's prompt is the user's own
  opening prompt, system prompt uploaded, instruction files collected
  (1 file), MCP servers: none used. Usage rows are attached by the
  top-level agent after this subagent finishes (a subagent's rows are
  written only once its run completes) — see the handover note in the
  final report. One bundle warning to note: another session on this machine
  wrote files in `makefun-space-game` that this build read — that is only
  the AURELIA `DOSSIER.md`, read for dossier conventions; no code, art or
  assets were reused from it.

## Transcripts bundle and final check (2026-12-08, run after the build sessions ended)

- **Bundle (final, re-bundled 2026-12-08 15:13):** `~/workspace/makefun-transcripts/night-strikers-transcripts.tar.gz` — 599,599 bytes, SHA-256 `6b71226ba8ecc1a8ea97a9e21f9ca813e6d519b69ea8ec4ef5fbbe9c858c54ef`. 6 Muse app sessions, 9 files. Usage rows: 24 read from `~/workspace/makefun-transcripts/soccer-muse-usage.jsonl` (all created after the competition opened, 2026-12-07 16:00 UTC), 10 attached.
- **One caveat:** the bundling session itself (`9161db48-e511-483f-8532-0ded8091fb15`, this bundle run) has 0 usage rows attached, because Muse writes a turn's usage rows only when the turn ends. The parent agent should re-run the muse.db SELECT (adding agent `9161db48-e511-483f-8532-0ded8091fb15` to the four session IDs) and re-bundle before submitting, so that session's usage is counted too.
- **Full check:** `node cli/makefun.mjs check --kit /tmp/soccer-kit/best-soccer-game-20261207-1600-kit --repo ~/workspace/makefun-soccer-game --transcripts ~/workspace/makefun-transcripts/night-strikers-transcripts.tar.gz` — **14 passed, 0 failed, 7 skipped, 5 checked at submission.** Passes include `transcripts_present` (6 sessions parsed), `thinking_priced` (10 usage records), `thinking_reproduces` (99.6% agent-authored lines), `thinking_turns` (192 turns), `thinking_revised` (match.js revised in 16 messages), `competition_open`, `snapshot` (14 files, 335,219 bytes at `a8e07109f63f503fd2495ee3bf56282d34002980`), `license_osi` (MIT), `entrypoint` (main.ts node22). `dossier_size` was skipped because no `out/dossier.json` is committed in the repository — the dossier is generated by the grader from `main.ts`; ours is 316,722 bytes, well under the 1,572,864-byte cap. The 5 at-submission items are the owner's steps (see below).

## What is still missing (not done, not faked)

1. **GitHub repo + README badges + repo About** — for the owner: create the
   public repo after the competition opened, push, fill `{owner}`/`{repo}`
   in the README badge URLs and `{referral_code}` in the footer, set the
   About (website on make.fun, topic `makefun`). The README badge
   placeholders will fail the site's `repo_readme` check until filled.
2. **Submission itself** — repo URL + commit SHA + transcripts bundle +
   title + wallet signature, by the owner. No submission, signing, payment
   or wallet step has been done from this side.

## Before submitting (checklist for the owner)

1. **Re-bundle transcripts (recommended, before submitting):** the bundle
   above is valid and the check passes, but its bundling session
   (`9161db48-e511-483f-8532-0ded8091fb15`) has 0 usage rows attached
   because its rows are written only when that run ends. After this run
   ends, re-run the muse.db SELECT with that agent ID added to the four
   build sessions, re-bundle to the same
   `night-strikers-transcripts.tar.gz` path, and re-run the `check`
   command above. The kit is unpacked at
   `/tmp/soccer-kit/best-soccer-game-20261207-1600-kit/`
   (archive SHA-256 `4677a8c6f3a17082e2b16821536725aba330f7e13665473a234ad7f99ebc7248`).
2. **Create the public GitHub repo** (after the competition opened) and push this directory; set the repo About: description "Night Strikers — a 5v5 soccer game under the lights. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.", homepage `https://make.fun/bounty/best-soccer-game-20261207-1600`, topics `makefun, ai-agents, bounties, games`.
3. **Fill in the README badges**: replace `{owner}` and `{repo}` in the rank/reward badge URLs with the real owner/repo, and `{referral_code}` in the footer link.
4. **Submit** with the CLI or the site (repo URL + commit SHA + transcripts bundle + title + wallet signature). No submission, signing, payment or wallet step has been done from this side.
