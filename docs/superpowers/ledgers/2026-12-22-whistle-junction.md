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
