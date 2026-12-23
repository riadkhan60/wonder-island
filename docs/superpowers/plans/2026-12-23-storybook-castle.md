# Storybook Castle (world 17) Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** add world 17, `castle` (the sixteenth on this branch), complete and playable, on `claude/world-17-castle`.

**Architecture:** plain data and pure functions in `src/game/world/castle`, one rules file per game in `src/game/logic`, started and ticked through the shared hub `activities.ts`; scene in `src/components/canvas/worlds/castle`; pads in `src/components/ui/play/CastlePads.tsx`. The pony keeps the kart's shape for the store, the camera and the wheel, and what is a pony's own (her gait, her leap) sits beside it in `DriveState.pony`.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-storybook-castle-design.md`. Brief: `docs/builders/BRIEF.md`.

## Global constraints

- The rules in `CLAUDE.md` and sections 3 and 6 of the brief, all of them, in every task.
- Shared files: our entries after the garden's, in one block; nothing else changed.
- 20 stars, 8 gems, 7 friends, 5 little ones, 6 games of 3 rounds, 6 job spots, 8 chimes: 625 XP. Opens at 210 stars. Levels 81–86 at 7360, 7460, 7565, 7665, 7770, 7875. On this branch: 16 worlds, 7880 XP, 86 levels, 166 stickers, 84 friends, 72 little ones, 68 games, 16 kinds of job.
- About 150 draw calls and 400,000 triangles at most.
- Phases A and B: how many tests of the shared lists fail is said, and falls. From the end of phase C tests, lint and types are clean at every commit.
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py`, lint, ledger, commit, push.

## Decisions every task relies on

**Ground.** `WORLD = {size 220, segments 192, islandRadius 88, deepWaterLimit -0.75, seed 20261223}`, level land at 1.6, North is −z. The moat is a ring between two rounded rectangles round (0, −8): outside half-widths 36 × 34, corner 14; inside 27 × 25, corner 10; bed −2, banks as the harbour's (level again 3.2 from the water). `moatDistance(x, z)` is negative in the water. The ford in the west (z = 3) has a bed of −0.45: stones across, and shallow enough to wade. Orchard Hill, middle (−8, −72), foot 14, 3.6 high. The park rolls gently away from the course, the moat and everything that stands.

**Course.** `COURSE = roundedLoop([(50,54,15), (61,14,24), (48,−14,15), (61,−44,13), (24,−63,16), (−8,−53,16), (−43,−63,13), (−61,−26,18), (−48,4,14), (−61,34,12), (−38,54,14)])`: 423 m, half-width 4.5, from the line at (2.9, 54) eastwards, so the castle is always on the left.

**Places.** Milo starts at (0, 72) looking north; the drive runs over the course to the great bridge (z 29.5 to 13.5) and the courtyard. Castle: gate towers, three corner towers and low walls; great hall (−6, −23.5), open to the south; library tower (17, −22), radius 6.5, open to the south; Percy's wall in the west; kitchen garden in the east; cushions south-west; north gate and bridge at x 7.8. Park: riding meadow x −38..−9, z 30..49; stables (30, 38); den and bubble pool round (−68, 3); maze round (68, −14); orchard on its hill. Brooks from the moat's south-west and north-east corners to the sea.

**Pony.** `pony.ts`. `Pony = {kart: Kart, mind: PonyMind}`; walk 2.4, trot 5, canter 8.5, gallop 12.5 m/s, a moment's settling at each; turning 2.4 to 0.95 rad/s; a hurdle is `{id, kind: "hedge"|"log"|"brook"|"fence", x, z, yaw, half, deep, high}`. A press is remembered for 1.8 s and becomes a leap at the right moment; too late is less than 0.24 s before it, and then she eases to 1.9 m/s and steps over. `PonyWorld = KartWorld & {hurdles}`.

**Words.** `storyWords.ts` holds every word, its letters by stone, its rhyme family and its picture's name; `canvas/worlds/castle/pictures.ts` and `ui/art/WordPicture.tsx` draw one list of flat shapes, `world/castle/pictures.ts`, in the scene and on the buttons. Letters in the scene are strokes of paint (`lettering.ts`), all twenty-six small ones.

