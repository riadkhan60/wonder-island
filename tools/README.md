# Tools

Small helpers for looking at the running game and for proving tests. None of them is part of the
game; lint ignores this folder.

## Playing the running game: `tools/play/`

Start the game in one shell, then play it from another:

```bash
pnpm dev                                                        # http://localhost:3000
WORLD=town node tools/play/play.js tools/play/scenarios/look-world.js 1280 720
```

The first page load after the server starts compiles the game and can take a couple of minutes;
run the scenario again if it times out. Pictures are saved in `tools/play/shots/` (not committed).
Open them and look at them: a scenario that ends without an error has not shown that the game
looks right.

- `play.js <scenario> [width] [height] [query]` opens the game in a headless browser that draws
  WebGL in software, waits for the world to be built, runs the scenario and prints what the page
  logged. `TOUCH=1` plays as a phone with a touch screen; `DSF=2` takes sharper pictures;
  `URL=` points it at another address. It reports any request the page made to another site:
  there must be none.
- `common.js` has what most scenarios need: `toWorld(id)` (fly to a world and press Play),
  `start(gameId)`, `state(gameId)`, `tap(key)`, `teleport(x, z, yaw)`, `view()`.
- `scenarios/` holds scenarios. Name yours `<world>-<what>.js`.
- `sheet.py <out> <columns> <cell width> <name>...` pastes several pictures into one.

Sizes worth looking at every time: 1280×720 (laptop), 844×390 and 640×360 with `TOUCH=1` (phones
held sideways), 360×640 with `TOUCH=1` (a phone held upright).

### The game's test hooks

In development (and with `?debug` in the address of a production build) the page has
`window.__WONDER__` (see `src/game/debug/debugBridge.ts`):

- `.game.getState()` is the game store: `phase`, `activity`, `minigame`, and actions such as
  `startMinigame(id)`, `nextActivity()`, `leaveActivity()`, `answerActivity(n)`,
  `tapActivity(cell)`, `pressActivity(press)`.
- `.progress.getState()` is the progress store: `travel(worldId)` flies to a world whether or not
  it is unlocked.
- `.teleport({ x, z, yaw })` puts Milo somewhere; `.snapshot()` says where he is and what is going
  on; `.project(x, y, z)` says where a point of the world is on the screen.
- `.stats()` says what the last frame cost to draw (draw calls and triangles); `.breakdown()`
  lists it by mesh.
- `.runtime`, `.input`, `.settings`, `.world` are the live objects behind the scene.

## Breaking the code on purpose: `tools/breaks/`

A test that has never been seen to fail proves nothing. After a test passes, break the code it
covers and check that the test notices:

```bash
python3 tools/breaks/break.py no-brake src/game/logic/kartDrive.test.ts \
  src/game/logic/kartDrive.ts 'speed - BRAKE * dt' 'speed'
```

It changes the text (which must occur exactly once in the file), runs the one test file, prints
`CAUGHT` or `NOT CAUGHT`, and always puts the file back. A break may change several places: give
more `<file> <old> <new>` triples. `NOT CAUGHT` means a test is missing: write it, then run the
break again. Do not run breaks while the whole suite or a development server is using the files.
