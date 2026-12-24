# The Last Chapter: The Big Rescue: Implementation Plan

> **For agentic workers:** built inline by one builder, task by task, test first (superpowers:executing-plans). Nobody approves steps; decisions go in the ledger.

**Goal:** the end of the story, complete and playable, on `claude/last-chapter`: Milo flies out in Buttercup, wakes the eighteen sleepy clouds, brings all two hundred animals to Skylark Airfield, and everybody has a party and is in one photograph.

**Architecture:** the rules are pure functions in `src/game/chapter`; the game store holds the chapter while it is on (`chapter: {stage: "sea" | "party", …} | null`) and moves it on, `progress.chapter` keeps what is saved. `progress.world` stays `"airfield"` all through, so leaving, reloading and the menu need nothing new. `Scene` draws a `SeaScene` in place of the airfield while he is out, and the airfield itself in its evening colors at the party. What can be shared is shared: her flying rules, how Milo sits in her, the pads, the water, the sky, the friends' own models.

**Tech stack:** what the repository has. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-last-chapter-design.md`.

## Global constraints

- The rules in `CLAUDE.md`, all of them, in every task. The rules under "Anti-goals" of the spec.
- Exactly 200 animals to bring home, counted by a test. No number ever goes down, nobody is ever left behind.
- 10 XP an island, 65 for the photograph: 10,000 in all. Level 105 at 10,000. Four stickers: 206. The worlds, stars, games, levels and points of the nineteen islands stay as they are.
- At most 150 draw calls and 400,000 triangles in any picture, high graphics, 1280×720. No frame held up for more than a few milliseconds by what is got ready.
- The camera never rolls or turns faster than 180 degrees a second, but for a cut. Nothing flashes more than three times a second. No bang, alarm or clock.
- Each task: failing tests, code, green, breaks with `tools/breaks/break.py` or its like, lint, types, ledger, commit.

## Decisions every task relies on

**Who.** `cast.ts`: `Passenger {id, name, world, shape}`, where `shape` is `{friend: Species}`, `{little: LittleKind}`, `{marmot: …}`, `{pony: …}` or `{dragonfly: …}`; `passengersOf(world)` friends first, then guests, then little ones; `GUEST_WORLDS` are the eighteen. Lola's six lambs are `EXTRAS`, drawn and never counted.

**The sea.** `sea.ts`: middle at home (0, 0). Seven islands on a ring 130 m off and eleven on one 245 m off, in the order they open, Rainbow Forest ahead of him as he comes out of the cloud; radius 18. The sky's edge 315, its ceiling 40, nothing flat, so she never comes down. Each island is one round thing she is lifted over and one tall one she goes round: its highest thing, from `LANDMARKS`, that sticks out of its cloud. `SEA_WORLD` is made like any world from the airfield's definition with this sea in it, so that `Water`, `Sky`, `Milo` and `Particles` need no change; it is in no list of worlds.

**A flight.** `rescue.ts`: `SeaState` in, `{state, events}` out; `newSea(home, now)`, `tickSea(state, now, hands)`. An island is `asleep`, `waking`, `boarding`, then `home`. Snores and little ones are caught by coming near: reach 3.4 m, growing with every second about the island in which nothing was caught, until it comes by itself. After six quiet seconds she steers herself (`handsTowards`) to what is next. Islands half done stay half done while he flies; only whole ones are saved. Five snores on the first six islands, four on the next six, three on the last six.

**Little ones adrift**, `adrift.ts`, `adriftAt(world, i, time)`: low (beach, reef, harbour), heights (jungle, moon, peaks), tops (town, city, castle), round (valley, canyon, funfair), row (snow, savanna, railway), hiding (forest, meadow, garden).

**The parade.** `parade.ts`: the clouds fly where the rules of the parade say, which the drawing asks every frame; nothing in the rescue depends on it. On the open sea an arrow behind her path, two clouds a row; about a sleeping island a half ring 55 m off; at the great cloud a full ring. Seats: `seatsOn(world)`.

**The great cloud.** With the last island aboard the arrow points home. There the round button is Hooray!; three of them, or fifteen seconds, and it opens and she flies in by herself.

**The party.** `party.ts`: the real airfield and Milo on foot; nineteen family places on the runway, the apron and the grass; whoever is within 1.2 m of Milo steps aside; the nearest within 3.2 m says its name; a hop of his is a ripple of hops. `photo.ts`: gathering, the first click, "Where is Milo?", he stands on the star, the second click, The End.

**Getting there and away.** `Destination = WorldId | "sea" | "party"` is what `takeOff`, `travel` and the veil take. Open once the airfield's mission is complete, or with the grown-ups' switch. A twentieth ticket: to the sea until all eighteen are home, afterwards to the party. Suki asks him too. Flying it again begins with nobody aboard and changes nothing that is saved.

**Drawing the crowd.** One batch a family, built a step at a time in the background, the island he flies to first; each shape at four levels as in the Cup's field. They live in one module while the chapter is on, so that the sea hands them to the party.

## Files

New: `src/game/chapter/{cast,sea,snores,adrift,rescue,parade,seats,party,photo,words}.ts`, `src/components/canvas/chapter/{crowd,clouds,islets,snoreShapes,seaLook,partyLook,…}.ts`, `{SeaScene,Rescue,Party,…}.tsx`, `src/components/ui/chapter/*.tsx`, `src/styles/chapter.css`, each rules file with its test. `src/game/world/createWorld.ts`, moved out of `worlds.ts`.

Extended: `progression, save, dialogs, narration, balloonCard, gameStore, events, director, Scene, GameUI, WorldPicker, StickerBook, useBalloonFlight, generate-sounds`.

## Review focus

1. A child never touches anything, or only circles, or holds one button for minutes: the rescue still gets done, a little slower (Task 3).
2. Leaving, pausing, reloading, going to the menu or resetting at any moment of the chapter: nothing won is lost, and Milo stands on solid ground (Tasks 5, 7).
3. A save from before the chapter, one with everything done, a damaged one, and a page that opens with the switch on and nothing done (Task 5).
4. The party while its families are still being got ready, the photograph before everybody is there, on a slow phone (Tasks 6, 12).
5. On a small phone upright: is it to be seen where the next cloud is, and what the round button does (Tasks 13, 16)?

## Phase A: rules
### Task 1: `cast.ts`
- [ ] Tests: two hundred, each id once, everybody of every island in it, nobody from the airfield; names as the islands say them; Lola's lambs are extras.
### Task 2: `sea.ts`, `createWorld.ts`
- [ ] Tests: islands apart from each other and from the edge; her way from each to its neighbour is free; the landmark is the highest thing and higher than the cloud on it; the heights give shallows round each; flown over and into from everywhere she never touches anything and never comes down.
### Task 3: `snores.ts`, `adrift.ts`, `rescue.ts`
- [ ] Tests: any order; each pop the next note; a cloud wakes at the last; friends aboard one at a time; every little one in every one of the six ways can be caught, and comes by itself in the end; pilots (ace, steady, keys, late, backwards, idle, holding Up, holding Down) bring all eighteen home; half done islands keep; the same at 20, 30, 60 and 144 pictures a second; nothing after the end.
### Task 4: `seats.ts`, `parade.ts`
- [ ] Tests: nobody sits in anybody; clouds never closer to each other or to her than they are wide; they never jump; waiting ones leave the island free; the ring round the great cloud faces it.
### Task 5: progress
- [ ] `Progress.chapter {home, photo}`, `bringHome`, `takePhoto`, `isChapterOpen`, XP, level 105, four stickers, the save. Tests: 10,000 in all; old saves, damaged saves; nothing twice.
### Task 6: `party.ts`, `photo.ts`
- [ ] Tests: every family has room, nobody in a wall, water, a friend or Milo's way; the names; stepping aside and back; the photograph from every state, also while families still come, and by itself in the end; he is told where the star is.
### Task 7: the store
- [ ] `chapter`, `Destination`, `takeOff`, `travel`, `land`, `tickChapter`, `leaveChapter`, `cheer`; `quitToMenu`, `resetProgress`; cards wait at sea. Tests: Review focus 2.
### Task 8: `words.ts`, `dialogs.ts`
- [ ] Every event has words, none against the rules, none longer than its plate; Suki's invitation, Quinn's photograph, what everybody at the airfield says at the party.

## Phase B: drawing
### Task 9: the crowd's shapes and batches
### Task 10: clouds, faces, snores
### Task 11: the little islands
### Task 12: the sea scene, her, the camera, the parade
### Task 13: the party: evening look, lanterns, the crowd, soft lights, the photograph's steps
Each: model tests (triangle budget, colors, nothing inside anything), then pictures of the running game.

## Phase C: interface
### Task 14: the plate, the round map, the arrow, the pads, Hooray!, leaving, the veil, the twentieth ticket
### Task 15: name plate at the party, The End, the page of stickers, faces and art
Tests as for the airfield's; pictures at 844×390, 390×844, 640×360, 360×640 and 1280×720.

## Phase D: sounds
### Task 16: snore, pop, yawn, hop aboard, puff, the great cloud, the crowd's cheer, soft lights; tunes for the sea and the party; the director

## Phase E: finish
### Task 17: play it all by keyboard and touch, fix, measure on the production build, one fresh reader
### Task 18: README, both builds, main, page, zip, the full report
