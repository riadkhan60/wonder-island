# Lantern Fair (world 18, `funfair`) Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** add world 18, `funfair`, complete and playable, on `claude/world-18-funfair`.

**Architecture:** plain data and pure functions in `src/game/world/funfair`, one rules file per game in `src/game/logic`, started and ticked through the shared hub `activities.ts`; scene in `src/components/canvas/worlds/funfair`; pads in `src/components/ui/play/FunfairPads.tsx`. The ball has a step function of its own but keeps the kart's shape, so the store, the camera and the wheel serve both.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-lantern-fair-design.md`. Brief: `docs/builders/BRIEF.md`.

## Global constraints

- The rules in `CLAUDE.md` and sections 3 and 6 of the brief, all of them, in every task.
- Shared files: our entries after the garden's, in one block; nothing else changed. More than an entry is one line that calls a file of ours.
- 20 stars, 8 gems, 7 friends, 5 little ones, 6 games of 3 rounds, 6 job spots, 8 chimes: 625 XP. Opens at 225 stars. Levels 81–86 at 7360, 7460, 7565, 7665, 7770, 7875. Island: 16 worlds, 7,880 XP, 86 levels, 166 stickers, 84 friends, 72 little ones, 68 games, 16 kinds of helping job.
- About 150 draw calls and 400,000 triangles at most, high graphics, 1280×720. What glows is a bright colour and a painted pool of light, never a lamp.
- Nothing flashes: a light changes over a second or more, and not at all with reduced motion. The camera never rolls or whips.
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py`, lint, ledger, commit, push. In phases A and B the lists the world is missing from fail: the ledger says how many.

## Decisions every task relies on

**Ground.** `WORLD = {size 220, segments 192, islandRadius 91, deepWaterLimit -0.75, seed 20261223}`; the meadow lies at 1.8. The lake is round, middle (0, 2), radius 15. The run is sunk into the ground: `run.ts` says where it goes (`RUN_TRACK`, 431 m, clockwise; `SHORT_TRACK`, 87 m, along the hilltop in the east), how high its floor lies, how wide it is (half 4.3; 6.6 in the bowl) and how its bends lean; `nearestOnRun`, `onRun`. `along` 0 is the starting line at (−15, 56), heading west. The coaster crosses over the run at z 35. North is −z. The dish at (−27, 38) is a bowl for rolling about in.

**Ball.** `ball.ts`: `Ball extends Kart {drift}`; Milo's push fades out at 9.6 m/s, so only a slope makes it quicker (13 to 14 m/s after the long way's drop); smooth lining loses little, grass more. `BallWorld extends KartWorld {channel?}`: with nobody steering, Milo runs along the channel he is in. Standing still is standing still on any slope. `freeRoll.ts`: as `freeDrive.ts`, with the ball's step. `fairSite.ts` is where the rules meet the world: `FAIR_GROUND: BallWorld`, `BALL_HOME`, `RACE_COURSE`, the places the standing games are played from.

**Games** are `start/tick/press` machines returning `{state, events}`, three rounds, always passed. `marbling` is rolled. The five others are played standing, use `quayGame.ts` (turns, rest, help after two tries or 25 quiet seconds) and take the hub's presses `left | right | up | down | go`, `answerActivity(number)` and `tapActivity(cell)`; `tiling` adds the presses `turn` and `next`.

| Game | Rules file | Rule in one line | State the drawing reads |
|---|---|---|---|
| marbling | `marbleRun.ts` | laps along the run, either way at the fork; progress only counts from where it was | balls, far, lap, place, the way each took |
| coasting | `coasterHills.ts` | the car gets over hill *i* (from 1) if it is no higher than the start less *i* steps | hills in order, the one held, start, where the car is |
| putting | `lanternGolf.ts` | the ball rolls so many stripes as the strength; walls send it off as it came; the mill lets it out a quarter turn on | ball, hole, aim, strength, bed, mill |
| tossing | `hoopToss.ts` | hoops on pegs of 2, 3, 5 and 10 add up to the total exactly | hoops on each peg, total, how many hoops |
| wheeling | `bigWheel.ts` | four friends a quarter of the wheel apart; so many quarters, this way or that | turn of the wheel, who sits where, what is asked |
| tiling | `stageTiles.ts` | every tile of the set, no gap, nothing over the edge; then count the squares | floor, tiles laid, tile in hand and how it is turned |

**Rides for fun.** `fairRides.ts`: the helter-skelter (about 10 s down) and the carousel (two turns, about 25 s); a place, a heading and a pose by the clock; any press ends one at once.

**The helping job** is `pump`: six big soft animals lie flat; once pumped up, each is something to bounce on for good. A bouncer gets one optional field, `job`: it springs once the job at that place is done.

**Stars.** All twenty can be reached on foot; three lie in the run or the dish, where a ball rolls through them. No new kind of `ride`.

## Files

New: `src/game/world/funfair/{config,sites,run,terrain,layout,scenery,index}.ts` + tests; `src/game/logic/{ball,freeRoll,fairSite,fairRides,marbleRun,coasterHills,lanternGolf,hoopToss,bigWheel,stageTiles,funfairWords}.ts` + tests; `src/components/canvas/worlds/funfair/**`; `src/components/ui/play/{FunfairPads.tsx,funfairPad.ts}`; `src/styles/funfair.css`; `src/game/audio/funfairSounds.ts`; `tools/play/scenarios/funfair-*.js`.

Extended (entries only unless said): `world/{types,worlds,clearance}.ts`, `logic/{vehicles,activities,actionInput,actionWords,minigames,dialogs,narration,celebrations,progression}.ts`, `state/{gameStore,events}.ts` (the store also keeps a ride for fun beside the cable car's), `config/about.ts`, `audio/{audio,director}.ts`, `scripts/generate-sounds.mjs`, `canvas/characters/{friendParts.ts,Player.tsx}` (a bouncer that waits for its job), `canvas/lib/palette.ts`, `canvas/world/{chimeModels,jobModels,Jobs}`, `canvas/worlds/index.ts`, `ui/art/{Faces,Stickers}.tsx`, `ui/kit/Icon.tsx`, `ui/play/{actionPad,playButton,MinigameOverlay,Toasts,ActivityOverlay}`, `ui/screens/StickerBook.tsx`, `src/app/globals.css`, `src/test/places.ts`, and the tests that count worlds.

## Review focus

1. Milo gets out of the ball at speed, on the side of a bend, against a tent, in the bowl: it stops first, he is set down on his feet, and it is there when he comes back (Task 3).
2. A child leaves the run in the middle of the race, cuts across the fair or goes the wrong way: told where to go, never stuck, no lap won by a short cut (Task 4).
3. Every word a friend says about what happened (how high the car got, how far the ball rolled, who came down) is what the picture shows (Tasks 5 to 9).
4. Lights: nothing changes quickly, low graphics as bright as high (Tasks 14 to 19).
5. Tiles that cannot be finished from where they lie: help says which to take up, and it is always true (Task 9).

## Phase A: rules and data

### Task 1: the ground and the run
Files: `funfair/{config,sites,run,terrain}.ts`, `run.test.ts`, `terrain.test.ts`. Gives `terrainHeight, coastRadius, pathDistance, lakeDistance, nearestOnRun, onRun, runFloor, runHalf`. (Drafted with a map before its tests, as the shape had to be seen; the tests are proved by breaking it.)
- [ ] Tests: level at every site; paths dry and under 30°; nothing dry steeper than 45° and little over 38°; the channel is a channel all the way round (its middle lower than both sides, no step along it, never under water); its bends lean inwards; the long way drops before the short one; the two ways meet the run without a step; the sea all round; the lake can be waded out of.
### Task 2: layout, scenery, registration
Files: `funfair/{layout,scenery,index}.ts` + tests, `types.ts`, `worlds.ts`, `clearance.ts`, `test/places.ts`, and the shared world tests. Gives `STARS, NPCS, BATLINGS, GEMS, SOFT_ANIMALS, CHIMES, BUILDINGS, supportHeight…`.
- [ ] Tests: 20/7/5/8/6/8; everything reachable by `walkableFromStart`; nothing hard in the run, on a path, on the dish or on a green; the shared world tests.
### Task 3: the ball
Files: `ball.ts`, `freeRoll.ts`, `fairSite.ts` + tests, `vehicles.ts`.
- [ ] Tests: quicker down than on the level, slower up; rolls on and settles; stays where it stands on every slope of the island; the brake stops it on any of them; backs up; turns on the spot; softly turned aside, never through anything, never into the lake or the sea in 2,000 random pushes; out of it from any spot, by key at speed, backwards and hard against something; follows the run with nobody steering; the same at 30 to 144 frames a second; the long way at least a second quicker than the short one.
### Task 4: Marble Run Laps. ### Task 5: Build the Coaster. ### Task 6: Lantern Golf. ### Task 7: Hoop Toss. ### Task 8: The Big Wheel. ### Task 9: Tile the Stage.
One file and test each. Tests for each: the same from the same seed; every round can be finished with right play; wrong play costs nothing and says what happened; help comes on time and is true from every state; the right answer is in every place and of every rank about equally often over 400 draws; rounds differ as the design says; no state is a dead end (3,000 random presses, then right play, still finishes); the same at 30 to 144 frames a second. The race also: no lap by a short cut; a child who stands still half the time finishes; the rivals wait.
### Task 10: rides for fun
`fairRides.ts` + test: starts and ends on the ground, never faster than 5 m/s, no step in place or heading, ends at once when asked.
### Task 11: the hub
`activities.ts`, `actionInput.ts`, `vehicles.ts`, `gameStore.ts`, `types.ts` lists. Tests: each starts, ticks, finishes, sets Milo down; a round is kept the moment it is won.
### Task 12: words
`funfairWords.ts`, `minigames, actionWords, dialogs, narration, celebrations` + tests: every event of every game has words; no longest line over the limit the pads allow; nothing in them against the rules.
### Task 13: progress
`progression, about, save` + tests: the island's numbers above.

## Phase B: drawing
### Task 14: palette, look, sky, ground colours, the run's lining, paths, pools of light. ### Task 15: the big wheel, helter-skelter, carousel, stage, hoop tent, golf, coaster, Hanging House, Milo's tent, lantern poles and strings. ### Task 16: trees and small things. ### Task 17: seven friends and the batling. ### Task 18: lanterns that sing, soft animals, music box. ### Task 19: the ball, Milo running in it, the driving view, the field of eight. ### Task 20: pieces and cameras for the six games. ### Task 21: the two rides.
Each: model tests (triangle budget, grounded, colours from the palette), then pictures of the running game. Task 14 measures how bright a friend, a star and a path are on low graphics against the meadow's.

## Phase C: interface
### Task 22: faces, sticker art, icon. ### Task 23: pads and overlays, play button, toasts, sticker book.
Tests: `funfairPad.test.ts` (what each state shows, the longest line), `actionPad`/`playButton` tests extended. Pictures at the four sizes and 375×553, 390×664.

## Phase D: sound
### Task 24: tune, voices, the ball's roll, game sounds; director entries; whole rounds played with the voice's own clock.

## Phase E: finish
### Task 25: play everything by keyboard and touch at the four sizes, fix, measure on the production build, one fresh reader, merge `main`, handover, tell the coordinator.
