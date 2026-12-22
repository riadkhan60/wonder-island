# Handover: Whistle Junction (world 13, `railway`)

Built on `claude/world-13-railway`, with `main` merged in as of 2026-12-22 (19e9fb8). The design, plan and ledger
are the three `2026-12-22-whistle-junction` files under `docs/superpowers/`.

## What was built

A level, heathery island with two tracks running right round it, over a viaduct and through a tunnel, and
a branch line that forks to seven halts. A station, level crossing, clock tower, engine shed with a
turntable, goods yard and signal box. Twenty stars, eight gems, Daphne the deer and her five fawns, six
friends with games, six brass bells to polish, a music box with eight singing sleepers, a bouncy heap of
mailbags, trunks to climb, twelve stickers, six levels (63 to 68), 18 sounds, a tune and the engine's own
chuffing.

Milo drives a small green steam engine on rails: Go, a brake that backs up once it stands, a whistle, and
a lever for the points ahead. An arrow stands over the points to show which way they are set. It cannot leave
the rails, slows with a wobble in a bend taken too fast, and stops by itself at the end of a line.

| Game | Friend | What it teaches |
|---|---|---|
| Loop Line Race (`steaming`) | Freddie | control and looking ahead: brake for bends, whistle at the boards; laps against two engines |
| Tens and Ones Train (`coupling`) | Maggie | tens and ones, to 99 |
| Stop at the Number (`stopping`) | Clyde | the number line from 0 to 100, and braking in time |
| Ten Truck Yard (`shunting`) | Pippa | pairs that make ten, then twenty |
| Station Clock (`chiming`) | Gilbert | o'clock, half past, quarter past and quarter to |
| Plan the Route (`routing`) | Angus | planning a row of steps, and mending a plan that went astray |

## Shared files touched

Entries for the railway, after the town's:

- `src/game/world/`: `types.ts`, `worlds.ts`, `clearance.ts`
- `src/game/logic/`: `activities.ts`, `actionInput.ts`, `actionWords.ts`, `celebrations.ts`, `dialogs.ts`,
  `minigames.ts`, `narration.ts`, `progression.ts`
- `src/components/canvas/`: `characters/friendParts.ts`, `lib/palette.ts`, `world/Jobs.tsx`,
  `world/chimeModels.ts`, `world/jobModels.ts`, `worlds/index.ts`
- `src/components/ui/`: `art/Faces.tsx`, `art/Stickers.tsx`, `kit/Icon.tsx`, `play/MinigameOverlay.tsx`,
  `play/Toasts.tsx`, `play/playButton.ts`, `screens/StickerBook.tsx`
- `src/app/globals.css` (one import), `src/test/places.ts`, `scripts/generate-sounds.mjs`

More than an entry:

- `logic/freeDrive.ts`, `logic/vehicles.ts`, `state/gameStore.ts`, `state/events.ts`: the engine shares the
  kart's place in the store; `vehicles.ts` chooses the wheels' rules or the rails'. `boardVehicle` is new, and
  is the kart's `hopIn` for everything on wheels. There is a new event, `engine-event`.
- `audio/audio.ts`: `EngineSound` has an optional `id`; there can be more than one engine loop.
  `audio/director.ts`: hopping in and out plays steam in a world whose vehicle is an engine.
- `play/actionPad.ts`, `ActivityOverlay.tsx`, `PlayControls.tsx`: two more kinds of pad, `train` and `press`.
- `play/Steering.tsx` exports `Push` and `useHold`; `friendParts.ts` exports five of its helpers.
- Counts in shared tests: 13 worlds, 6005 XP, 68 levels, 63 friends, 13 kinds of job. The town's sticker
  test now stops at `railway-star`.
- `cupField.joining.test.ts` expects two worlds outside the Cup.

## What was looked at in the running game

All by script, with keys or touches, and the pictures looked at. Everything ran in a browser with no graphics
chip: no real phone or tablet has been used.