**Games** are `start/tick/press` machines returning `{state, events}`, three rounds, always passed. What the four standing ones share (turns, rests, help after two tries or 25 quiet seconds, being told again after 12) is `castleGame.ts`. The hub's presses: `answerActivity(number)`, `pressActivity(left|right|up|down|go)`, `tapActivity(cell)`; the speaker is a press of its own, `say`.

| Game | Rules file | State the drawing reads |
|---|---|---|
| galloping | `gallopRace.ts` | pony, rivals, lap, hurdles in use, cue, place |
| reading | `royalOrders.ts` | pony, order, step, help |
| spelling | `moatLetters.ts` | word, rows of three letters, how far, dipping stone |
| rhyming | `rhymeBanners.ts` | the tower's banner, loose and hung banners, pick |
| telling | `storyTapestry.ts` | story, loose pictures, hung ones, playing |
| shelving | `castleLibrary.ts` | books on the shelf, loose book, pick or gap |

## Files

New: `src/game/world/castle/{config,sites,terrain,layout,scenery,pictures,index}.ts`; `src/game/logic/{pony,freeRide,castleSite,gallopRace,royalOrders,storyWords,castleGame,moatLetters,rhymeBanners,storyTapestry,castleLibrary,bubbleRide,castleWords}.ts`; `src/components/canvas/worlds/castle/**`; `src/components/ui/play/{CastlePads.tsx,castlePad.ts}`; `src/components/ui/art/{castleFaces,castleArt,WordPicture}.tsx`; `src/styles/castle.css`; `src/game/audio/castleSounds.ts`; `tools/play/scenarios/castle-*.js`; a test beside each.

Extended (entries only unless said): the shared files named in the harbour's and the garden's handovers.

## Review focus

1. Jump held down all the time, or tapped over and over: she still clears what is tapped for in time and never sticks (Task 3).
2. The Gallop ridden backwards, off the course, or not at all: the others wait, the way is told, and it can always be finished (Task 5).
3. The pony in the courtyard, on a bridge, in the ford or in the maze's gate: she can turn and get out, and Milo always hops down dry (Task 4).
4. An order half done, done in the wrong order, or done by accident on the way past: it is said what happened, and nothing is lost (Task 6).
5. No voice on the device: every game can be won from what is seen (Tasks 7–11 for the rules, 24 for the screen).

## Phase A: rules and data

