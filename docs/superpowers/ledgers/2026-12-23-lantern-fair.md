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
Whole suite after task 2: 115 tests fail, all of them lists that wait for the fair's faces, models, words, music, card and icons; every other test passes. That number must fall to nothing by the end of phase C.
Task 3: Ruling: the ball's stand is on the crest of the run's bank and not beside the path — one push sends it down into the run and off the way the race goes, which is the first thing a child will try — if wrong, one place in `sites.ts`.
Task 3: Ruling: the ball rolls on the height grid the ground is drawn from, not on the true heights — it touches what a child sees it touch, and costs a phone next to nothing — if wrong, one line in `fairSite.ts`.
Task 3: Ruling: with nobody steering, Milo runs on along the run by himself — a four-year-old who only holds Go still gets all the way round, and one who steers has it all in their own hands — if wrong, `channel` in `fairSite.ts`.
Task 3: Ruling: the big dish is smooth inside, like the run — it is there to roll round in — if wrong, one line.
Task 3: complete — `npx vitest run src/game/logic/{ball,fairSite,freeRoll,vehicles}.test.ts src/game/world/funfair` all passed; breaks caught: 16 of 16 (four tests tightened to do it). A lap takes 45.2 s at a full push, 51.4 s at two fifths of one, 45.6 s with nobody steering; the long way at the fork is quicker by 1.7 s, by 2.3 s at three fifths.
