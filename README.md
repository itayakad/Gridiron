# Gridiron battle

Turn-based football battles. Each snap: pick a formation, see how the rivals line up, then call one of its three plays. Three key players power each play and tire as you use them. You have 15 seconds a snap and one audible, which spends 5 of them to change formation. Good reads build momentum for a trick play, the coach can be asked three times a game, and either side of the ball can run on Auto.

## Layout

- `src/rules.js` Pure math: matchup chart, win odds, yardage, formations, rival tendencies.
- `src/teams.js` Rosters, plays and display names.
- `src/match.js` The match as a state machine. Actions return a list of events (`CALL`, `GAIN`, `TURNOVER`, `SCORE`...) for a UI to play back. It draws nothing and never waits.
- `ui/art.js` Toy league players, coaches and stadium, drawn as SVG. Player positions live here too.
- `ui/app.js` Plays back match events, handles input.
- `ui/style.css` Look and motion.
- `test/` Rules checks, plus thousands of simulated games to catch balance drift.
- `prototype/` The single-file pixel version. Reference only.
- `art/` Mockups of the three art directions considered. Toy league won.

## Use

```js
import {createMatch, chooseFormation, callPlay} from './src/match.js';
const match = createMatch({oc: 75, dc: 75});
chooseFormation(match, 'Heavy');
const events = callPlay(match, 0);
```

`npm start` serves the game locally (ES modules need a server). `npm test` runs the tests. Node 20+, no dependencies.
