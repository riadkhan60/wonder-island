# Handover: World 15, Dewdrop Garden (`garden`)

Branch `claude/world-15-garden`. The design is in
`docs/superpowers/specs/2026-12-22-dewdrop-garden-design.md`, the plan and the ledger beside it in
`plans/` and `ledgers/` under the same name.

## What was built

A garden in the early morning, seen from a bug's height: Milo's teapot house, Lacey's leaf house and
its nest of dandelion fluff, a vegetable patch, a flowerpot village, a watering can as big as a
house, a pond with lily pads to hop across, a fallen apple, a ring of toadstools, a bridge of spider
silk and a giant dewdrop to bounce on. Seven friends (Lacey, Darcy, Anton, Ember, Bert, Barnaby and
Griff), five buglets to bring home, twenty stars, eight gems, six seedlings to prop up, a music box
with three tunes, a signpost, the balloon, seven voices, fifteen new sounds and a waltz.

The way to move is **Shimmer**, a big gentle dragonfly: forward, turn, up and down. Let go and she
hovers. Nothing can be crashed into. Milo is always set down where he can stand, and she is never
out of reach.

| Game | Host | What it teaches |
| --- | --- | --- |
| Pond Laps (`skimming`) | Darcy the dragonfly | steering in three dimensions |
| Seed Rows (`planting`) | Anton the ant | rows and columns, counting in steps |
| Double Dew (`doubling`) | Ember the firefly | doubles and halves |
| Matching Wings (`mirroring`) | Bert the beetle | symmetry |
| Petal Cake (`slicing`) | Barnaby the bee | halves and quarters |
| Beat and Rest (`drumming`) | Griff the grasshopper | rhythm: beats, rests and quick pairs |

New names: Shimmer, and the damselflies Glint, Twizzle and Sunbeam of Pond Laps.

## Shared files touched

Entries for the garden, added after the others:

- `src/game/logic/`: `activities.ts`, `actionInput.ts`, `actionWords.ts`, `celebrations.ts`,
  `dialogs.ts`, `minigames.ts`, `narration.ts`, `progression.ts`
- `src/game/world/`: `types.ts`, `worlds.ts`, `clearance.ts`; `src/game/state/events.ts`;
  `src/game/config/about.ts`; `src/test/places.ts`
- `src/components/canvas/`: `worlds/index.ts`, `lib/palette.ts`, `characters/friendParts.ts`,
  `world/Jobs.tsx`, `world/jobModels.ts`, `world/chimeModels.ts`
- `src/components/ui/`: `art/Faces.tsx`, `art/Stickers.tsx`, `kit/Icon.tsx`, `play/Toasts.tsx`,
  `play/MinigameOverlay.tsx`, `screens/StickerBook.tsx`; `src/app/globals.css` (one import)
- `src/game/audio/audio.ts`, `scripts/generate-sounds.mjs` and sixteen new files in `public/audio`
- `Stickers.test.ts` and `playButton.test.ts`: the town's stickers end where the garden's begin, and
  there are thirteen kinds of job; the garden's stickers and ticket are held to the same rules
- the counts in tests of the whole island: 13 worlds, 63 friends, 50 games, 130 badges, 68 levels

More than entries:

- `gameStore.ts`: Shimmer, beside the other things Milo rides: hopping on and off, flying, and where
  she waits.
- `director.ts`: the garden's sounds, and Shimmer's between the games.
- `PlayControls.tsx`: the joystick moved to `Joystick.tsx`, so that flying can show it as well.
  `Steering.tsx`, `ActivityOverlay.tsx`, `actionPad.ts`, `playButton.ts`: a pad for flying and one
  for the garden's standing games. The buttons themselves are in the garden's own `gardenPad.ts`,
  `GardenButtons.tsx` and `src/styles/garden.css`.
- `Friends.tsx`: the sign over a friend's head is put away during every action game, in **every
  world**. It already was during the play-mat games.
- `cupField.joining.test.ts`: asks for more worlds than the Cup's, not exactly one more, as two
  worlds were outside it. Put it back when the garden joins.

## What was looked at in the running game

By scripts that play it (`garden-all`, `garden-games`, `garden-fly`, `garden-look`, `garden-cost` in
`tools/play/scenarios/`), with their pictures opened and looked at. The phone sizes were a desktop
browser made that size with touch; **no real phone or tablet has been tried**.

- At 1280×720, with keys: every friend talked to; five buglets found and brought home; six
  seedlings; three tunes; all twenty stars (six by flying) and eight gems; off to Rainbow Forest and
  back with everything kept; all six games through three rounds.
- At 844×390, 640×360 and 360×640, with touch: the five standing games through three rounds. There
  the scripts press keys where a button steps a number. Pressing the real buttons, squares and
  places instead was done for Seed Rows, Double Dew and Petal Cake at 360×640, and for Matching
  Wings and Beat and Rest at 844×390.
- Pond Laps with touch: all three rounds at 360×640, the first round at 844×390 and 640×360.
- At all four sizes: the balloon's list with the garden's ticket, flying there by its button, and
  arriving. The sticker book at 1280×720, 844×390 and 360×640. The list and the book were looked at
  again at 1280×720 and 360×640 once the town's own pictures were in, with the ticket's new colour.
