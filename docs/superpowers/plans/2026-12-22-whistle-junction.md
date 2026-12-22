# Whistle Junction implementation plan

**Goal:** add world 13, Whistle Junction (`railway`): a country railway with a steam engine to drive, six
games, Daphne's five fawns, and everything else a world has.

**Spec:** `docs/superpowers/specs/2026-12-22-whistle-junction-design.md`. **Pattern:** Builder's Town and
Turbo Canyon, file by file, except that the vehicle runs on a graph of tracks.

## Constraints on every task

- The rules in `CLAUDE.md` and section 6 of the brief: in shared files, add entries after the town's and
  change nothing else.
- Test first, then break the code on purpose with `tools/breaks/break.py`.
- After each task: its tests, `npx eslint` on what changed, ledger line, commit, push. After each phase:
  the whole suite, the type check (only errors that name `town`), merge `origin/main`, message.

## Decisions every task relies on

**Friends:** `daphne` deer (mission), `freddie` ferret (`steaming`), `maggie` magpie (`coupling`), `clyde`
horse (`stopping`), `pippa` porcupine (`shunting`), `gilbert` rooster (`chiming`), `angus` moose
(`routing`). `RailwayGameId` is that list of six; `RAILWAY_GAMES` in that order; `TRAIN_GAMES` (played in
the engine) = `steaming`, `stopping`. Fawns (`fawn`): dapple, thistle, heather, conker, bracken.
Job `polish` (`railway-bell-1..6`); chimes `sleepers` (`railway-sleeper-1..8`).

**Island:** radius 88, size 224, 192 segments, ground level 1.6 (`BASE_HEIGHT`), a heather hill in the
south-west with a star on top. Milo starts at (0, 60) facing north; his carriage house, the balloon, the
signpost, the mailbags and the trunks are round him, south of the line.

**Tracks** (x east, z south; every rail lies at the ground's level height):

- The loop Milo drives (inner): corners x -54/54, z -46/38, bends of radius 15. The fast line (outer), for
  the race's other engines: corners x -58/58, z -50/42, radius 19.
- Direction: "forward" round the loop is east along the south side, then north, west and south.
- The branch leaves the loop at (6, 38) and runs to A (20, 20). A: left to L (0, 4), straight to C (20, 4),
  right to R (38, 4). L: left to N1 (-14, -10), straight to N2 (0, -10). C: straight to N3 (20, -10), right
  to halt 6. R: left to halt 6, straight to halt 7. N1: left to halt 1, straight to halt 2. N2: straight to
  halt 3, right to halt 4. N3: left to halt 4, straight to halt 5. Halts 1-5 end at z -27 (x -26, -14, 0,
  10, 20), halt 6 at (29, -10), halt 7 at (38, -12). Two halts (4 and 6) can be reached two ways.
- The shed line leaves the loop at (-54, -4) and ends on the turntable at (-40, 4), before the shed.
- The number line is the loop's north side, x -36 (0) to 36 (100): 0.72 units to a number.

**Places:** station (-16, 28) with its platform along the loop; level crossing at x 0; clock tower
(-30, 29); goods yard x -48..-28, z 10..21; signal box (29, 27); viaduct over the stream at (56, -21); pond
(43, -24); tunnel hill round (-56, -20); fern bed (-38, -28); music corner (41, 22).

**The engine** (`src/game/logic/railEngine.ts`): `{ edge, along, way, facing... }` on a graph; top speed 11,
gathers speed at 2.4, brake 5, coasts at 0.7, backs up at 3.5. Bends of the loop are good for 8, the branch
for 5: faster than that the engine wobbles and slows itself below it. It stops by itself at a line's end.

**Presses** reuse `ActivityPress` (`left right up down go`); the whistle is the jump key; `KartInput` stays
as it is and the engine's input adds an optional `whistle`.

**Help:** `glow` after 2 slips or a quiet spell, as in the town. **Slips** say what happened and what to try.

## File map

Create: `src/game/world/railway/{config,sites,tracks,terrain,layout,scenery,index}.ts` with tests;
`src/game/logic/{railGraph,railEngine,railDrive,railwaySite,loopRace,tensTrain,numberStop,tenYard,
stationClock,routePlan}.ts` with tests; `src/components/canvas/worlds/railway/*`;
`src/components/ui/play/TrainPad.tsx`, `railwayPad.ts`; `tools/play/scenarios/railway-*.js`.

Modify (entries only): the files the town's plan lists in its file map, plus `railwayWords.ts` hooked into
`actionWords.ts`.

## Phase A: rules and data

1. Types, config, sites, tracks (graph and loops), terrain. Tests: tracks join smoothly end to end; no bend
   tighter than 6; level ground under every rail; viaduct over deep water; island shape.
2. Layout, scenery, index, registration, clearance; shared world tests extended. Tests: everything in reach
   on foot; nothing stands within 2 of a rail but what spans it; tunnel open; finds spread out.
3. `railGraph`, `railEngine`: go, coast, brake, back up, points, ends, turntable, bends, whistle.
4. `railDrive`, `vehicles`, store: hop in at the station, drive, hop out anywhere, fly away and back.
5. Loop Line Race. 6. Stop at the Number. 7. Tens and Ones Train. 8. Ten Truck Yard. 9. Station Clock.
10. Plan the Route. Each: start, tick, press, result, glow; every round always finishable; presses while
    something moves are let go by; same seed, same round.
11. Hub, minigames, keys, store.
12. Words: `railwayWords`, dialogs, narration, celebrations.
13. Progress, stickers, levels, saves, about. **Gate.**

## Phase B: drawing

14. Palette, look, world view; tracks and paths. 15. Models and scenery. 16. Landmarks and what stops Milo.
17. Shared pieces: chimes, job, music box colours. 18. The seven friends and the fawn.
19. Engine, Milo in the cab, camera. 20-22. The six games' pieces and cameras. 23. Look at it all. **Gate.**

## Phase C: interface

24. What each game shows (`railwayPad`, `actionPad`). 25. Train pad and button pads, CSS. 26. Faces,
stickers, book, toasts, play button. 27. Play all six at four sizes. **Gate.**

## Phase D: sound

28. Sounds (`railChuff`, `railWhistle`, `railClank`, `railWobble`...), director. 29. The tune. **Gate.**

## Phase E: finish

30. Whole world by scenario, saves, flying on and back. 31. Drawing cost. 32. Review, merge, handover.
