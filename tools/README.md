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
- `readme-pictures.sh` takes the pictures of the main README (`docs/screenshots`) again: all 279, or
  only some. `scenarios/readme-pictures.js` says what each of them shows, and `readme-hands.ts`
  plays the games by their own rules up to that moment. All of them take a little over an hour and a
  half in one browser after another; look at every one before you keep it.

Sizes worth looking at every time: 1280×720 (laptop), 844×390 and 640×360 with `TOUCH=1` (phones
held sideways), 360×640 with `TOUCH=1` (a phone held upright). A browser that keeps its own bars on
the screen shows the game less high than the phone is: look at 375×553 and 390×664 as well.

`scenarios/town-fit.js` measures instead of looking: it puts each of Builder's Town's games on 118
sizes of touch screen with the friend's longest line showing, and lists whatever on the game's
overlay overlaps, leaves the screen or is too small for a thumb. Run it after any change to the
overlay or its styles (it takes about a minute for each game and round), and copy it for a new
world's games:

```bash
TOUCH=1 node tools/play/play.js tools/play/scenarios/town-fit.js 960 540
```

`scenarios/town-dig-arrow.js` checks the one thing on that overlay no unit test can reach, the
turning of the arrow on Digby's card in Digger Dig: with the way lit it stands the digger facing
four ways, with the bucket empty and full, and compares the arrow's turn with the turn from the
camera to the sand pile or the truck. Run it after any change to the arrow, the cards or the
digger's camera:

```bash
node tools/play/play.js tools/play/scenarios/town-dig-arrow.js 960 540
```

Both end with an error, and so with exit status 1, when they find a fault. So do these, which
measure the parts of the interface every world shares. Each says at its top how to run it and what
can be changed:

| Script | What it measures | Run it after changing |
| --- | --- | --- |
| `games-keep.js`, then `games-fit.js` | the screens of the action games, kept while they are played and laid out at more than 250 sizes | the overlay, its styles or what a friend says |
| `balloon-card.js` | the balloon's card at 1,820 sizes, with few, some and all worlds open, and with the last chapter begun and done | that card, or how many worlds there are |
| `balloon-press.js` | that every ticket on that card takes Milo where it says, the last chapter's from the title screen too | that card, or how the balloon flies |
| `sea-fit.js` | the screen over the sea of the last chapter at 39 sizes, in six moments of the flight; with `SAFE=47` beside a notch | that screen or its styles |
| `party-fit.js` | the screen at the party of the last chapter at 39 sizes, in nine moments of it: what is said, the arrow, the photograph and the last card; with `SAFE=47` beside a notch | that screen or its styles, or how the camera follows Milo |
| `counters-fit.js` | the bar along the top, with one to three things to count | what a world counts, or the bar's styles |
| `notes-fit.js` | the note for something just found, beside or below the bar | a little one's name, or those styles |
| `cards-fit.js` | the cards that interrupt the game, the settings and the pause at 13 sizes: that nothing hangs over an edge, that every button is whole and big enough to press, and that the game stays dimmed where one card follows another | a card, a button or their styles |
| `title-fit.js` | the title screen, with the longest level name | a level's name, or the title screen |
| `sturdy.js` | that the phone's Back button pauses the game instead of leaving it, that a second tab loses no stars, and that the game still comes when its script breaks off on the way; `PARTS=` plays only some of that; on the built game | how the game is loaded, saved or left |
| `storybook.js` | that the storybook works as a child uses it: opened, leafed through, read aloud, closed and found again another day; without the internet, with "reduce motion", and with a picture that is refused or taken away; `PARTS=` plays only some of that | the storybook, or where it is opened |
| `storybook-cost.js` | how soon a page's picture stands, the longest picture of the screen meanwhile, and what is drawn for it | the storybook's pictures |
| `camera-turns.js` | how fast the picture turns as the camera goes from one kind of shot to another: into every talk, game and vehicle, and out again; with `CALM=1` as someone sees it who asks for less motion | the camera, or where a game or a vehicle has it |
| `flights.js` | what the renderer holds after every landing, three times round all the worlds; the sea and the party of the last chapter can be put in its `ROUTE` | how a world is put up and taken down |
| `rescue-all.js` | that the whole last chapter can be played, from Suki's invitation to The End and back again, by a child who knows only what is on the screen, by one who only taps (`PILOT=tap`), by one who never lets go of a button and by one who touches nothing | anything of the last chapter |
| `rescue-stops.js` | that nothing is lost and Milo stands on firm ground wherever that chapter is stopped, by the menu or by loading the page again; with `SAVES=1` that old and damaged saves open | the last chapter's rules, or how the game is saved |
| `plain-build.js`, with `frame-host.js` | the plain-files build in a strict frame of another page: the card, three flights, three lap races | anything, before that build goes anywhere |

`scenarios/canyon-cup-field.js` measures without judging: how long the Canyon Cup's racers take to
be made ready, and what the whole field costs to draw on the grid, at "Go!" and on the way. Run it
when a world's friends join the Cup.

`scenarios/airfield-look.js` takes pictures of Skylark Airfield from places on the ground and in the
air, by name or wherever you ask, and prints what each costs to draw. From up in the plane the whole
island is in the picture at once, so run it after any change to what stands or lies there:

```bash
PLACES=start,over,edge node tools/play/play.js tools/play/scenarios/airfield-look.js 1280 720
```

