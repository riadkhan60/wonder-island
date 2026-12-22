# Puffin Harbour (world 14) Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** add world 14, `harbour`, complete and playable, on `claude/world-14-harbour`.

**Architecture:** plain data and pure functions in `src/game/world/harbour`, one rules file per game in `src/game/logic`, started and ticked through the shared hub `activities.ts`; scene in `src/components/canvas/worlds/harbour`; pads in `src/components/ui/play/HarbourPads.tsx`. The boat has a step function of its own but keeps the kart's shape, so the store, the camera and the wheel serve both.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-puffin-harbour-design.md`. Brief: `docs/builders/BRIEF.md`.

## Global constraints

- The rules in `CLAUDE.md` and sections 3 and 6 of the brief, all of them, in every task.
- Shared files: our entries after the town's, in one block; nothing else changed.
- 20 stars, 8 gems, 7 friends, 5 little ones, 6 games of 3 rounds, 6 job spots, 8 chimes: 625 XP. Opens at 165 stars. Levels 63–68 at 5485, 5585, 5690, 5790, 5895, 6000. Island: 13 worlds, 6005 XP, 68 levels, 63 friends.
- About 150 draw calls and 400,000 triangles at most.
- Type errors left at the end name only `town` (and Next's generated `LayoutProps` before a first run).
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py`, lint, ledger, commit, push.

## Decisions every task relies on

**Ground.** `WORLD = {size 220, segments 192, islandRadius 88, deepWaterLimit -0.75, seed 20261222}`; level land at 1.6. The bay is a rounded rectangle, middle (0, −15), half-widths 44 × 39, corner 12; `bayDistance(x, z)` is negative inside. The bank falls from 1.6 at +3.2 to 0.3 at +0.5 (under 38°), then to a bed of −2.4. The mouth is a channel 16 wide north of the bay. Puffin Rock is a round islet at (−25.5, −23.5), radius 7.5.

**Decks** are `BridgeSpec`s: the drawbridge across the mouth (z −64, 28 long), the footbridge to the Rock, two wharves along the south shore (Fair Shares in the west, the berths in the east) and five jetties. `landings` = the five jetties: south, east, north, west, rock.

**Chart.** 4 × 4 squares of 17, columns A–D from the west (middles ±25.5, ±8.5), rows 1–4 from the south (10.5, −6.5, −23.5, −40.5). A3 is the Rock: never asked for. North is −z.

**Boat.** `boat.ts`: `Boat extends Kart {drift}`; thrust against drag (top 8.4 m/s, a glide of about 15 m), turning only with way on, drift to the outside of the turn that dies away, reach 1.3. Kept in by `BoatWater.edge(x, z)` (how far inside, and which way is in) and round things. `freeSail.ts`: as `freeDrive.ts`, but getting out sails the boat to a landing by itself and sets Milo on the jetty; it never takes longer than 12 s, after which the boat is simply there.

**Games** are `start/tick/press` machines returning `{state, events}`, three rounds, always passed. `sailing` and `charting` are boat games. The others are played from a control spot and take the hub's existing presses: `answerActivity(number)`, `pressActivity(left|right|up|down|go)`, `tapActivity(cell)`.

| Game | Rules file | State the drawing reads |
|---|---|---|
| sailing | `regatta.ts` | boats, next buoy, lap, place |
| charting | `captainsCompass.ts` | boat, clue, target, stops, help |
| paying | `harbourShop.ts` | price, given, coins on the counter, help |
| sharing | `fairShares.ts` | left on the quay, crates per boat, question |
| mooring | `measureBerth.ts` | boat length, units laid, unit size, berths, question |
| tallying | `tallyCatch.ts` | what is ashore, marks per kind, question |

## Files

New: `src/game/world/harbour/{config,sites,terrain,layout,scenery,index}.ts` + tests; `src/game/logic/{boat,freeSail,harbourSite,regatta,captainsCompass,harbourShop,fairShares,measureBerth,tallyCatch}.ts` + tests; `src/components/canvas/worlds/harbour/**`; `src/components/ui/play/{HarbourPads.tsx,harbourPad.ts}`; `tools/play/scenarios/harbour-*.js`.

Extended (entries only unless said): `world/{types,worlds,clearance}.ts`, `logic/{vehicles,activities,actionInput,actionWords,minigames,dialogs,narration,celebrations,progression}.ts`, `state/{gameStore,events}.ts` (the store calls the boat's own tick where the vehicle has one), `config/about.ts`, `audio/{audio,director}.ts`, `scripts/generate-sounds.mjs`, `canvas/characters/friendParts.ts`, `canvas/lib/palette.ts`, `canvas/world/{chimeModels,jobModels,Jobs}`, `canvas/worlds/index.ts`, `ui/art/{Faces,Stickers}.tsx`, `ui/play/{actionPad,playButton,MinigameOverlay,Toasts,ActivityOverlay,Steering}`, `ui/screens/StickerBook.tsx`, and the tests that count worlds.

## Review focus

1. Milo gets out in the middle of the bay, or behind the Rock: he is always set down dry (Task 3).
2. The child leaves the wheel alone in the regatta or sails the wrong way: the race waits, and ends when he does (Task 4).
3. The child presses "Pay" with nothing down, or fills the counter: a kind word, never a jam (Task 6).
4. The boat pinned between a jetty and the shore can always back out (Task 3).
5. A talk or a card opens while the boat has way on: it glides to a stop and nothing is lost (Task 3).

## Phase A: rules and data

### Task 1: the ground
Files: `harbour/{config,sites,terrain}.ts`, `terrain.test.ts`; `types.ts` ids only as needed. Gives `terrainHeight, coastRadius, pathDistance, bayDistance, WORLD, sites`.
- [ ] Tests: level 1.6 at every site; bay bed < −2 over the regatta ring; banks < 40° above 0.3; sea all round at the edge of the map; Rock dry; mouth open to the sea; paths dry; the ring can be walked but for the mouth.
### Task 2: layout, scenery, registration
Files: `harbour/{layout,scenery,index}.ts` + tests, `types.ts`, `worlds.ts`, `clearance.ts`, `test/places.ts`, `worlds.test.ts`, `jobs.test.ts`, `music.test.ts`. Gives `STARS, NPCS, PUFFLINGS, GEMS, NETS, CHIMES, JETTIES, WHARVES, supportHeight…`.
- [ ] Tests: 20/7/5/8/6/8; everything on foot reachable by `walkableFromStart`; three water stars inside the boat's water and `ride: "sailing"`; the shared world tests.
### Task 3: the boat
Files: `boat.ts`, `freeSail.ts`, `harbourSite.ts` + tests, `vehicles.ts`, `gameStore.ts`.
- [ ] Tests: gathers way slowly, glides on, cannot turn standing, drifts outwards, backs up, never leaves the water in 2,000 random pushes, bump keeps some way, from any open point reaches a landing and steps out dry, busy hands glide to a stop.
### Tasks 4–9: regatta, compass, shop, shares, berth, tally
One file and test each. Tests for each: deterministic from a seed; every round can be finished with right play; wrong play costs nothing and says what happened; help comes on time; rounds differ as the design says; no state is a dead end (random presses for 3,000 moments, then right play, still finishes).
### Task 10: the hub
`activities.ts`, `actionInput.ts`, `vehicles.ts`, `gameStore.ts`, `types.ts` lists. Tests: each starts, ticks, finishes, sets Milo down.
### Task 11: words
`minigames, actionWords, dialogs, narration, celebrations` + tests.
### Task 12: progress
`progression, about, save` + tests: 13 worlds, 6005 XP, 68 levels, 63 friends, twelve badges.

## Phase B: drawing
### Task 13: palette, look, ground colours, water ropes, sky. ### Task 14: buildings and wharves. ### Task 15: trees and small things. ### Task 16: seven friends and the puffling. ### Task 17: floats, nets, music box, burrow. ### Task 18: the boat, its wake, driving view. ### Task 19: pieces and cameras for the two boat games. ### Task 20: pieces and cameras for the four quay games.
Each: model tests like the town's (triangle budget, grounded, colours from the palette), then pictures of the running game.

## Phase C: interface
### Task 21: faces and sticker art. ### Task 22: pads, chart and overlays; play button; toasts; sticker book.
Tests: `harbourPad.test.ts` (what each state shows), existing `actionPad`/`playButton` tests extended. Pictures at the four sizes.

## Phase D: sound
### Task 23: tune, voices, water and game sounds; director entries.

## Phase E: finish
### Task 24: play everything by keyboard and touch at the four sizes, fix, measure, merge `main`, handover, tell the coordinator.
