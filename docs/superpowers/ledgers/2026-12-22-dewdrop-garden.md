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
- Task 10 done (kept uncommitted until drawing and interface make every test green): hub, words, input, store. `npx vitest run src/game/logic/gardenHub.test.ts src/game/state src/game/input src/game/logic/{activities,actionWords,actionInput}.test.ts` passes; 16 breaks tried, 16 caught.
- Task 10: Ruling: in any other game, and when the balloon goes, Shimmer waits on the nearest landing leaf — Milo plays those on his feet, and she must never hang in the sky without him — if wrong, one line in the store.
- Task 10: Ruling: after Pond Laps Milo stays on Shimmer's back where she hovers, as after the driving games — a child who has just learnt to fly wants to fly on — if wrong, give the game a drop-off spot.
- Tasks 11 to 18 done: friends, models, landmarks, scenery, Shimmer, the pieces of the games, their cameras and the scene. `npx vitest run src/components/canvas/worlds/garden` passes.
- Task 14: Ruling: the camera frames each game under the friend's card and over the buttons, by the screen's height as well as its shape — on a phone held sideways the numbers covered a row of seeds — if wrong, the four bands in `play.ts`.
- Tasks 20 to 22 done: faces, stickers, badges, the pads, the icons, the balloon's ticket and Shimmer's buttons. `npx vitest run src/components/ui` passes.
- Task 21: Ruling: the garden's buttons are their own files (`gardenPad.ts`, `GardenButtons.tsx`, `garden.css`) and the joystick has moved into `Joystick.tsx` so that both the walk and the flight can show it — the town is changing the same shared files — if wrong, nothing but where the code is.
- Task 21: Ruling: on the child's turn in Beat and Rest there is no card, only Griff's words — two bubbles covered the lights on a narrow phone — if wrong, one line in `gardenPad.ts`.
- Task 22: Ruling: in `Friends.tsx` the sign over a friend's head is put away during any action game, as it already was during the play-mat games — a big "!" hung over the host in the middle of his own game — if wrong, one condition; it changes the other worlds too.
- Task 22: Ruling: `cupField.joining.test.ts` now asks for more worlds than the Cup's rather than exactly one more — the garden has not joined the Cup, so there are two — the coordinator can put it back when it joins.
- Task 23 done: seven voices, Shimmer's wings, the games' sounds and the garden's waltz, all made by `scripts/generate-sounds.mjs`; no other sound file changed. `npx vitest run src/game/audio` 205 passed.
- Tasks 11 to 23 together: `npx vitest run --maxWorkers=3` 7574 passed in 216 files; `npx eslint .` clean; 17 type errors, all the base's.
- Seen: the balloon's list of worlds stops the page in the base as well, because Builder's Town has no picture in `Stickers.tsx` yet. Not the garden's; its ticket is looked at with a stand-in that is not committed.
- Task 19 done: the cost of drawing, `tools/play/scenarios/garden-cost.js`, high graphics, 1280×720, 176 views from the places Milo stands and from the air. At first the worst was 152 draw calls and 397,921 triangles. With a petal or two fewer on the daisies and no shadow of their own for the saddle and the drum's string it is 149 calls and 394,761 triangles (by the balloon, looking west). Round 1 of the five standing games: 35 to 91 calls and 184,585 to 242,455 triangles.
- Task 14 again: in the third rounds of Seed Rows and Double Dew the friend's card is taller, and on a phone held sideways it hid the top row. Those rounds have bands of their own now (`underTall`, `underTallMiddle`), with a test that failed first.
- Task 3 again: Shimmer could fly through the ends and the top of Bert's painting board; it is a row of rounds in the air now, with a test that failed first.
- Task 24 done: breaks on the pads, the sounds, the pieces, Shimmer and the air. 30 tried, 26 caught at once; three gaps closed with a test (the buglet's voice, the top of the painting board, how far a wing beats). The fourth, the last round at one end of the board, is covered by its neighbour; with two of them gone the test notices.
- Task 24: Ruling: the picture stand-ins used to look at the balloon's list and the sticker book are not committed — the town's pictures are the town's — if wrong, two lines in `Stickers.tsx`.
- Trial, not committed: the garden added to `CUP_WORLD_IDS` with a plum kart. All seven friends and Lacey's family pass every kart test; five other tests fail, listed in the handover.
- Finished: `origin/main` merged. `npx vitest run --maxWorkers=3` 7588 passed in 216 files, 0 failed; `npx eslint .` clean; 17 type errors, all the base's town ones.
- After the handover: `origin/main` (7cea8d4, the town's pictures) merged; eight files clashed, all lists with an entry from each side, both kept. The garden's ticket is now a fresh leaf green, `#c4e38f`, as the old gold was too near the town's yellow and the beach's sand; a test holds it more than 0.05 from every other world's.
