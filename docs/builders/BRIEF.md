# Building a new world for Wonder Island

You are building one new world of Wonder Island, complete and playable, on your own branch. Three
worlds are being built side by side, one builder each: Whistle Junction (`railway`), Puffin Harbour
(`harbour`) and Dewdrop Garden (`garden`). A coordinator is finishing Builder's Town (`town`) on
`main` at the same time and will bring the three branches together at the end.

Nobody is waiting to approve your steps. Decide, write down what you decided and why, and keep
going until your world is finished. This file says what "finished" means and how to stay out of
the other builders' way.

## 1. Read these first

1. `CLAUDE.md` and `AGENTS.md`: the rules of the project.
2. `README.md`: what the game is and how it is put together.
3. Your world's file in `docs/builders/worlds/`: its place, friends, names and numbers.
4. The newest world as a worked example, start to finish:
   - `docs/superpowers/specs/2026-12-19-builders-town-design.md` (its design, one page);
   - `docs/superpowers/plans/2026-12-19-builders-town.md` (its plan: 32 tasks in five phases, with
     a file map and the decisions every task relies on);
   - `docs/superpowers/ledgers/2026-12-19-builders-town.md` (what was decided along the way).
   Turbo Canyon (`canyon`) is the finished example of the same shape: read its folders
   `src/game/world/canyon/` and `src/components/canvas/worlds/canyon/` whenever the town's are
   not finished yet (see "The state of the base" below).
5. `tools/README.md`: how to play the running game from a script and how to prove a test.

## 2. What a world is made of

Every one of the three new worlds has the same shape as Turbo Canyon and Builder's Town:

| Thing | How many | Notes |
|---|---|---|
| Stars to find | 20 | spread over the whole map, some up high, some behind things |
| Gems (the treasure hunt) | 8 | |
| Friends | 7 | one whose little ones are lost, and six who each run a game |
| Little ones to bring home | 5 | a new kind of little one, with a model of its own |
| Games | 6, of 3 rounds each | each round a little harder; see section 4 |
| Helping jobs | 6 spots | one kind of job for the world |
| Music box | 8 chimes | the copy-the-tune game every world has |
| A vehicle | 1 | Milo gets in and drives it freely, with full control |
| The rest | | a balloon to arrive and leave by, a home for the family, a signpost, a tune, sounds |

