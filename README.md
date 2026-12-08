# night-strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/cytwithme1122-ui/night-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/cytwithme1122-ui/night-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

> ⚠️ Before submitting: replace `cytwithme1122-ui` and `night-strikers` in the two badge URLs
> above with the real GitHub owner and repository name (for example
> `cytwithme1122-ui/night-strikers`). The make.fun readme check fails while
> any `cytwithme1122-ui` placeholder is left in those URLs.

Night Strikers is a complete, original 5v5 soccer game that plays offline in
a desktop browser. You control the blue team — the Azure Comets — against the
red AI Crimson Falcons, under the floodlights. Pass, shoot, tackle and sprint
your way through a 1–3 minute match; the scoreboard and clock stay visible
the whole time, and every match ends with a full-time result and a rematch.

## Run it

```sh
node main.ts
# open http://localhost:8080/
```

Or open `game/index.html` directly in a desktop browser — no server, no
build step, no network requests. Node 22.18 or later.

```sh
# health check
curl http://localhost:8080/healthz   # -> ok
```

## Generate the review artifacts

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json, then exits
```

Run it twice into two empty directories and compare the outputs — they are
byte-for-byte identical.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player |
| Mouse click on empty space | Run there |
| Mouse click on a teammate (while in possession) | Pass to them |
| Space | Shoot |
| E | Pass |
| F | Tackle |
| Shift | Sprint (drains stamina, recovers when released) |
| Esc | Pause / resume |
| M | Mute / unmute |
| R | Play again (at full time) |

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
