# Cogwheel City (world 16) Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** add world 16, `city`, complete and playable, on `claude/world-16-city`.

**Architecture:** plain data and pure functions in `src/game/world/city`, one rules file per game in `src/game/logic`, started and ticked through the shared hub `activities.ts`; scene in `src/components/canvas/worlds/city`; pads in `src/components/ui/play/CityPads.tsx`. The hover racer has a step function of its own but keeps the kart's shape, so the store, the camera and the wheel serve both.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-cogwheel-city-design.md`. Brief: `docs/builders/BRIEF.md`.

## Global constraints

- The rules in `CLAUDE.md` and sections 3 and 6 of the brief, all of them, in every task: each game's tests hold a case for every kind in section 6 that can happen in it.
- Shared files: our entries after the garden's, in one block; nothing else changed. More than an entry is one line that calls a file of ours.
- 20 stars, 8 gems, 7 friends, 5 little ones, 6 games of 3 rounds, 6 job spots, 8 chimes: 625 XP. Opens at 195 stars. Levels 81–86 at 7360, 7460, 7565, 7665, 7770, 7875. Island: 16 worlds, 7,880 XP, 86 levels, 166 stickers, 84 friends, 72 little ones, 68 games, 16 kinds of helping job.
- About 150 draw calls and 400,000 triangles at most (high graphics, 1280×720).
- Not ours: the Canyon Cup, the balloon's card, `README.md`, other worlds, build scripts.
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py`, lint, ledger, commit, push.

## Decisions every task relies on

**Ground.** `WORLD = {size 220, segments 192, islandRadius 91, deepWaterLimit -0.75, seed 20261223}`; the whole city is level at 1.6 (gentle rises only on the coast outside the race road). The canal runs along z = 4 from the west sea to the water wheel at x = −47: water 5.2 wide, banks 2.2 either side, bed −0.5, so Milo can wade it anywhere and the racer floats over it. North is −z.

**Places** (x, z). Start (0, 64) looking north. South, outside the race road: Copper Pot (−11, 62.5), balloon (13, 58), signpost (5.5, 57), Glass Garden (−36, 63), Jett's hangar (38, 63) with the racer's bay on the road's south side. Avenue x = 0 from z 60 to 18, a moving pavement at x = ±3.6 (north on the east side, south on the west). Switch Square (0, 6), radius 12, its board at the north side. Gear Works (−38, −7), board on its south front; water wheel (−46, 4); the rooftop train of gears stands in the plane z = 13.5 from the wheel to the avenue. Sorting House (37, −7), belt in front. Robot Yard (−34, −44), tiles of 1.8, 7 × 6. Beam court (0, −43) with the Tower of Mirrors (0, −62) behind it, its balcony 8 up. Music corner (33, −47). Letter House (−13, 31). East park with the flat gear (27, 27); the coil to bounce on (−33, 30). All boards face south, and their cameras stand south of them.

**Race road.** `roundedLoop`, about 430 a lap, half width 4.7, driven east along the south straight, then north: Hangar Bend, the wiggle in the east, Tower Turn, the short bend in the north-west, the long west straight with the canal across it, Garden Corner, home. Start line where the avenue meets the straight's middle. Marks round the lap keep anyone from cutting it.

**Hover racer.** `hover.ts`: a kart's shape plus one memory (`HoverMemory`: slide, push, hop asked for, time in the air). Top 15.5 m/s on the road, 11 on paving and grass, 7 on water; slide = the speed × the turn, dying at 1.7 a second, a third of what dies turned into going forward; turns on the spot; boost strip = 1.35 × for 1.2 s; a hop lifts 1.6 and clears 14 at speed; asked for up to 0.8 s early at the canal it waits for the edge. Bumps are soft and keep some way. Deep water turns it back. `freeHover.ts` joins it to the store through `vehicles.ts` (`kind: "hover"`).

**Hop** is the one new control: the jump key and a button by the pedals, `ActivityInput.hop` and one optional member of `Vehicle.own`. Braking is then the down key and the brake pedal, as in the digger.

**Games** are `start/tick/press` machines returning `{state, events}`, three rounds, always finished. `hovering` is the race. The other five are played standing up, from presses (`left|right|up|down|go`), numbers and taps, and share `workbench.ts`: whose turn, a quiet reminder after 10 s and again after every next one (never while a friend is `talking`), the lit button, help after two tries, a won round kept before the cheer.

| Game | Rules file | State the drawing reads |
|---|---|---|
| hovering | `hoverCup.ts` | racers, lap, place, the bend called, whether to hop, boosts caught |
| coding | `robotOrders.ts` | yard, hand, row, times over, robots, the card being done, help |
| gearing | `gearTrain.ts` | pegs, sizes, tray, which way and how fast each turns, question, help |
| wiring | `brightSparks.ts` | board (wires, gates, lamps), the thing in the gap, where the spark got to |
| beaming | `beamCourt.ts` | mirrors' turns, the beam's path, how awake each flower is |
| sifting | `sortMachine.ts` | the thing at the gate, the boxes, rules on offer, the machine's own rule |

**Rides.** `letterTube.ts` (shape of `cableRide.ts`): two stations, 12 s, carried and filmed. `movers.ts`: how fast the ground carries whoever stands at a place (two pavements, one flat gear); `Player.tsx` adds it to his step and leaves it out of his footsteps.

## Files

New: `src/game/world/city/{config,sites,circuit,terrain,layout,scenery,index}.ts` + tests; `src/game/logic/{hover,freeHover,hoverCup,workbench,robotOrders,gearTrain,brightSparks,beamCourt,sortMachine,letterTube,movers,cityWords}.ts` + tests; `src/game/audio/citySounds.ts`; `src/components/canvas/worlds/city/**`; `src/components/canvas/characters/cityFriends.ts`; `src/components/ui/play/{CityPads.tsx,cityPad.ts}`; `src/components/ui/art/{cityFaces,cityArt}.tsx`; `src/styles/city.css`; `tools/play/scenarios/city-*.js`.

Extended (entries only unless said): `world/{types,worlds,clearance}.ts`, `logic/{vehicles,freeDrive,activities,actionInput,actionWords,minigames,dialogs,narration,celebrations,progression}.ts`, `state/gameStore.ts` (the tube as the cable car, the hop), `config/about.ts`, `audio/{audio,director}.ts`, `scripts/generate-sounds.mjs`, `canvas/characters/{friendParts,Player}`, `canvas/lib/palette.ts`, `canvas/world/{chimeModels,jobModels,Jobs}`, `canvas/worlds/index.ts`, `ui/art/{Faces,Stickers}.tsx`, `ui/kit/Icon.tsx`, `ui/play/{actionPad,playButton,MinigameOverlay,Toasts,ActivityOverlay,Steering}`, `ui/screens/StickerBook.tsx`, and the tests that count worlds.

## Review focus

1. Missing the hop, stopping on the water, turning round in the canal: always a way up either bank (Task 3).
2. Leaving the wheel alone, driving backwards round the lap, a tenth of the speed: the race is still finished by the third time of asking (Task 4).
3. A row of cards that never ends, or a robot walked against a wall: every row is over in a known number of steps (Task 5).
4. Two answers that are both right (gears, switches, mirrors, rules): the game takes any that works, or draws only questions with one (Tasks 6–9).
5. Getting off the moving pavement, the flat gear and the balcony by foot at any moment (Tasks 2 and 10).

## Phase A: rules and data

### Task 1: the ground
Files: `city/{config,sites,circuit,terrain}.ts` + tests. Gives `terrainHeight, coastRadius, canalDistance, CIRCUIT_TRACK, roadNearest, WORLD, sites`.
- [ ] Tests: level at every site; canal bed between the wading depth and the water, banks under 45°; the road level but for the canal, inside the coast, never nearer itself than two widths, its bends no tighter than the racer can take at two thirds of its speed; sea all round at the edge of the map; walking from the start reaches everywhere.
### Task 2: layout, scenery, registration
Files: `city/{layout,scenery,index}.ts` + tests, `types.ts`, `worlds.ts`, `clearance.ts`, `test/places.ts`, `worlds.test.ts`, `jobs.test.ts`, `music.test.ts`. Gives `STARS, NPCS, JOEYS, GEMS, ROBOTS, CHIMES, HOUSES, BOOSTS, supportHeight…`.
- [ ] Tests: 20/7/5/8/6/8; everything on foot reachable; three driving stars over the road or the canal at a hop's height; nothing solid on the road, on a path, in a game's room or before its camera; the shared world tests.
### Task 3: the hover racer
Files: `hover.ts`, `freeHover.ts` + tests, `vehicles.ts`, `freeDrive.ts`, `gameStore.ts`.
- [ ] Tests: glides on, slides to the outside and gathers it in again, turns on the spot, boost, hop, hop asked early, soft bumps, never stuck in 2,000 random pushes, out at any moment by speed, backwards and against a wall, the same at 30–144 frames a second.
### Task 4: the Hover Cup ### Task 5: Robot Orders ### Task 6: Gear Train ### Task 7: Bright Sparks ### Task 8: Bounce the Beam ### Task 9: the Sorting Machine
One file and test each (`workbench.ts` with Task 5). Tests for each: deterministic from a seed; every round can be finished with right play; a wrong try costs nothing and says what happened; every hint is true from every state met in random play; told again after each quiet spell; answers spread over places and ranks; no state is a dead end; the same at 30–144 frames a second.
### Task 10: the rides
`letterTube.ts`, `movers.ts` + tests, `gameStore.ts`, `Player.tsx`.
### Task 11: the hub
`activities.ts`, `actionInput.ts`, `types.ts` lists. Tests: each game starts, ticks, finishes and sets Milo down; presses go where they should.
### Task 12: words
`cityWords.ts`, `minigames, actionWords, dialogs, narration, celebrations` + tests.
### Task 13: progress
`progression, about, save` + tests: 16 worlds, 7,880 XP, 86 levels, 84 friends, twelve badges.

## Phase B: drawing
### Task 14: palette, look, ground colours, road, canal, sky ### Task 15: landmarks and houses ### Task 16: everything that turns (wheel, gears, pavements, flat gear, robots strolling) ### Task 17: trees and small things ### Task 18: seven friends and the joey ### Task 19: cogs, clockwork robots, music box, Copper Pot, letter tube ### Task 20: the racer, all eight of them, the driving view ### Task 21: pieces and cameras for Robot Orders and Gear Train ### Task 22: for Bright Sparks, Bounce the Beam and the Sorting Machine
Each: model tests like the garden's (triangle budget, grounded, colours from the palette), then pictures of the running game.

## Phase C: interface
### Task 23: faces and sticker art ### Task 24: pads, cards and overlays; Hop button; play button; toasts; sticker book
Tests: `cityPad.test.ts` (what each state shows), `actionPad`/`playButton` tests extended, `city-fit.js` measured at the four sizes. From the end of this phase every test, lint and types are clean, and `npx next build` works.

## Phase D: sound
### Task 25: tune, hum, gears, puff, sparks and bells; who speaks when (nothing to be heard is talked over)

## Phase E: finish
### Task 26: play everything by keyboard and touch at the four sizes, fix, measure ### Task 27: one fresh reviewer, mend, merge `main`, handover, tell the coordinator
