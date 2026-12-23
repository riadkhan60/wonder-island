# Skylark Airfield (world 19, `airfield`) Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** add world 19, `airfield`, complete and playable, with a plane that Milo flies himself, on `claude/world-19-airfield`.

**Architecture:** plain data and pure functions in `src/game/world/airfield`, one rules file per game in `src/game/logic`, started and ticked through the shared hub `activities.ts`; scene in `src/components/canvas/worlds/airfield`; pads in `src/components/ui/play/AirfieldPads.tsx`. The plane keeps the kart's shape (`Plane extends Kart`), so the store, the camera and the wheel serve both; what differs is its step.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-skylark-airfield-design.md`. Brief: `docs/builders/BRIEF.md`.

## Global constraints

- The rules in `CLAUDE.md` and sections 3 and 6 of the brief, all of them, in every task.
- Shared files: our entries after the fair's, in one block; more than an entry is one line that calls a file of ours.
- 20 stars, 8 gems, 7 friends, 5 little ones, 6 games of 3 rounds, 6 job spots, 8 chimes: 625 XP. Opens at 240 stars. Levels 99–104 at 9235, 9335, 9440, 9540, 9645, 9750. Island: 19 worlds, 9,755 XP, 104 levels, 202 stickers, 105 friends, 87 little ones, 86 games, 19 kinds of helping job, 112 karts in the Cup.
- About 150 draw calls and 400,000 triangles at most, high graphics, 1280×720, from the air with the whole island in the picture as well.
- The camera never rolls or whips, not in a loop either. Nothing falls on anyone. Nobody crashes.
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py`, lint, ledger, commit. In phases A and B the lists the world is missing from fail: the ledger says how many.

## Decisions every task relies on

**Ground.** `WORLD = {size 250, segments 200, islandRadius 98, deepWaterLimit -0.75, seed 20261224}`; level land at 1.6. North is −z. The runway lies west to east, middle (0, −8), 112 by 14. North of it the World Garden: a lagoon at sea level, middle (0, −61), 108 by 58, with the continents as slabs 0.28 m to a degree. South of it the apron, two round hangars in line along z 17 (middles x −36 and 36, radius 8.5, 18 long, open to the west and the east), the terminal, the tower, and Milo's start at (0, 66). West: the windmill hill. East: the pine wood with the nest-house. South-west: the pier. South-east: the lighthouse on its rock. `continents.ts`: `CONTINENTS` (id, name, outlines, middle, animal), `continentAt(x, z)`, `shoreDistance(x, z)`.

**Plane.** `plane.ts`: `Plane extends Kart {pitch, lean, loop, wish}`; `airborne` is "in the air", `lift` how fast she climbs. On the ground she rolls by the kart's own rules in a lower gear, over water too; faster than `PLANE.fly` with Go held she is up. In the air the pedals are Up and Down; speed wants to be `cruise − 0.8 · lift`; `AirSpace {floor(x, z, y), flat(x, z), rounds, obstacles, edge, ceiling}`; `floor` takes her height, so that a hangar is ground to one flying in it and a roof to one flying over it. She rises for what is ahead before she is there. The loop is only drawn (`planePose`); the rules' place goes straight on. `freePlane.ts` as `freeHover.ts`: out on the ground at once; on deep water she taxis to the shore first; in the air Milo jumps and she flies herself to the bay nearest him.

**Parachute and fan.** Two optional parts of `Pull` in `locomotion.ts`: `chute {opens, falls, drifts}` (whoever falls further than `opens` metres floats) and `fans` (columns of air that lift). Clouds are thin round decks high up: `WorldDef.clouds`, solid from above only.

**Games** are `start/tick/press` machines returning `{state, events}`, three rounds, always passed.

| Game | Rules file | Rule in one line | State the drawing reads |
|---|---|---|---|
| zooming | `ringRace.ts` | free flight round a course; how far is measured along it and only forwards; a ring gives a push | planes, far, lap, place, next ring, which are lit |
| drawing | `skyDrawing.ts` | her height holds itself; puffs in counting order; a wrong one pops and grows again | puffs, how many done, the smoke so far |
| posting | `worldPost.ts` | her height holds itself; let go over the right continent and the parcel lands there | parcels, where one would land, what lies where |
| spotting | `photoFlight.ts` | a photo is right when the asked thing is under her | what is asked, how it is turned, what is under her |
| landing | `highLow.ts` | call the plane the rule asks for; each flies as high as its number | planes, numbers, who has landed, the rule |
| balancing | `levelLoad.ts` | crates times steps out are the same on both sides | crates in each hold, how the plane tips |

`drawing`, `posting` and `spotting` share `lowFlight.ts`: she flies on by herself at one height and pace, the child turns her, and after a quiet while she steers herself towards what is asked. `landing` and `balancing` are played standing, by `fairGame.ts`.

**The race.** Three courses (`courses.ts`), each its own loop with rings: north over the World Garden; south round the lighthouse and the windmill, high and low; south through both hangars. The race begins in the air: all come up to the line together by themselves, and at the word the child has her.

**Stars.** Fourteen on foot, one on a cloud (`ride: "fan"`), five in the air (`ride: "flying"`).

## Files

New: `src/game/world/airfield/{config,sites,continents,terrain,courses,layout,scenery,index}.ts`; `src/game/logic/{plane,freePlane,airfieldSite,lowFlight,ringRace,skyDrawing,worldPost,photoFlight,highLow,levelLoad,airfieldActivities,airfieldWords}.ts`, each with its test; `src/components/canvas/worlds/airfield/**`; `src/components/canvas/characters/airfieldFriends.ts`; `src/components/ui/play/{AirfieldPads.tsx,airfieldPad.ts}`; `src/styles/airfield.css`; `src/game/audio/airfieldSounds.ts`; `tools/play/scenarios/airfield-*.js`.

Extended: the shared files listed in `docs/builders/handover/funfair.md`, and `logic/locomotion.ts` (chute, fans), `world/types.ts` (`clouds`, `fans`), `canvas/world/Colliders.tsx` (clouds).

## Review focus

1. A child holds Down, or Up, or nothing, or a turn, for minutes, anywhere: she never hits, stops in the air, leaves the sky or goes through anything (Task 3).
2. Milo gets out over the sea, over a roof, inside a hangar, in a loop, at the edge of the sky, and there is always dry land under his feet in the end, and a plane near enough to walk to (Tasks 3 and 4).
3. A child who flies the course backwards, cuts across, or circles: told where to go, no lap won by it, never stuck (Task 5).
4. Everything a friend says about up and down, left and right, bigger and smaller, near and far is what the picture shows (Tasks 5 to 10).
5. On a low picture rate or a slow phone she flies the same way and hits the same rings (Task 3, 5).

## Phase A: rules and data

### Task 1: the ground, the continents
`config, sites, continents, terrain` + tests. (Drafted with a map before its tests, as the shape had to be seen; the tests are proved by breaking it.)
- [ ] Tests: level at every site, along the runway and on the apron; paths dry and under 30°; nothing dry steeper than 45°; every continent dry with its shore wadeable all round, seven of them, each middle in its own outline, north above south; the sea all round; the pier and the lighthouse reach what they should.
### Task 2: layout, scenery, registration
`layout, scenery, index` + tests, `types, worlds, clearance, test/places`, the shared world tests.
- [ ] Tests: 20/7/5/8/6/8; everything not in the sky reachable on foot; nothing hard on the runway, the apron, in a hangar, on a path or on a continent; nothing tall under the courses.
### Task 3: the plane
`plane, airfieldSite` + tests.
- [ ] Tests: lifts off within 14 m on land and water and never under `fly`; level with nothing pressed; quicker down, slower up; comes down softly wherever it is flat and never faster than 1.5 m/s; held up over everything else; through each hangar both ways and over it; 3,000 random flights never inside anything, never past the edge or the top, never slower than 6 m/s in the air; the loop comes back to where she is; the same at 30 to 144 frames a second.
### Task 4: getting in and out, the parachute, the fan and the clouds
`freePlane, locomotion, vehicles, types` + tests.
- [ ] Tests: out from every spot of a grid over the island and the sea at three heights: Milo comes to dry land; she comes to a bay within 12 s; a jump or a bounce opens no parachute; the fan lifts to the first, second and third cloud; stepping off floats down at 2.2 m/s; no other world's jumps change.
### Task 5: Ring Race. ### Task 6: low flight and Sky Drawing. ### Task 7: World Post. ### Task 8: Photo Flight. ### Task 9: High and Low. ### Task 10: Level Load.
One file and test each. Tests for each: the same from the same seed; every round finishes with right play, with wrong play first, and with no play but the help; help comes on time and is true from every state; the right answer is in every place and of every rank about equally often over 400 draws; rounds differ as the design says; the same at 30 to 144 frames a second. The race also: no lap by a short cut; a child who lets go half the time finishes; the rivals wait.
### Task 11: the hub
`airfieldActivities, activities, actionInput, vehicles, gameStore, types` lists. Tests: each starts, ticks, finishes, sets Milo down; a round is kept the moment it is won.
### Task 12: words
`airfieldWords, minigames, actionWords, dialogs, narration, celebrations` + tests: every event of every game has words; no line longer than the pads allow; nothing in them against the rules.
### Task 13: progress
`progression, about, save` + tests: the island's numbers above.

## Phase B: drawing
### Task 14: palette, look, sky, ground colours, runway, apron, paths. ### Task 15: the World Garden: slabs, hedge animals, lagoon. ### Task 16: hangars, tower, terminal, windmill, lighthouse, pier, nest-house, Milo's home. ### Task 17: trees and small things, the fan and the clouds. ### Task 18: seven friends and the glider. ### Task 19: pinwheels, propellers, music box. ### Task 20: the plane, Milo in her, his parachute, the flying view, the field of eight. ### Task 21: pieces and cameras of the six games.
Each: model tests (triangle budget, grounded, colours from the palette), then pictures of the running game, from the ground and from the air. Task 17 measures the whole island from 30 m up.

## Phase C: interface
### Task 22: faces, sticker art, icon. ### Task 23: pads and overlays, play button, toasts, sticker book, nineteen tickets.
Tests as in the fair's plan. Pictures at the four sizes and 375×553, 390×664.

## Phase D: sound
### Task 24: tune, voices, her engine, the wind, game sounds; director entries; whole rounds played with the voice's own clock.

## Phase E: finish
### Task 25: the Canyon Cup with 112 karts. ### Task 26: play everything by keyboard and touch at the four sizes, fix, measure on the production build, one fresh reader, README, both builds, main, page, zip, report.
