# Faceoff Live

A 3D hockey broadcast game where you are the play-by-play announcer. Built as a single-page Claude artifact (`faceoff-live.html`).

- **Game:** a full hockey simulation on an NHL-size rink: skating physics, puck physics with posts and glass, goalies, passing and shooting AI, hits, penalties with delayed calls and power plays, icing, delayed offside, line changes, overtime.
- **Broadcast:** a director cuts between cameras, runs slow-motion replays, TV timeouts with commercials, intermission reports, a score bug, lower thirds and captions.
- **You:** hold Space to talk (Claude dictation). Your words are scored against what happens: big-moment calls, goal calls, dead air, name accuracy, hockey vocabulary and producer cues. A live viewer count and a letter grade react as you go.
- **Denny Ruiz:** your color analyst answers what you say (Claude writes his lines from the live game state) and speaks with a Claude voice when your mic is off.
- **Desk:** spotting board with both rosters, hot cards (rundown, team and player cards, plus your own cards), play-by-play log, stats, and a booth view with desk monitors.

## Build

```bash
python3 build.py
```

Sources are in `src/` (`sim.js` engine, `render.js` three.js arena, `audio.js` synthesized arena sound, `app.js` broadcast, `body.html`, `style.css`).

## Tests

- `node test/simtest.js 20 1200`: plays 20 full games headless and compares per-60 stats with NHL averages, checking invariants (puck and players stay in the rink, no NaN, every game finishes).
- `node test/e2e.js`, `test/final.js`, `test/voice.js`, `test/layout.js`: Playwright runs of the full page (goal, replay, break, intermission, final report, a mocked dictation/voice/Claude runtime, and phone and tablet layouts). They expect three.js r128 at a local path; see the top of each file.
