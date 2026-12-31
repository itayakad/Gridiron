# Gridiron battle

Turn-based football battles: read the rival, pick a formation, call a play. Your whole team is on the field and three key players power each play.

## Layout

- `src/rules.js` Pure math: matchup chart, win odds, yardage, formations, rival tendencies.
- `src/teams.js` Rosters, plays and display names.
- `src/match.js` The match as a state machine. Actions return a list of events (`CALL`, `GAIN`, `TURNOVER`, `SCORE`...) for a UI to play back. It draws nothing and never waits.
- `src/layout.js` Where each position stands on screen.
- `test/` Rules checks, plus thousands of simulated games to catch balance drift.
- `prototype/` The single-file pixel version. Reference only; the new UI replaces it.
- `art/` Mockups of the three art directions, viewable on the design canvas.

## Use

```js
import {createMatch, setFormation, callPlay, kick, canKick} from './src/match.js';
const match = createMatch({oc: 75, dc: 75});
setFormation(match, match.suggestion.formation);
const events = callPlay(match, 0);
```

Run `npm test` (Node 20+, no dependencies).
