# Ledger: Puffin Harbour (world 14)

Plan: `docs/superpowers/plans/2026-12-22-puffin-harbour.md`

Setup: base is `main` at c4a0eb4; `npx tsc --noEmit -p .` gives the town's 17 errors and one for `LayoutProps`, a type Next writes when the game first runs.
Setup: Ruling: the bay is a closed rounded rectangle with a drawbridge over its mouth — the boat is kept in by a smooth edge it slides along, and Milo can walk the whole ring — if wrong, the map must be opened at one side.
Setup: Ruling: banks slope down to the water as stone or grass, with wooden wharves over them where games are played — the ground is a height map that cannot have a wall, and a wharf is a deck the game already understands — if wrong, the quays need meshes of their own.
Task 1: complete — `npx vitest run src/game/world/harbour` green.
Task 2: Ruling: a star that hangs over the water has `ride: "sailing"`, and the shared star tests leave those out of "above walkable ground" and check them by a test of their own — the harbour's three water stars are caught from the boat — if wrong, the three move ashore.
Task 2: Ruling: the shared "never out at sea" test looks at what Milo stands on, decks included, not the bare ground — the jetty stars hang over a deck over deep water — if wrong, those two stars move.
Task 2: complete but for one shared test ("gives the mission friend no play mat…"), which waits for the games' registration in Task 11 — `npx vitest run src/game/world`: 1795 passed, 1 failed (that one).
Task 3: Ruling: `Vehicle` has an optional `own` (its own tick and hop-out), used by the boat alone; a boat asked to let Milo out sails itself to the nearest landing — he cannot swim, and must never be set down in deep water — if wrong, only `freeSail.ts` changes.
Task 3: complete — boat, harbourSite and vehicles tests green; breaks caught (one gap, the footbridge, closed).
Task 4: Ruling: the rivals are three small boats, Teacup, Marigold and Thistle, each with a gull at the tiller, not the harbour's friends — the friends stay at their places on the quay — if wrong, only their pictures change.
Task 4: Ruling: every place finishes the round; the buoy that ends a lap is the last one, and either side of a buoy will do — if wrong, one test and `marked()`.
Task 4: complete — `npx vitest run src/game/logic/sailingGames.test.ts` green.
Task 5: Ruling: a stop counts only with the go pedal let go, so bumping along the rock is no wrong answer — if wrong, one condition.
Task 5: complete — same file, green; breaks caught.
Tasks 6–9: Ruling: what the four quay games share (turns, rest, help after two tries or 25 quiet seconds, always finished) is in one file, `quayGame.ts`, with one test file `quayGames.test.ts` — if wrong, it can be split.
Tasks 6–9: complete — `quayGames.test.ts` green; breaks caught (one gap, crates enough for one more each, closed).