- **The whole world**, 1280x720, on foot: every star, gem, fawn and bell reached, three tunes copied, every
  friend spoken to, the last sticker, a flight away and back, and a reload, with everything kept.
- **Games through all three rounds.** Keys at 1280x720: the race, Stop at the Number, the clock, the route.
  Touch at 360x640: Tens and Ones, the yard, the race, Stop at the Number. Touch at 768x1024: the clock and
  the route. Touch at 800x360: the clock, Tens and Ones, the yard and the route.
- Late on, the cards of the clock, the yard and the route moved to the side of wide screens, because they
  covered halts, trucks and the 12. The yard and the route were played again after that, by touch at 800x360.
  The clock was only looked at.
- A route plan going astray, and a truck that does not fit, with what the friend says, at 800x360, 667x375
  and 1280x720; the route also at 1024x768. The engine turning itself round as Milo climbs in, at 1280x720.
- Free driving, the points and hopping in and out, by keys at 1280x720 and with the touch buttons at 800x360;
  the sticker book, travel ticket and pause menu.
- Last of all, the world was looked at closely again, from behind things too. The whistle boards, the tunnel's
  mouth, the edges of the paths and the arrow over the points were put right, and looked at again: at 1280x720
  on high, walking, riding and in the race; at 640x360 on medium and 360x640 on low, on foot.

## Measurements

High graphics, 1280x720, `tools/play/scenarios/railway-cost.js`: at most 372,284 triangles. Plan the Route
takes 159 draw calls, over the brief's "about 150"; everywhere else measured took 138 or fewer.

Tests: 7713 pass, none fail. Lint is clean. Five type errors, all in `director.ts`, for the town's sounds.

## Unfinished or doubtful

- **Nobody has listened to the sounds.** They were measured against the others for loudness, brightness and
  sudden starts. Someone should hear them, the steam and the whistle first.
- Plan the Route is over the draw call budget, as above. Its view from high up has the whole island in it.
- `stepTrains` and `arrowPlaces` still make a few small arrays each frame.
- Speed on a real mid-range phone is not known.
- `README.md` does not mention this world yet; it was not mine to change.

## Rulings

Each is in the ledger with its reason and what to change if it is wrong. Those most worth a second opinion:

- Every race is passed and cheered, whatever the place. In rounds 2 and 3, holding Go all the way does not win.
- An engine facing the way round that no points can be taken from turns itself round when Milo climbs in.
- A route plan that went astray stays laid, to be changed.
- "Near enough" to a number is 3, 2.4 and 2 numbers in the three rounds, and past 100 counts as 100.
- The whole railway is level, and the hill with the tunnel cannot be climbed.
- An engine at rest makes no sound.
- Small things beside the line cast no shadow.
- The whistle boards are the yellow of the whistle's button, with the same whistle on them.

The full list:

- Design: Milo's loop is the inner of two tracks and the race's rivals have the outer — engines cannot
  overtake on one track, and branches can only leave the inner one — if wrong, the race needs passing
  loops.
- Design: the tunnel's hill is a model with solids, not terrain — a height map cannot hold a tunnel, and
  shared tests keep slopes under 40 degrees — if wrong, Milo cannot climb that hill (the heather hill is
  there to climb).
- Design: every race finishes as passed, whatever the place — the brief says whoever comes last is
  cheered — if wrong, add a try-again as in the Canyon Cup.
- Design: the whole railway lies level — the engine's weight is felt in its starting and stopping — if
  wrong, gradients must be added to the rules.
- Task 1: the branch's forks moved a few units (L 4,4; R 36,4; N1 -10,-10; N2 4,-10; halts x -24, -10,
  4, 12, 20, 28, 36) — so every bend is two equal arcs of radius 7 or more — if wrong, only coordinates
  in `tracks.ts` change.
- Task 4: the engine shares the kart's store entry (`drive`), with its place on the rails beside it, and
  `vehicles.ts` picks the wheels' rules or the rails' — so every rule about vehicles (one at a time,
  left where it stands, no jobs from the seat) holds for it unasked — if wrong, `vehicles.ts` is the one
  place to change.
