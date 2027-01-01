# Gridiron

Turn-based football. Every play is three one-on-one matchups: your players against whoever lines up across from them. Pick a play in the huddle, which brings on its players and commits you. The defense lines up once in answer, and you see the matchups but not their actual call. Every play attacks a spot: left, middle or right by short, medium or long for passes, inside or outside for runs, and each look opens some spots and closes others. Then snap, or audible to one of three other plays the same players can run. On defense, each card is a grid of the field, green where the call holds and red where it leaks, worked out from the real matchups. A few defensive calls are disguised: the safety shows one look and moves at the snap, which can fool their quarterback into a bad audible. Rivals study what you lean on and prepare for it. Eleven a side, from a 26-player roster across twelve positions, with 24 plays a side and six favorites. Players tire as you use them and lose rating points. You have 30 seconds a snap. An audible takes 5 of them, and rushing one risks a flag. Mismatches build momentum for a trick play, each coordinator can be asked three times a game, and either side of the ball can run on Auto. A coin toss decides who opens, then four quarters with one drive each per quarter.

## Layout

- `src/rules.js` Pure math: who faces whom, what the lineup and the call do to each matchup, win odds, yardage.
- `src/teams.js` Rosters, plays and display names.
- `src/players.js` Player attributes and which job uses which, type names, spots, lineup swaps and career totals.
- `src/match.js` The match as a state machine. Actions return a list of events (`CALL`, `GAIN`, `TURNOVER`, `SCORE`...) for a UI to play back. It draws nothing and never waits.
- `ui/art.js` Toy league players, coaches and stadium, drawn as SVG. Player positions live here too.
- `ui/app.js` The home screen and sheets, plays back match events, handles input.
- `src/tutorial.js`, `ui/tutorial.js` The rigged first drive: fixed scenes and results, and the coach's walkthrough. Runs on first play, and from How to play.
- `ui/style.css` Look and motion.
- `test/` Rules checks, plus thousands of simulated games to catch balance drift and check that what you can see matters more than what you can't.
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