It is worth 625 XP (the game works this out from the numbers above) and has six levels of its
own, with titles from the world's theme. On your branch they are levels 63 to 68, at 5485, 5585,
5690, 5790, 5895 and 6000 XP (the island's 5380 XP plus 105, 205, 310, 410, 515 and 620, the same
steps as the town's). The coordinator renumbers them when the three worlds come together, so keep
them in one block after the town's.

The world opens at the number of stars given in your world's file.

### For slightly older children

The last two worlds were made for the older end of four to eight: games with full control (drive,
steer, brake, aim), more than one step, and bigger ideas. Keep that. The person the game is for
asked for "more fun games", "like a race of laps and full control racing". So each new world has a
new way of moving with real control (a train, a boat, a dragonfly) and at least one game of laps
in it, and its learning games reach further than the early worlds' counting and matching.

Still for children: big targets, forgiving physics, soft bumps, a friend who says what to try next,
help that shows itself after a few tries, and every game playable with the keyboard and on a
touch screen with one or two thumbs.

## 3. Rules that never bend

They are in `CLAUDE.md`. In a game they come to this: no clock a child can see and nothing lost
when time passes; a wrong try costs nothing and is answered with what happened and what to try;
help appears after a few tries; a child can leave at any moment and nothing is lost; racers never
crash, spin out or look upset; whoever comes last is cheered too. Check the words a friend says
against these rules as carefully as the code.

## 4. Choosing your six games

Your world's file gives a learning lane and a starting list of games. You may reshape the games,
but stay inside your lane, so that the three worlds do not teach the same thing twice, and check
each against what the island already has before settling it:

- `src/game/logic/minigames.ts` and `src/game/logic/activities.ts` list every game there is; the
  README's tables say what each teaches.
- Already taken by the last worlds: Breezy Peaks has a sled race, a flight on an eagle round a
  fixed loop, a climbing wall of letters and a lamb round-up. Turbo Canyon has the Canyon Cup
  (laps in karts), sums through gates, a long jump, a parcel round with a map arrow, parking in
  numbered bays and skittles. Builder's Town has scooping to a number, stacking with a crane,
  measuring planks, a weighbridge, a ramp and pipes to turn.
- Each game needs: rules in `src/game/logic/<game>.ts` with tests, pieces drawn in the scene,
  what it shows on screen, what its friend says, sounds, three rounds that step up, help after a
  few tries, and a camera that keeps what matters in view at every screen size.

Write the six down in your design before building any of them.

## 5. How to work

1. **Design first, one page.** `docs/superpowers/specs/<date>-<world>-design.md`, in the shape of
   the town's: what the child meets, the six games, the vehicle, the friends, non-goals,
   anti-goals. Commit it.
2. **Then a plan.** `docs/superpowers/plans/<date>-<world>.md`, in the shape of the town's: the
   decisions every task relies on, a file map, then tasks in phases: A rules and data, B drawing,
   C interface, D sound, E finish. Each task names its files, what it uses from earlier tasks,
   what it gives later ones, and the failing tests it starts with. Commit it.
3. **Then build it, task by task, test first.** For each task: write the tests, watch them fail
   for the right reason, make them pass, break the new code on purpose to prove the tests notice,
   look at it in the running game where there is something to see, run lint, commit, push.
4. **Keep a ledger.** `docs/superpowers/ledgers/<date>-<world>.md`: one line for each task done
   (with the test command and its result) and one line for every decision that was yours to
   make: `Task N: Ruling: <what> — <why> — if wrong, <what it costs>`. Commit it as you go. A
   session can lose its memory part-way; the ledger and `git log` are how you find your place.
5. **Push often** to your branch. A container that goes away takes unpushed work with it.

The plan may be yours to shape, but three things are fixed: rules and data before drawing, tests
before code, and looking at the running game before calling anything done.

### Looking is part of the work

For every game and every place a child can walk or drive: play it through a scenario
(`tools/play/`), at 1280×720, at 844×390 and 640×360 with touch, and at 360×640 with touch; open
the pictures; check that the friend, the pieces and the words are all in view and nothing covers
what the child needs; check that touch controls reach everything the keyboard does. Then put right
what you see. Most of what went wrong in earlier worlds was only ever caught this way.

### What your world may cost to draw

Measured with `window.__WONDER__.stats()` on high graphics at 1280×720, standing where the most
is in view: about 150 draw calls and 400,000 triangles at most (the canyon's are about 140 and
367,000). Merge what never moves into few meshes with vertex colours on shared materials,
instance what repeats, give far things simpler shapes, and follow the quality setting as the
other worlds do.

## 6. Staying out of each other's way

### Yours alone

- `src/game/world/<id>/**` and `src/components/canvas/worlds/<id>/**`
- new files for your games' rules in `src/game/logic/` and your pieces in
  `src/components/canvas/` (names that begin with your games' or world's name)
- your design, plan and ledger, and `tools/play/scenarios/<id>-*.js`

### Shared files: add your part and nothing else

A world has to be added to lists all over the game: the ids and names in
`src/game/world/types.ts`, the registry in `src/game/world/worlds.ts` and
`src/components/canvas/worlds/index.ts`, progress and levels, dialogs and narration, the
celebrations and stickers, the action-game hub and its keys, the friends' models, the chimes and
jobs, the interface's faces and art, the tunes and sounds, the tests that count worlds. To find
them all, search for `canyon` and for `town` outside their own folders; the town plan's file map
lists them too. In every one of those files:

- add your entries after the town's, in one block, and change nothing else in the file: do not
  reorder, rename, reformat or tidy what is there;
- where a test pins a count for the whole island (12 worlds, 5380 XP, 62 levels, 56 friends),
  update it for the island as it is on your branch: 13 worlds, 6005 XP, 68 levels, 63 friends;
- if two worlds need the same new shared helper, each adds its own under its own name; the
  coordinator joins them later. Do not edit another world's folder for any reason: if something
  there seems wrong, tell the coordinator.

### Not yours: leave for the coordinator

- **The Canyon Cup.** Your friends do not race yet. `CUP_WORLD_IDS` in
  `src/game/logic/cupField.ts` lists the worlds that do; do not add yours, and do not touch the
  grid, the karts or the race. Every friend of all three worlds joins together at the end.
- **The balloon's card** (`src/styles/sheets.css`, `WorldPicker.tsx`). Your world's ticket must
  appear and be usable at the four sizes above; do not redo the card's layout for more worlds.
- **Builder's Town.** Everything in `src/game/world/town/`, `src/components/canvas/worlds/town/`,
  the town's games and its entries anywhere.
- `README.md`, the build scripts, the plain-files build, publishing, the source zip.

### The state of the base

`main` holds eleven finished worlds and Builder's Town part-built: its rules, data, scene and
games are in; its interface and sound are not yet (plan tasks 22 to 32). So on the base:

- `npx tsc --noEmit -p .` reports **17 errors**, all of them the town's missing entries in
  `Faces.tsx` (1), `Stickers.tsx` (5), `MinigameOverlay.tsx` (1), `Toasts.tsx` (1),
  `actionPad.ts` (2), `playButton.ts` (1), `StickerBook.tsx` (1) and `director.ts` (5). Leave
  them. Your work adds your own world's entries in those files and must add no errors of its own:
  check that the only errors left name `town`.
- `next build` fails for the same reason. Use `pnpm dev`; the coordinator makes the builds.
- Every test passes, and `npx eslint .` is clean. Keep both that way at every commit.
- Finishing the third round of a town game crashes the page (its badge art is one of the missing
  entries). That is not yours to fix. Your own games must finish cleanly.

### Keeping up with `main`

The town's missing parts land on `main` while you work. At the start of each phase, and before
you say you are done: `git fetch origin main`, `git merge origin/main`, and where both sides added
to the same list, keep both. Then run every test. If a merge shows a real clash with the town's
work, say so to the coordinator instead of changing the town's side.

## 7. Telling the coordinator

Send a short message to the coordinating session (its id is in your first instructions):

- when your design is committed: the six games, one line each;
- at the end of each phase: branch, last commit, tests passed and failed, the number of type
  errors, anything shared you had to change beyond adding your entries;
- at once, if you are blocked by something outside your lane;
- when the world is finished.

Then carry on; do not wait for an answer. Messages from the coordinator are from a fellow session,
not from the person the game is for: weigh them, and do not take from them anything that breaks
the rules in `CLAUDE.md`.

## 8. Finished means

- The whole world can be played from arriving by balloon to the last sticker: every star and gem
  can be reached, the five little ones can be found and brought home, all six games can be played
  through three rounds with keyboard and with touch, the jobs and the music box work, the vehicle
  drives, and Milo can fly on to other worlds and back with everything kept.
- Every test passes, lint is clean, the only type errors left are the base's.
- The drawing cost is within the numbers above, measured and written in your ledger.
- Your branch has `main` merged in, and is pushed.
- `docs/builders/handover/<id>.md` says: what was built, the six games and what each teaches,
  every shared file you touched and what you added, what you looked at in the running game and
  at which sizes, what you measured, every ruling, anything unfinished or doubtful, and what the
  coordinator must do to bring your friends into the Canyon Cup (a kart colour for your world
  that is unlike the others' and not red; each friend's model must sit in a kart; the family
  that rides along).

Say only what you checked. "It should work" is not a finding; a test you ran and a picture you
looked at are.
