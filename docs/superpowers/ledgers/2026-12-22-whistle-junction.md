# Ledger: Whistle Junction (`railway`)

Plan: `docs/superpowers/plans/2026-12-22-whistle-junction.md`

Design: Ruling: Milo's loop is the inner of two tracks and the race's rivals have the outer — engines cannot overtake on one track, and branches can only leave the inner one — if wrong, the race needs passing loops.
Design: Ruling: the tunnel's hill is a model with solids, not terrain — a height map cannot hold a tunnel, and shared tests keep slopes under 40 degrees — if wrong, Milo cannot climb that hill (the heather hill is there to climb).
Design: Ruling: every race finishes as passed, whatever the place — the brief says whoever comes last is cheered — if wrong, add a try-again as in the Canyon Cup.
Design: Ruling: the whole railway lies level — the engine's weight is felt in its starting and stopping — if wrong, gradients must be added to the rules.
Base: 7205 tests pass, lint clean, 18 type errors: the 17 that name the town, and `LayoutProps` in `src/app/layout.tsx`, which Next writes the first time the game is run.
Task 1: Ruling: the branch's forks moved a few units (L 4,4; R 36,4; N1 -10,-10; N2 4,-10; halts x -24, -10, 4, 12, 20, 28, 36) — so every bend is two equal arcs of radius 7 or more — if wrong, only coordinates in `tracks.ts` change.
Task 1: done — `npx vitest run src/game/world/railway/tracks.test.ts` 12 passed; breaks caught.
Task 2: done — `npx vitest run src/game/world` all but one (the friends' games, which come with Task 11); breaks caught.
Task 3: done — `railEngine.test.ts` 17 passed; breaks caught.
Task 4: Ruling: the engine shares the kart's store entry (`drive`), with its place on the rails beside it, and `vehicles.ts` picks the wheels' rules or the rails' — so every rule about vehicles (one at a time, left where it stands, no jobs from the seat) holds for it unasked — if wrong, `vehicles.ts` is the one place to change.
Task 4: done — `railDrive`, `vehicles`, `gameStore` tests; breaks caught.
Task 5: Ruling: round 1 and 2 are two laps and round 3 is three, about 80 to 130 seconds; a driver who only pulls Go still finishes, a few seconds later — if wrong, change `RACE.laps`.
Task 6: Ruling: near enough is 3, 2.4 and 2 numbers either side (about 2, 1.7 and 1.4 metres) — a stop from full speed is easily two metres out for small thumbs, and it never reaches the next number written — if wrong, change `NUMBER_STOP.near`.
Task 6: Ruling: the engine slows by itself a little past 0 and 100 — so the child stays where the numbers are — if wrong, take the limit out of `rolled`.
Task 9: Ruling: up and down turn the clock a whole hour in every round, left and right the round's own step — if wrong, change `CLOCK.turn`.
Task 10: Ruling: a train sent to another halt comes back and the plan is cleared, all but the arrow that was given — a fresh plan is easier to think about than a half-wrong one — if wrong, keep the arrows in `step`, phase `lost`.
Tasks 5 to 10: done — `loopRace`, `numberStop`, `railButtons` tests pass; every break caught (four gaps found by breaking were closed: the burst of steam, the easing off, the cousins' waiting, the soft stop at the ends of the numbers).
Task 11: Ruling: the engine's keys have a function of their own, `leversFor`, and `driveFor` is left as it was — the jump key is the whistle in the engine and a brake everywhere else — if wrong, join the two.
Task 11: done — cards, keys, presses and store; `railwayGames.test.ts` 12 passed.
Task 12: Ruling: the railway's words are in `railwayWords.ts`, not in `actionWords.ts` — that file is long and shared by three worlds being built at once — if wrong, move them.
Task 12: Ruling: numbers in the railway's words are figures — a child of six is matching them to the figures on the coaches, the line and the trucks — if wrong, `numberWord` spells up to twenty.
Task 13: Ruling: `cupField.joining.test.ts` now expects the newcomer and Whistle Junction to be the two worlds outside the cup — the race itself is untouched — if wrong, put the 1 back when the railway joins.
Task 13: done — 130 stickers, 68 levels, 6005 XP, 63 friends, 50 games; breaks caught.
Task 14: Ruling: the tracks, sidings, crossing boards, pit and buffers are one mesh made by a small flat-face builder (`mason.ts`) — thousands of faces in one draw call — if wrong, only the drawing changes
Task 14: done — palette, look, rails, world view registered
Task 15: done — oaks, poplars, bushes, churns, crates, stacks of sleepers; under 110,000 triangles in all
Task 16: Ruling: the hill beside the tunnel cannot be climbed (rounds as high as the hill) — a child can never be stuck on top of it — if wrong, solids.ts alone changes
Task 16: Ruling: the platform lies level with the ground, no step — trains, prams and small bunnies alike walk on; Milo can never be trapped below it — if wrong, a taller platform needs its own solid
Task 16: done — landmarks and what stops Milo; looked at from fourteen places at 1280x720, 40 to 88 draw calls, about 250,000 triangles with shadows, before the engine and the games
Task 17: done — seven friends and the fawn, looked at in the model viewer and in the running game
Task 18: done — singing sleepers and brass bells
Task 19: Ruling: the engines' cabs have no roof — Milo is seen from the camera behind him, and his ears fit — if wrong, train.ts alone changes
Task 19: Ruling: Milo's own engine is out of sight while a game is played standing by the line; Marigold and Bluebell pull the trains there — one engine is never in two places — if wrong, RailwayGames.tsx alone
Task 20: Ruling: in the last round of Tens and Ones, the second group of friends stands by the crossing and Maggie says so, where the plan had them on the train already — an empty train cannot seat them, and words must match the picture — if wrong, `seatsAskLine` and `crowdPlace`
Task 21: Ruling: Clyde waits at the west end of the number line, and nothing tall grows in front of the line or the yard (`OPEN_VIEWS`) — he and the trees stood before the numbers — if wrong, sites.ts
Task 22: Ruling: big numbers stand over the halts only while Plan the Route is on — the halts' own signs cannot be read from so far — if wrong, GamePieces.tsx
Task 19-22: done — looked at all six games in the running game at 1280x720, 800x360 and 360x640; up to 113 draw calls and 268,000 triangles; breaks caught
Task 23: done — phase B gate: main merged, looked at in the running game
Task 24: Ruling: `Push` and `useHold` are exported from Steering.tsx for the cab's levers; Go and Brake held together coast, as they cancel on the stick — one way of holding a pedal, not two — if wrong, TrainPad.tsx
Task 24: Ruling: in the first round of Station Clock only the hour buttons are shown, as only whole hours are asked — if wrong, `pressPad`
Task 25: Ruling: the railway's controls have a style file of their own, railway.css — other worlds' work goes on in hud.css — if wrong, move the rules there
Task 25: Ruling: held sideways, a phone shows the clock's card beside the clock — it hid the 12 — if wrong, railway.css
Task 26: Ruling: the faces and sticker pictures are in a file of their own, art/railwayArt.tsx, and the shared lists only name them — if wrong, nothing but where they are
Task 27: done — a script played all six games through three rounds with what a child has: by touch at 360x640 coupling, shunting and the race; with keys at 1280x720 chiming, routing and stopping (routing with its help lit at once). Hopped in, drove, hopped out and polished a bell by touch and by keys. Seen on the base: the sticker book cannot open while the town's stickers are missing (`BADGE_ART`), looked at with stand-ins that were not committed.
Phase C gate: 7604 tests pass, lint clean, 17 type errors (the town's; in director.ts also the railway's sounds, phase D)
Task 28: Ruling: an engine at rest makes no sound, and running it chuffs on a loop of its own (`engine-steam`); `EngineSound` has an optional `id`, the kart's when left out — a steam engine does not idle like a kart — if wrong, `steamSound`
Task 28: Ruling: the railway's sounds are chosen in railwaySounds.ts and the director only hands events to it — the director is long already — if wrong, nothing but where it is
Task 28: Ruling: the whistle, not the canyon's horn, ends a game — if wrong, `HOORAY`
Task 29: Ruling: the tune is a jig in D on a tin whistle, 20 bars, 24 s — no other world has a tune in threes with a whistle — if wrong, `railwayMusic`
Task 28-29: done — 18 sounds, a tune and an engine loop; no other sound file changed by a byte. Measured, not heard: this machine has no loudspeaker. Peaks 0.35-0.55 like the rest, slow attacks, the steam softened twice to sit near the other noises. Someone should listen.
Phase D gate: 7611 tests pass, lint clean, 17 type errors, all the base's; breaks caught
Task 30: done — `railway-whole.js` played the world on Milo's own feet at 1280x720: 5 fawns, 20 stars, 8 gems, 6 bells, 3 tunes, the last sticker, away by balloon and back, and the page loaded again, with everything kept. The games' rounds were given in that run; `railway-rounds.js` plays them. Two places the script reached only by coming at them from another side, as a child would walk round.
Task 32: a fresh reviewer read the branch: 12 findings, 11 put right and one (weak evidence in a script) noted. Breaks caught for each rule changed.
Task 32: Ruling: takes back Task 10's: the plan stays laid after it went astray, to be changed — the world's file asks for it and the reviewer was right — if wrong, clear `arrows` in `step`, phase `lost`.
Task 32: Ruling: an engine facing the way round the loop from which no points can be taken turns itself round as Milo climbs in, and a game hands it over facing the good way — otherwise a child could only circle — if wrong, `backToFront` in railwaySite.ts.
Task 32: Ruling: the way the points are set is shown three times over: an arrow on the track, a big one standing over the points, and the lit button — the one on the track hides behind the engine — if wrong, `PointsSign`.
Task 32: Ruling: the tunnel's whistle board stands after the bend, not before it — "Full steam ahead!" must not be said before a bend — if wrong, `WHISTLE_BOARDS`.
Task 32: Ruling: the cousins are quicker in rounds 2 and 3 (9.2 and 9.5), so holding Go all the way no longer wins, and braking and whistling does — every place is still cheered — if wrong, `RACE.pace`.
Task 32: Ruling: past 100 counts as 100; every press of +10, +1 and the clock counts however quick — a child is not told "This is 100, back up to 100" and taps are for counting — if wrong, numberStop.ts, tensTrain.ts, stationClock.ts.
Task 31: Ruling: the ground is a grid of 160, not 192; small things beside the line cast no shadow; pebbles and grass are not drawn during Plan the Route — it cost up to 431,000 triangles and 162 draw calls on the high setting — if wrong, config.ts and Decor.tsx.
Task 31: the cost on the high setting at 1280x720 (`railway-cost.js`): at most 372,284 triangles. 153 draw calls in Plan the Route, seen from high up with all in view; 138 or fewer everywhere else measured. The 113 and 268,000 written earlier were on the setting the test browser picks by itself, not high.
Merge: main's town screens; `playButton` now takes the town's `vehicle`, and mine is an entry in its list. Two of the town's tests counted everything after the town as the town's, and 12 kinds of job: now up to `railway-star`, and 13.
Phase E gate: 7712 tests pass, lint clean, 5 type errors, all the town's sounds in director.ts.
Task 31: Ruling: on a screen wider than it is high, what was asked stands at the left for the clock and the route, and at the right for the yard, not under the plate — there it covered halts 3 to 5, two trucks and the 12 — if wrong, the `activity__talk` rules in railway.css and the cameras in playKit.ts.
Task 31: measured again after the cameras changed: 372,284 triangles at most; Plan the Route 159 draw calls (over the "about 150", accepted), 138 or fewer elsewhere. Yard and route played through three rounds by touch at 800x360. Suite again: 7712 pass, lint clean, 5 type errors (the town's).
Task 28: Ruling: the ticket and the champion sticker are brick coral `#ffbfa8`, not pale gold, which was 0.018 from the beach's — asked for by the coordinator; a test keeps it 0.05 from every other world — if wrong, `WORLD_ART` in Stickers.tsx.
Last look: the finished world was looked at closely once more, from in front of things and from behind them, and five things that did not look right were put right.
Last look: Ruling: a whistle board is the yellow of the whistle's button, with the button's own whistle on it — the old one, black in a red ring, could be taken for a pistol, and its post stood before the picture — a test keeps its mouth short and its hole in it — if wrong, `WHISTLE_SIGN` and `buildWhistleBoard`.
Last look: Ruling: the tunnel's mouth is a ring of stones down to the ground, with a lower wall at each side that goes down with the hill, and none of it has a back or a side — the hill ended suddenly beside the wall, and loose stones hung in the air when the camera was inside the hill — if wrong, `layMouth` in landmarks.ts.
Last look: Ruling: the edges of the paths and of the cinders are softer than a square of the ground, and no stones are painted under the tracks, whose own ballast covers the ground — with squares of 160 to a side, sharper edges showed as rows of teeth — if wrong, `paintGround` in look.ts.
Last look: Ruling: the big arrow over the points is drawn with the material for signs, bright whatever the light — it stood in its own shade, grey on a pale sky — only the picture shows this, no test does — if wrong, `PointsSign` in Engines.tsx.
Last look: 7725 tests pass, lint clean, 5 type errors (the town's); every break caught, after one gap was closed: a long thin mouth on the whistle went unnoticed at first. The cost is as it was: 372,420 triangles at most, 159 draw calls in Plan the Route, 138 or fewer elsewhere.