- The answer to a first try that is not it: Seed Rows, Double Dew, Matching Wings and Petal Cake.
  Beat and Rest's was not looked at in a picture; its rules and words have tests.

The sounds have tests for when they play and were made by the same script as the rest, but **nobody
has listened to them**: this machine has no ears. Someone should, the waltz above all.

## Measured

High graphics, 1280×720, 176 views on the ground and in the air: at most **149 draw calls and
394,673 triangles** (by the balloon, looking a little west of north; the five dearest places were
looked at in 24 directions each), and 148 and 388,227 in the air. The limits are about 150 and
400,000, so there is hardly any room: whatever is added to the garden has to be paid for. How
smoothly it runs on a mid-range phone has not been measured.

## Rulings

- Design: "How it grows" is left out and Beat and Rest takes its place — Jungle Falls already has
  the same life stories in Fern's game — if wrong, one game to swap, its host stays.
- Design: the mount is Shimmer, Darcy's sister — Darcy must always be at her place to be talked to —
  if wrong, a name to change in the words.
- Design: Pond Laps is passed whenever it is flown — the lesson is steering in three dimensions — if
  wrong, one line in its rules.
- Order of work: the world's data and each game's rules are committed as they are finished, and the
  entries that join them to the island (types, lists, words, hub) in one commit once the drawing and
  the interface have their share of them — joining the ids alone turns 65 drawing and interface
  tests red, and every commit must be green — if wrong, nothing but the order of the commits. Until
  then `tsc` misses the garden's names in `types.ts`.
- Task 3: she also drifts backwards, slowly, for a stick pulled back — a child nose to nose with a
  pot can always leave it — if wrong, one number.
- Task 3: asked to land, she flies the last bit by herself and takes no steering — a few seconds,
  and Milo always ends on his feet — if wrong, let the child steer meanwhile.
- Task 4: the help comes after two missed rings, not two in a row, and stays for three rings — a
  child who never goes up or down flies through every other ring and would never get help — if
  wrong, two numbers.
- Task 4: a lap is counted along the course and only near it — a short way over the middle would
  leave the rings out — the way back is shown after three seconds; if wrong, one distance.
- Task 9: the light waits for the child's first tap instead of counting them in — a count-in hurries
  — if wrong, one phase to add.
- Task 10: in any other game, and when the balloon goes, Shimmer waits on the nearest landing leaf —
  Milo plays those on his feet, and she must never hang in the sky without him — if wrong, one line
  in the store.
- Task 10: after Pond Laps Milo stays on Shimmer's back where she hovers, as after the driving games
  — a child who has just learnt to fly wants to fly on — if wrong, give the game a drop-off spot.
- Task 14: the camera frames each game under the friend's card and over the buttons, by the screen's
  height as well as its shape — on a phone held sideways the numbers covered a row of seeds — if
  wrong, the four bands in `play.ts`.
- Task 21: the garden's buttons are their own files (`gardenPad.ts`, `GardenButtons.tsx`,
  `garden.css`) and the joystick has moved into `Joystick.tsx` so that both the walk and the flight
  can show it — the town is changing the same shared files — if wrong, nothing but where the code
  is.
- Task 21: on the child's turn in Beat and Rest there is no card, only Griff's words — two bubbles
  covered the lights on a narrow phone — if wrong, one line in `gardenPad.ts`.
- Task 22: in `Friends.tsx` the sign over a friend's head is put away during any action game, as it
  already was during the play-mat games — a big "!" hung over the host in the middle of his own game
  — if wrong, one condition; it changes the other worlds too.
- Task 22: `cupField.joining.test.ts` now asks for more worlds than the Cup's rather than exactly
  one more — the garden has not joined the Cup, so there are two — the coordinator can put it back
  when it joins.
- Task 24: the picture stand-ins used to look at the balloon's list and the sticker book are not
  committed — the town's pictures are the town's — if wrong, two lines in `Stickers.tsx`.

## For the Canyon Cup

Tried here and taken out again: `"garden"` in `CUP_WORLD_IDS` (`cupField.ts`) and a team in
`KART_TEAMS` (`canyon/palette.ts`):

```ts
garden: { color: "#a3228f", dark: "#7f1a70" },
```

A deep plum, unlike the other teams' and not red; it passes the test that keeps the teams apart. All
seven friends sit in their karts and pass every kart test, and so does the family: Lacey's five
buglets ride along with her. What then needs doing, by the five tests that failed:

- `field.test.ts`: the batch has room for 64 karts and needs 70.
- `karts.test.ts`: the whole field far off is 62,635 triangles, and the test allows 60,000.
- `cupField.test.ts`, twice: 69 racers instead of 62, and thirteen families instead of twelve.
- `cupField.joining.test.ts`: the test's list of the worlds in the Cup.

Any other world that joins at the same time adds to the first four.

## Unfinished or doubtful

- A rule for `.hints` in `src/styles/sheets.css` lays out the key cards of the action games as well
  as the help sheet's. The garden has its own class to stay clear of it; other worlds' key cards are
  still affected.
- Seven type errors are left, all the town's, as on `main` (`actionPad.ts` 2, `director.ts` 5).
- On a narrow ticket at 1280×720 with thirteen worlds, the names in the balloon's list are small.
  The layout is the coordinator's.