- Task 5: round 1 and 2 are two laps and round 3 is three, about 80 to 130 seconds; a driver who only
  pulls Go still finishes, a few seconds later — if wrong, change `RACE.laps`.
- Task 6: near enough is 3, 2.4 and 2 numbers either side (about 2, 1.7 and 1.4 metres) — a stop from
  full speed is easily two metres out for small thumbs, and it never reaches the next number written —
  if wrong, change `NUMBER_STOP.near`.
- Task 6: the engine slows by itself a little past 0 and 100 — so the child stays where the numbers are
  — if wrong, take the limit out of `rolled`.
- Task 9: up and down turn the clock a whole hour in every round, left and right the round's own step —
  if wrong, change `CLOCK.turn`.
- Task 11: the engine's keys have a function of their own, `leversFor`, and `driveFor` is left as it was
  — the jump key is the whistle in the engine and a brake everywhere else — if wrong, join the two.
- Task 12: the railway's words are in `railwayWords.ts`, not in `actionWords.ts` — that file is long and
  shared by three worlds being built at once — if wrong, move them.
- Task 12: numbers in the railway's words are figures — a child of six is matching them to the figures
  on the coaches, the line and the trucks — if wrong, `numberWord` spells up to twenty.
- Task 13: `cupField.joining.test.ts` now expects the newcomer and Whistle Junction to be the two worlds
  outside the cup — the race itself is untouched — if wrong, put the 1 back when the railway joins.
- Task 14: the tracks, sidings, crossing boards, pit and buffers are one mesh made by a small flat-face
  builder (`mason.ts`) — thousands of faces in one draw call — if wrong, only the drawing changes
- Task 16: the hill beside the tunnel cannot be climbed (rounds as high as the hill) — a child can never
  be stuck on top of it — if wrong, solids.ts alone changes
- Task 16: the platform lies level with the ground, no step — trains, prams and small bunnies alike walk
  on; Milo can never be trapped below it — if wrong, a taller platform needs its own solid
- Task 19: the engines' cabs have no roof — Milo is seen from the camera behind him, and his ears fit —
  if wrong, train.ts alone changes
- Task 19: Milo's own engine is out of sight while a game is played standing by the line; Marigold and
  Bluebell pull the trains there — one engine is never in two places — if wrong, RailwayGames.tsx alone
- Task 20: in the last round of Tens and Ones, the second group of friends stands by the crossing and
  Maggie says so, where the plan had them on the train already — an empty train cannot seat them, and
  words must match the picture — if wrong, `seatsAskLine` and `crowdPlace`
- Task 21: Clyde waits at the west end of the number line, and nothing tall grows in front of the line
  or the yard (`OPEN_VIEWS`) — he and the trees stood before the numbers — if wrong, sites.ts
- Task 22: big numbers stand over the halts only while Plan the Route is on — the halts' own signs
  cannot be read from so far — if wrong, GamePieces.tsx
- Task 24: `Push` and `useHold` are exported from Steering.tsx for the cab's levers; Go and Brake held
  together coast, as they cancel on the stick — one way of holding a pedal, not two — if wrong,
  TrainPad.tsx
- Task 24: in the first round of Station Clock only the hour buttons are shown, as only whole hours are
  asked — if wrong, `pressPad`
- Task 25: the railway's controls have a style file of their own, railway.css — other worlds' work goes
  on in hud.css — if wrong, move the rules there
- Task 25: held sideways, a phone shows the clock's card beside the clock — it hid the 12 — if wrong,
  railway.css
- Task 26: the faces and sticker pictures are in a file of their own, art/railwayArt.tsx, and the shared
  lists only name them — if wrong, nothing but where they are
- Task 28: an engine at rest makes no sound, and running it chuffs on a loop of its own
  (`engine-steam`); `EngineSound` has an optional `id`, the kart's when left out — a steam engine does
  not idle like a kart — if wrong, `steamSound`