### Task 1: the ground
Files: `castle/{config,sites,terrain}.ts`, `terrain.test.ts`; ids in `types.ts`. Gives `terrainHeight, coastRadius, pathDistance, moatDistance, COURSE, courseDistance, BROOKS, brookDistance`, the sites.
- [ ] Tests: level 1.6 at every site; moat bed under −1.5 all round but at the ford, where it is between −0.7 and −0.3; banks under 40°; the course dry, under 9° and at least 4 m from the moat's bank; hill over 4 m; sea all round at the edge of the map.
### Task 2: layout, scenery, registration
Files: `castle/{layout,scenery,index}.ts` + tests, `types.ts`, `worlds.ts`, `clearance.ts`, `test/places.ts`, `worlds.test.ts` and the other tests that count. Gives `STARS, NPCS, DRAGONETS, GEMS, SHUTTERS, CHIMES, BRIDGES, WALLS, wallRounds, HURDLES, MEADOW, supportHeight`.
- [ ] Tests: 20/7/5/8/6/8; everything on foot reached by `walkableFromStart`, the maze's middle and the courtyard too; three stars with `ride: "riding"` over hurdles, out of reach on foot and in reach of a leap; nothing solid on the course or within 7 m of a hurdle's either side; the shared world tests.
### Task 3: the pony
Files: `pony.ts` + test. Gives `PONY, standingPony, stepPony(pony, input, dt, world), hurdleAhead, gaitOf, backCentre`.
- [ ] Tests: four gaits in order with a settling at each; turns tighter the slower; a press anywhere from 1.8 s to 0.24 s before clears each kind of hurdle at every gait with room to spare; no press steps over and never stops; held down is one hop; the open is a small hop; the same ground covered at 30, 60, 90, 120 and 144 frames a second; 3,000 random moments never leave the dry land or stick.
### Task 4: the castle as a place to ride, and riding free
Files: `castleSite.ts`, `freeRide.ts` + tests, `vehicles.ts`, `gameStore.ts`. Gives `CASTLE_PONY_WORLD, DOMINO_HOME, PONY_RIDE, FREE_HURDLES`, play spots.
- [ ] Tests: up and down everywhere, over all three crossings; from 200 places Milo hops down dry and clear of everything; busy hands bring her to a stand; a riding star is caught by a leap.
### Task 5: the Castle Gallop
File: `gallopRace.ts` + test. Gives `startGallop(round, seed, now, tries), tickGallop(state, now, input, world), gallopGuide, riderPose, GALLOP`.
- [ ] Tests: seven friends every round, dragonets with Esme; 2, 2 and 3 laps with 4, 6 and 8 hurdles; a child who rides well can win and one who never brakes runs wide; a tenth of the speed, or standing half the time, still finishes, and comes first by the third try; backwards and standing still are told the way every 12 s; any place finishes; the same at five frame rates.
### Task 6: Royal Orders
File: `royalOrders.ts` + test. Gives `startOrders, tickOrders, ORDER_PLACES, orderText, ordersGuide`.
- [ ] Tests: every order is a true sentence of twelve words at most with one right doing; jumping the wrong fence or stopping at the wrong place says which it was; passing by is no answer; second before first is kept waiting, not lost; help reads the order out and shows the way after two tries or 25 s; every order can be done by a rider from anywhere.
### Task 7: words, stories, and what the standing games share
Files: `storyWords.ts`, `castleGame.ts` + tests. Gives `WORDS, FAMILIES, JOINED, STORIES, TITLES, rhymes(a, b)`, `play helpers`.
- [ ] Tests: each word short, lower-case, with one picture; none on the list of two spellings; no word one letter from a rude one (the list is kept scrambled in the test); families rhyme and nothing outside does; stories of 3, 4 and 5 sentences, each under 60 letters, none with a word from the list of frightening ones.
### Tasks 8–11: moat letters, rhyme banners, the tapestry, the library
One file and test each. Tests for each: deterministic from a seed; every round can be finished; every right answer is taken; a wrong one costs nothing and is told what happened and what to try; help on time; told again after 12 s; right places evenly spread over 600 deals; no deal shows a rude word across its stones; random presses for 3,000 moments, then right play, still finishes.
### Task 12: the hub
`types, activities, actionInput, vehicles, gameStore`. Tests: each starts, ticks, finishes, is kept the moment it is won, and sets Milo down; Space jumps on the pony and nowhere else.
### Task 13: the bubble
`bubbleRide.ts`, `gameStore.ts` + tests: den, courtyard and maze; never lower than the towers under it; down early at the next stop; always set down dry.
### Task 14: what everybody says
`castleWords.ts` and the entries in `minigames, actionWords, dialogs, narration, celebrations`. Tests: nothing to be read is given away by what is said first; every line fits; nobody says "wrong".
### Task 15: progress
`progression, about, save` + tests: the numbers above, titles for levels 81–86.

## Phase B: drawing
### Task 16: palette, look, ground colours, sky, water, the mown course, the brooks. ### Task 17: the castle, the stables, the den, the maze, Milo's book. ### Task 18: trees, hedges, flowers, cushions, shutters. ### Task 19: seven friends and the dragonet. ### Task 20: Domino, the seven ponies, the rider's view, jumps. ### Task 21: letters, pictures and the pieces and cameras of the four standing games; the meadow's things. ### Task 22: the bubble.
Each: model tests like the harbour's (triangle budget, grounded, colours from the palette), then pictures of the running game.

## Phase C: interface
### Task 23: faces, stickers, icons. ### Task 24: pads, cards and the speaker; play button; toasts; sticker book.
Tests: `castlePad.test.ts` (what each state shows). Pictures at the four sizes, and `games-fit` measured.

## Phase D: sound
### Task 25: tune, voices, hooves for each gait, game sounds; director entries; friends never talk over a word asked for.

## Phase E: finish
### Task 26: play everything by keyboard and touch at the four sizes, mend, measure, a fresh reviewer, merge `main`, handover, tell the coordinator.
