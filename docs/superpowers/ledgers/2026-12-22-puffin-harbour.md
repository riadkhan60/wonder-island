# Ledger: Puffin Harbour (world 14)

Plan: `docs/superpowers/plans/2026-12-22-puffin-harbour.md`

Setup: base is `main` at c4a0eb4; `npx tsc --noEmit -p .` gives the town's 17 errors and one for `LayoutProps`, a type Next writes when the game first runs.
Setup: Ruling: the bay is a closed rounded rectangle with a drawbridge over its mouth — the boat is kept in by a smooth edge it slides along, and Milo can walk the whole ring — if wrong, the map must be opened at one side.
Setup: Ruling: banks slope down to the water as stone or grass, with wooden wharves over them where games are played — the ground is a height map that cannot have a wall, and a wharf is a deck the game already understands — if wrong, the quays need meshes of their own.
Task 1: complete — `npx vitest run src/game/world/harbour` green.
Task 2: Ruling: a star that hangs over the water has `ride: "sailing"`, and the shared star tests leave those out of "above walkable ground" and check them by a test of their own — the harbour's three water stars are caught from the boat — if wrong, the three move ashore.
Task 2: Ruling: the shared "never out at sea" test looks at what Milo stands on, decks included, not the bare ground — the jetty stars hang over a deck over deep water — if wrong, those two stars move.
Task 2: complete but for one shared test ("gives the mission friend no play mat…"), which waits for the games' registration in Task 11 — `npx vitest run src/game/world`: 1795 passed, 1 failed (that one).
