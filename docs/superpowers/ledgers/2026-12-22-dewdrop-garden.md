# Dewdrop Garden: ledger

Base, checked before any code: `npx vitest run --maxWorkers=3` 7205 passed in 194 files; `npx eslint .`
clean; `npx tsc --noEmit -p .` 17 errors, all naming the town (after `npx next typegen`, which a
fresh checkout needs: without it there is one more, for `LayoutProps`).

- Design: Ruling: "How it grows" is left out and Beat and Rest takes its place — Jungle Falls already has the same life stories in Fern's game — if wrong, one game to swap, its host stays.
- Design: Ruling: the mount is Shimmer, Darcy's sister — Darcy must always be at her place to be talked to — if wrong, a name to change in the words.
- Design: Ruling: Pond Laps is passed whenever it is flown — the lesson is steering in three dimensions — if wrong, one line in its rules.
- Order of work: Ruling: the world's data and each game's rules are committed as they are finished, and the entries that join them to the island (types, lists, words, hub) in one commit once the drawing and the interface have their share of them — joining the ids alone turns 65 drawing and interface tests red, and every commit must be green — if wrong, nothing but the order of the commits. Until then `tsc` misses the garden's names in `types.ts`.
- Task 1 done: the land. `npx vitest run src/game/world/garden` 27 passed; breaks caught: shallow pond, no bar under the pads, rolling ground under a place.
- Task 2 done: what stands on it. Breaks caught: pads too far apart, a low tall pot, stems too near, reeds on the pads' line; one not caught (flower heads growing into each other) now has a test over six seeds.
- Task 3 done: flying Shimmer. `npx vitest run src/game/logic/dragonflyFlight.test.ts` 21 passed; 14 breaks tried, 12 caught at once, two gaps closed (set down inside something; flying herself through the flowers).
- Task 3: Ruling: she also drifts backwards, slowly, for a stick pulled back — a child nose to nose with a pot can always leave it — if wrong, one number.
- Task 3: Ruling: asked to land, she flies the last bit by herself and takes no steering — a few seconds, and Milo always ends on his feet — if wrong, let the child steer meanwhile.
- Tasks 4 to 9 done: the six games' rules. `npx vitest run src/game/logic/{pondLaps,seedRows,doubleDew,matchingWings,petalCake,beatAndRest}.test.ts` 61 passed; 34 breaks tried, 29 caught at once, five gaps closed.
- Task 4: Ruling: the help comes after two missed rings, not two in a row, and stays for three rings — a child who never goes up or down flies through every other ring and would never get help — if wrong, two numbers.
- Task 4: Ruling: a lap is counted along the course and only near it — a short way over the middle would leave the rings out — the way back is shown after three seconds; if wrong, one distance.
- Task 9: Ruling: the light waits for the child's first tap instead of counting them in — a count-in hurries — if wrong, one phase to add.
