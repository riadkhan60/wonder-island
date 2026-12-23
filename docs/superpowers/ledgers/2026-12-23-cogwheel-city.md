# Ledger: Cogwheel City (world 16)

Design: `docs/superpowers/specs/2026-12-23-cogwheel-city-design.md`. Plan: `docs/superpowers/plans/2026-12-23-cogwheel-city.md`.

- Setup: Ruling: Robot Orders' "3 times" is a whole row done three times over, not a card that repeats the next one — finding the part that repeats is the idea of a loop, three times one step is only counting — if wrong, one round of `robotOrders.ts`.
- Setup: Ruling: a row or a train that is not right yet is called "a prototype" — the brief asks for a word a child can be proud of — if wrong, one word in `cityWords.ts`.
- Setup: Ruling: no magnets game — six games are asked for and the starting list fills them — if wrong, none.
- Setup: Ruling: the robots are Tock and Tick — on no list, and short enough for a child to read — if wrong, two names.
- Setup: Ruling: the family lives in the Copper Pot, a gum tree in a giant flowerpot, not among the inventions — a koala belongs in a gum tree, and it is seen from the first step — if wrong, one landmark.

## Phase A

- Task 1: done — `npx vitest run src/game/world/city`: 16 passed; 16 breaks, all noticed after one more test (level inside the ring).
- Task 1: Ruling: the city is dead level inside the race road and only the green outside it rolls — streets, tiles, belts and a gliding racer all want level ground — if wrong, `rolling()` in `terrain.ts`.
- Task 1: Ruling: the race goes east from the avenue and round with the city on its left, 437 a lap, with two right-hand bends among the left ones — a lap that only turns one way is dull to steer — if wrong, the corners in `sites.ts`.
- Task 1: Ruling: the canal is shallow enough to stand in — a child who misses the bridge or the hop is wet to the knees, never stuck — if wrong, `CANAL.bed`.
