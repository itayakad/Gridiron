# Gridiron battle

Turn-based football battles. A bar shows what the rivals will likely call, and each play is colored by what it beats. Call a play from your nine favorites (or any of 24 a side), watch the rivals react, then let it snap or audible. Eleven a side, from a 26-player roster across twelve positions. Three key players power each play and tire as you use them. You have 30 seconds a snap and one audible, usable any time before the ball is snapped, which spends 5 of them to switch formation. Good reads build momentum for a trick play, each coordinator can be asked three times a game, and either side of the ball can run on Auto. A coin toss decides who opens, then four quarters with one drive each per quarter.

## Layout

- `src/rules.js` Pure math: matchup chart, win odds, yardage, formations, rival tendencies.
- `src/teams.js` Rosters, plays and display names.
- `src/match.js` The match as a state machine. Actions return a list of events (`CALL`, `GAIN`, `TURNOVER`, `SCORE`...) for a UI to play back. It draws nothing and never waits.
- `ui/art.js` Toy league players, coaches and stadium, drawn as SVG. Player positions live here too.
- `ui/app.js` The home screen and sheets, plays back match events, handles input.
- `ui/style.css` Look and motion.
- `test/` Rules checks, plus thousands of simulated games to catch balance drift and check that rivals stay readable.
- `prototype/` The single-file pixel version. Reference only.
- `art/` Mockups of the three art directions considered. Toy league won.

## Use

```js
import {createMatch, lineUp, snapBall} from './src/match.js';
const match = createMatch({oc: 75, dc: 75});
lineUp(match, 'power');
const events = snapBall(match);
```

## App

The game is an installable web app served by GitHub Pages from `main`. `manifest.webmanifest` and `icons/` make it installable, and `sw.js` keeps it working offline. It needs no build step. If you add a file the game loads, add it to `FILES` in `sw.js`.

`npm start` serves the game locally (ES modules need a server). `npm test` runs the tests. Node 20+, no dependencies.
