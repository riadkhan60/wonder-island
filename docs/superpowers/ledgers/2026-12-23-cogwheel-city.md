# Ledger: Cogwheel City (world 16)

Design: `docs/superpowers/specs/2026-12-23-cogwheel-city-design.md`. Plan: `docs/superpowers/plans/2026-12-23-cogwheel-city.md`.

- Setup: Ruling: Robot Orders' "3 times" is a whole row done three times over, not a card that repeats the next one — finding the part that repeats is the idea of a loop, three times one step is only counting — if wrong, one round of `robotOrders.ts`.
- Setup: Ruling: a row or a train that is not right yet is called "a prototype" — the brief asks for a word a child can be proud of — if wrong, one word in `cityWords.ts`.
- Setup: Ruling: no magnets game — six games are asked for and the starting list fills them — if wrong, none.
- Setup: Ruling: the robots are Tock and Tick — on no list, and short enough for a child to read — if wrong, two names.
- Setup: Ruling: the family lives in the Copper Pot, a gum tree in a giant flowerpot, not among the inventions — a koala belongs in a gum tree, and it is seen from the first step — if wrong, one landmark.

## Phase A

- Task 1: done — `npx vitest run src/game/world/city`: 16 passed; 15 breaks, all noticed after one more test (level inside the ring).
- Task 1: Ruling: the city is dead level inside the race road and only the green outside it rolls — streets, tiles, belts and a gliding racer all want level ground — if wrong, `rolling()` in `terrain.ts`.
- Task 1: Ruling: the race goes east from the avenue and round with the city on its left, 437 a lap, with two right-hand bends among the left ones — a lap that only turns one way is dull to steer — if wrong, the corners in `sites.ts`.
- Task 1: Ruling: the canal is shallow enough to stand in — a child who misses the bridge or the hop is wet to the knees, never stuck — if wrong, `CANAL.bed`.
- Task 2: done — `npx vitest run src/game/world/city`: 44 passed; 23 breaks, 20 noticed at once, two that nothing noticed turned out to be rules the city did not need (taken out), one now has a test of its own. `worlds.test.ts`, `jobs.test.ts` and `music.test.ts`, run in full during Task 4: 1,018 of 1,019 pass; the one left asks for each friend's game, which comes with the hub (Task 11).
- Task 2: Ruling: one small green hill, 2.9 high, in the south-west corner of the road — the shared tests want every world to have a hill, and a hill is a place to see the gears from — if wrong, `HILL` in `sites.ts`.
- Task 2: Ruling: the walk over the roofs goes up by three reels of wire and across three flat roofs, and a flat roof is a square `BridgeSpec` with no arch — standing on it then needs nothing new in a shared file — if wrong, `ROOFS` in `layout.ts`.
- Task 2: Ruling: the tower is a wide drum whose flat top is the balcony, with a narrower crown on it; the star up there has `ride: "tube"`, a new word beside "flying", "driving" and "sailing" — it is out of reach on foot, and nothing flies here — if wrong, one word in `types.ts`.
- Task 2: Ruling: three stars hang 3.7 over the avenue, the canal and the road behind the tower, for the racer's hop; the one over the avenue is in sight from the first step — a child asks how to get it, and that leads to the racer — if wrong, `hopStar` in `layout.ts`.
- Task 2: Ruling: the start banner hangs from wires between four lamps at the corners of the crossing, since the line lies on the avenue and posts there would stand in the way — if wrong, `LAMP_SITES`.
- Task 3: done — `hover.test.ts` 32, `cityDriving.test.ts` 15, `freeHover.test.ts` 6, `vehicles.test.ts` 8 passed; 51 breaks, 45 noticed at once, the other six after three more tests and one made longer.
- Task 3: Ruling: the racer leaves the ground only when it is asked to hop — going down the canal's bank it keeps to the bank, so missing the hop always means a splash and about a second lost, never a flight by luck — if wrong, `sink` in `hover.ts`.
- Task 3: Ruling: the racer's own memory (slide, boost, the hop asked for) rides along in the kart it hands to the store, as the boat's drift does, so `DriveState` needed nothing new — if wrong, `Hover` in `hover.ts`.
- Task 3: Ruling: a hop asked for no more than 1.7 seconds before either bank of the canal waits for the bank, and from the bank it goes at 10 m/s at least, so whoever presses Hop there flies over however slowly they drive; asked for earlier it is made at once, so that no press is ever left without an answer (it was the last 13 m at first, less than a second at full speed: too short for a child, mended in Task 4) — if wrong, `ledge` in `cityDriving.ts`, `waitFor` and `leap` in `hover.ts`.
- Task 3: Ruling: the nose turns where the wheel points going backwards too, unlike a kart — a thing that turns on the spot would otherwise swap sides at a standstill — if wrong, `turning` in `hover.ts`.
- Task 3: Ruling: the footbridge is for walking: the racer is wider than the room between its railings — if wrong, `railings` in `cityDriving.ts`.
- Task 3: shared, beyond entries: `thingsNear` in `kart.ts` is given out (one word); `tickDrive` in the store takes `DriverInput` (the engine's whistle and the racer's Hop).
- Task 4: done — `hoverCup.test.ts` 34, `cityDriving.test.ts` 17, `circuit.test.ts` 11, `hover.test.ts` 34 passed; 57 breaks: 41 noticed at once, 15 after eleven more tests or longer ones, and one showed a rule that was not needed (taken out). Two faults the tests found: friends who came home fast could stop in the middle of the road; and one steered round a friend parked beyond its own place.
- Task 4: Ruling: the friends race on rails (so far round, so far to one side) and do not drive a racer of their own as in the Canyon Cup — they can never be stuck, never leave the road, and cost a phone a third of what eight driven racers would — if wrong, `raced` in `hoverCup.ts`.
- Task 4: Ruling: any place finishes the round, and once the first friend is home everybody finishes the lap they are on — a child at a tenth of the speed is done after one lap — if wrong, `flag` in `hoverCup.ts`.
- Task 4: Ruling: the friends wait for Milo each at a distance of their own, the quickest a little ahead and the gentlest behind — measured with a driver who wanders over half the road and beyond: first to third in round 1, second to fourth in round 3; one who is off the road a third of the time comes third to seventh — if wrong, `easeFrom`, `easeStep` in `hoverCup.ts`.
- Task 4: Ruling: a short cut counts for no more than he could have driven in the time; more than that, and the lap he is on begins again at the line, and is said to: he never has to turn back — if wrong, `cut` in `hoverCup.ts`.
- Task 4: Ruling: Jett calls three bends (the hangar's, the zigzag, the one behind the tower) and the canal, all on the first lap; the canal again only after a splash — more would be talk all the way — if wrong, `ROAD_CALLS` in `circuit.ts`.