- Task 28: the railway's sounds are chosen in railwaySounds.ts and the director only hands events to it
  — the director is long already — if wrong, nothing but where it is
- Task 28: the whistle, not the canyon's horn, ends a game — if wrong, `HOORAY`
- Task 29: the tune is a jig in D on a tin whistle, 20 bars, 24 s — no other world has a tune in threes
  with a whistle — if wrong, `railwayMusic`
- Task 32: takes back Task 10's: the plan stays laid after it went astray, to be changed — the world's
  file asks for it and the reviewer was right — if wrong, clear `arrows` in `step`, phase `lost`.
- Task 32: an engine facing the way round the loop from which no points can be taken turns itself round
  as Milo climbs in, and a game hands it over facing the good way — otherwise a child could only circle
  — if wrong, `backToFront` in railwaySite.ts.
- Task 32: the way the points are set is shown three times over: an arrow on the track, a big one
  standing over the points, and the lit button — the one on the track hides behind the engine — if
  wrong, `PointsSign`.
- Task 32: the tunnel's whistle board stands after the bend, not before it — "Full steam ahead!" must
  not be said before a bend — if wrong, `WHISTLE_BOARDS`.
- Task 32: the cousins are quicker in rounds 2 and 3 (9.2 and 9.5), so holding Go all the way no longer
  wins, and braking and whistling does — every place is still cheered — if wrong, `RACE.pace`.
- Task 32: past 100 counts as 100; every press of +10, +1 and the clock counts however quick — a child
  is not told "This is 100, back up to 100" and taps are for counting — if wrong, numberStop.ts,
  tensTrain.ts, stationClock.ts.
- Task 31: the ground is a grid of 160, not 192; small things beside the line cast no shadow; pebbles
  and grass are not drawn during Plan the Route — it cost up to 431,000 triangles and 162 draw calls on
  the high setting — if wrong, config.ts and Decor.tsx.
- Task 31: on a screen wider than it is high, what was asked stands at the left for the clock and the route,
  and at the right for the yard, not under the plate, where it covered halts, trucks and the 12.
- Last look: a whistle board is the yellow of the whistle's button, with the button's own whistle on it — the
  old one, black in a red ring, could be taken for a pistol, and its post stood before the picture — if wrong,
  `WHISTLE_SIGN` and `buildWhistleBoard`.
- Last look: the tunnel's mouth is a ring of stones down to the ground, with a lower wall at each side that goes
  down with the hill, and none of it has a back or a side — loose stones hung in the air when the camera was
  inside the hill — if wrong, `layMouth` in landmarks.ts.
- Last look: the edges of the paths and of the cinders are softer than a square of the ground, and no stones are
  painted under the tracks — sharper edges showed as rows of teeth — if wrong, `paintGround` in look.ts.
- Last look: the big arrow over the points is bright whatever the light — it stood in its own shade, grey on a
  pale sky; only the picture shows this, no test does — if wrong, `PointsSign` in Engines.tsx.

## For the coordinator: the Canyon Cup

1. Add `railway` to `CUP_WORLD_IDS`, and take `cupField.joining.test.ts` from +2 back to +1.
2. Give it a kart colour in `KART_TEAMS`, unlike the others' and not red. A deep plum (about `#8a3f8f`) looks
   free; it has not been run against the colour tests.
3. The seven racers are Daphne, Freddie, Maggie, Clyde, Pippa, Gilbert and Angus. **None has been tried in a
   kart.** Look first at Angus (antlers, and broad), Clyde and Daphne (long legs) and Maggie (a long tail).
4. The family that rides along is the five fawns: Dapple, Thistle, Heather, Conker and Bracken.
5. `vehicles.ts`: four store calls were agreed for the join with the harbour; there is a fifth, `boardVehicle`, for
   getting in. It needs the same `own`, then `line`, then wheels order.
6. Renumber the levels when the three worlds come together; mine are one block after the town's.
