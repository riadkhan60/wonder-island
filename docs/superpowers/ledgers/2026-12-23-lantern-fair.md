# Ledger: Lantern Fair (world 18)

Plan: `docs/superpowers/plans/2026-12-23-lantern-fair.md`

Setup: base is `claude/worlds-13-15-joined` at bf52c0b; nothing on `origin/main` that it lacks.
Task 1: Ruling: the ground, the run and a first ball were drafted with a map and a rolling trial before their tests — the shape of a land has to be seen, and a fork that teaches has to be timed — if wrong, nothing: thirteen breaks prove the tests that came after.
Task 1: Ruling: the fork is in the east, not in the north, and its short way is a grassy one over the hilltop — on slopes alone the short way kept winning, as a hill gives back what it took and Milo pushes all the while; smooth ground and an early drop make the long way 2 seconds quicker, which a child can see and be told truly — if wrong, one number (`BALL.drag`) and the heights.
Task 1: Ruling: the fair's own Milo-house, the balloon and the start are south of the run, and the promenade crosses the channel — the first thing a child does is walk down into the run and up again, so they know at once what it is — if wrong, three numbers in `sites.ts`.
Task 1: complete — `npx vitest run src/game/world/funfair` 17 passed; breaks caught: 13 of 13.
Task 2: Ruling: the six soft animals are helping places that turn into bouncers, through `job.bounce` and `springyThings` in `world/bouncers.ts` — a list of bouncers that are not there yet would be walls and room-takers to every shared test — if wrong, one field and one small file.
Task 2: Ruling: the start is three metres further south than drafted, the music corner beside the promenade and not on it — the shared tests want the balloon ahead of the start on level ground and the stones off the paths — if wrong, nothing.
Task 2: Ruling: every star can be reached on foot; five of them lie in the run or the dish, where the ball goes — no child is kept from finishing by a way of moving they do not like — if wrong, `ride` on those stars.
Task 2: Ruling: the windmill stands in the middle of the golf green for good, and is what the second round's ball has to go round — one thing on the green to learn, not two — if wrong, one landmark.
Task 2: complete — `npx vitest run src/game/world` all but one passed (Paco has no game until the words of task 12); breaks caught: 14 of 14 (one gap found and closed: crowns over the run, whatever the seed).