`scenarios/worlds-cost.js` says what every world costs to draw, on the view it starts with and on
each level of picture quality. With `ALL_OVER=14` it measures a world from all over it and not only
from its handsome places: it stands Milo on every spot he can stand on, 14 metres apart, looks eight
ways from each, tells the dearest view and ends with an error if one on High is over the limit. That
is run at 320×180, which draws the same as 1280×720 to within two percent and many times as fast:

```bash
WORLDS=garden,peaks ALL_OVER=14 node tools/play/play.js tools/play/scenarios/worlds-cost.js 320 180 '?debug'
```

Cogwheel City was over the limit in one corner until it was measured like this (then with a script
of its own, `scenarios/city-cost.js`).

`scenarios/city-all.js` plays a whole world, from the balloon's card to the last sticker and on a
flight there and back, and walks and hops to everything there is to find in it; with `TOUCH=1` it
does so by finger. `fingers.js` holds several fingers down at once, on a wheel and a pedal for one,
which Playwright's own `tap` cannot. Copy both for a new world.

`scenarios/mats-look.js` takes a picture of every game on a play mat (`WORLDS=forest,snow`, with
`MISSES=2` after two misses) and says what each costs to draw, and `scenarios/mats-play.js` plays
one of them (`WORLD=forest GAME=colors ROUND=1`), waits for the help that comes by itself, touches
what a child might touch, and tells what was said and when. `KEYS=1` plays with the keyboard alone.

`scenarios/funfair-hear.js`, `scenarios/airfield-hear.js` and `scenarios/rescue-hear.js` listen in,
with `listen.js`: they write down every sound the browser really starts, when and how high, and
every line that would be read aloud. They end with an error when something that should be heard is
not, or when a sound comes so thick and fast that it rattles. Copy one for a new world: that is how
a bonk thirty-six times in eight seconds was found. The last chapter is listened to in three parts,
`PARTS=sea`, `PARTS=great` and `PARTS=party`. `airfield-places.json` says where everything is at
Skylark Airfield.

### The old look and the new one

Five scenarios compare the game as it was drawn before the ten graphics upgrades with the game as
it is drawn with them (`docs/superpowers/specs/2026-12-31-graphics-upgrade-design.md`). All of them
need the built game and `'?debug'`. Each says at its top what can be asked of it. Every other
scenario plays the game as it is, and with `LOOK=old` as it was drawn before.

| Script | What it tells |
| --- | --- |
| `same-play.js` | that a look changes nothing but the picture: it plays the same ten seconds twice, on foot, in a kart, swimming or in any game (`PLAY=`), with the same presses, the same dice and a clock that ticks evenly (`steady.js`), and compares where Milo is and everything the game counts, moment by moment. It ends with an error at the first number that differs. With `LOSE=1` the graphics are taken away from the page in the middle and given back, as a phone does while another app is in front |
| `both-looks.js` | what a look changes: pictures of the same places at the same moment with the old look and with the new one, and what each costs to draw. `ONLY=softShadows` shows one upgrade by itself |
| `look-cost.js` | how much longer a picture takes with it: the two looks take turns, so that whatever else the machine is busy with slows down both |
| `look-seen.js` | that what matters is as easy to see as before: the same moment is drawn with and without Milo and his friends, the stars, the gems and the signs, and how much they stand out from what is behind them is compared in the two looks. It ends with an error where something stands out less than nine tenths of what it did |
| `look-switches.js` | that the switches do no harm in the middle of a game: every one is turned off and on again on every island, on every level of pictures. It ends with an error if the page or the graphics card complained, or if something an upgrade had made was kept after it was switched off |

```bash
PLAY=race node tools/play/play.js tools/play/scenarios/same-play.js 480 270 '?debug'
PLAY=game WORLD=city GAME=hovering node tools/play/play.js tools/play/scenarios/same-play.js 480 270 '?debug'
WORLDS=forest,harbour node tools/play/play.js tools/play/scenarios/both-looks.js 1280 720 '?debug'
WORLDS=forest LEVELS=medium,high node tools/play/play.js tools/play/scenarios/look-cost.js 960 540 '?debug'
WORLDS=forest,canyon node tools/play/play.js tools/play/scenarios/look-switches.js 640 360 '?debug'
WORLDS=forest,garden node tools/play/play.js tools/play/scenarios/look-seen.js 640 360 '?debug'
```

### The game's test hooks

In development (and with `?debug` in the address of a production build) the page has
`window.__WONDER__` (see `src/game/debug/debugBridge.ts`):

- `.game.getState()` is the game store: `phase`, `activity`, `minigame`, and actions such as
  `startMinigame(id)`, `nextActivity()`, `leaveActivity()`, `answerActivity(n)`,
  `tapActivity(cell)`, `pressActivity(press)`.
- `.progress.getState()` is the progress store: `travel(worldId)` flies to a world whether or not
  it is unlocked.
- `.teleport({ x, z, yaw })` puts Milo somewhere; `.snapshot()` says where he is and what is going
  on; `.project(x, y, z)` says where a point of the world is on the screen; `.camera()` says where
  the camera is and which way it looks.
- `.stats()` says what the last frame cost to draw (draw calls and triangles); `.breakdown()`
  lists it by mesh. `.busy()` says whether anything is still got ready beside the game, like the
  leaves and the grass of the new look after a landing: what a picture costs is only told once
  nothing is (`settled()` in `play/common.js` waits for that).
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

## The rest

- `suite.sh <folder>` runs the whole test suite in three parts at the same time.
- `first-visit.js <address>` lists what a first visit to the Next.js build downloads, by kind.
- `readme-wrap.py` wraps the README's long lines again after a change to its words.
- `icons.js` draws the pictures for home screens from `src/app/icon.svg`, after that picture has
  changed.
