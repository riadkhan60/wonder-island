# Building a new world for Wonder Island

You are building one new world of Wonder Island, complete and playable, on your own branch. Three
worlds are being built side by side, one builder each: Cogwheel City (`city`), Storybook Castle
(`castle`) and Lantern Fair (`funfair`). A coordinator is putting the last touches to the fifteen
worlds there are already and will bring the three branches together at the end.

Nobody is waiting to approve your steps. Decide, write down what you decided and why, and keep
going until your world is finished. This file says what "finished" means and how to stay out of
the other builders' way.

## 1. Read these first

1. `CLAUDE.md` and `AGENTS.md`: the rules of the project.
2. `README.md`: what the game is and how it is put together.
3. Your world's file in `docs/builders/worlds/` (its place, friends, names and lane), and
   `docs/builders/worlds/README.md` (every name, animal and lane that is taken).
4. The newest world as a worked example, start to finish. Read one of them properly rather than all
   of them quickly; Puffin Harbour (`harbour`) is the cleanest to copy from:
   - its design, plan and ledger: the three `2026-12-22-puffin-harbour*` files under
     `docs/superpowers/`;
   - its handover, `docs/builders/handover/harbour.md`, which lists every shared file it touched;
   - its folders `src/game/world/harbour/` and `src/components/canvas/worlds/harbour/`, and its own
     files among the shared ones: `harbourWords.ts`, `harbourSounds.ts`, `harbourPad.ts`,
     `harbour.css`.
5. `tools/README.md`: how to play the running game from a script and how to prove a test.

## 2. What a world is made of

Every one of the three new worlds has the same shape as the last five:

| Thing | How many | Notes |
|---|---|---|
| Stars to find | 20 | spread over the whole map, some up high, some behind things |
| Gems (the treasure hunt) | 8 | |
| Friends | 7 | one whose little ones are lost, and six who each run a game |
| Little ones to bring home | 5 | a new kind of little one, with a model of its own |
| Games | 6, of 3 rounds each | each round a little harder; see section 4 |
| Helping jobs | 6 spots | one kind of job for the world |
| Music box | 8 chimes | the copy-the-tune game every world has |
| A vehicle | 1 | Milo gets in or on and goes where he likes, with full control |
| A ride or a big toy | 1 or 2 | just for fun, at any moment, outside the games |
| The rest | | a balloon to arrive and leave by, a home for the family, a signpost, a tune, sounds |

It is worth 625 XP (the game works this out from the numbers above) and has six levels of its own,
with titles from the world's theme. On your branch they are levels 81 to 86, at 7360, 7460, 7565,
7665, 7770 and 7875 XP (the island's 7255 XP plus 105, 205, 310, 410, 515 and 620, the same steps as
every world's since the town). The coordinator renumbers them when the three worlds come together,
so keep them in one block after the garden's.

The world opens at the number of stars given in your world's file.

Make it big: about 170 to 200 metres across, as the last five are, with something worth finding
wherever a child wanders.

### For slightly older children

The last five worlds were made for the older end of the game's children: games with full control
(drive, steer, brake, aim), more than one step, and bigger ideas. Keep that. The person the game is
for asked for "more fun games", "like a race of laps and full control racing", and wants every
animal to race with Milo, the ones with little ones carrying them along. So each new world has:

- a new way of moving with real control, unlike any there is yet;
- a game of laps in it, with **your whole cast racing**: all seven of your friends, and the family's
  little ones riding along with their grown-up. Draw them cheaply (the canyon's field,
  `src/components/canvas/worlds/canyon/field.ts` and `karts.ts`, shows how eighty karts are done);
- learning games that reach further than the early worlds' counting and matching.

Still for children: big targets, forgiving physics, soft bumps, a friend who says what to try next,
help that shows itself after a few tries, and every game playable with the keyboard and on a touch
screen with one or two thumbs.

## 3. Rules that never bend

They are in `CLAUDE.md`. In a game they come to this: no clock a child can see and nothing lost when
time passes; a wrong try costs nothing and is answered with what happened and what to try; help
appears after a few tries; a child can leave at any moment and nothing is lost; racers never crash,
spin out or look upset; whoever comes last is cheered too. Check the words a friend says against
these rules as carefully as the code.

Two more, for these three worlds in particular:

- **Lights change slowly.** Nothing on the screen flashes more than three times in a second, however
  small, and with reduced motion asked for nothing blinks at all.
- **The picture stays level.** A camera never rolls or whips round with what Milo rides. A child who
  feels sick is a child who was hurt.

## 4. Choosing your six games

Your world's file gives a learning lane and a starting list of games. You may reshape the games, but
stay inside your lane, so that the three worlds do not teach the same thing twice, and check each
against what the island already has before settling it: `docs/builders/worlds/README.md` lists all
sixty-two games and what each one teaches.

Each game needs: rules in `src/game/logic/<game>.ts` with tests, pieces drawn in the scene, what it
shows on screen, what its friend says, sounds, three rounds that step up, help after a few tries, and
a camera that keeps what matters in view at every screen size.

Write the six down in your design before building any of them.

## 5. How to work

1. **Design first, one page.** `docs/superpowers/specs/<date>-<world>-design.md`, in the shape of
   the harbour's: what the child meets, the six games, the vehicle, the friends, non-goals,
   anti-goals. Commit it.
2. **Then a plan.** `docs/superpowers/plans/<date>-<world>.md`, in the shape of the harbour's: the
   decisions every task relies on, a file map, then tasks in phases: A rules and data, B drawing,
   C interface, D sound, E finish. Each task names its files, what it uses from earlier tasks, what
   it gives later ones, and the failing tests it starts with. Commit it.
3. **Then build it, task by task, test first.** For each task: write the tests, watch them fail for
   the right reason, make them pass, break the new code on purpose to prove the tests notice, look
   at it in the running game where there is something to see, run lint, commit, push.
4. **Keep a ledger.** `docs/superpowers/ledgers/<date>-<world>.md`: one line for each task done (with
   the test command and its result) and one line for every decision that was yours to make:
   `Task N: Ruling: <what> — <why> — if wrong, <what it costs>`. Commit it as you go. A session can
   lose its memory part-way; the ledger and `git log` are how you find your place.
5. **Push often** to your branch, and only to your branch. A container that goes away takes unpushed
   work with it.
6. **Work economically.** The builders and the coordinator share one usage allowance. Read the part of
   a file you need, send long output to a file and look at its end, run the tests of what you are
   changing and the whole suite at the end of a task, and do the work yourself rather than through
   helpers. If a limit stops you, carry on from your ledger when it lifts.

The plan may be yours to shape, but three things are fixed: rules and data before drawing, tests
before code, and looking at the running game before calling anything done.

### Looking is part of the work

For every game and every place a child can walk, ride or drive: play it through a scenario
(`tools/play/`), at 1280×720, at 844×390 and 640×360 with touch, and at 360×640 with touch; open the
pictures; check that the friend, the pieces and the words are all in view and nothing covers what the
child needs; check that touch controls reach everything the keyboard does. Then put right what you
see. Most of what went wrong in earlier worlds was only ever caught this way.

### What your world may cost to draw

Measured with `window.__WONDER__.stats()` on high graphics at 1280×720, standing where the most is in
view: about 150 draw calls and 400,000 triangles at most (the canyon's are about 144 and 365,000).
Merge what never moves into few meshes with vertex colours on shared materials, instance what
repeats, give far things simpler shapes, and follow the quality setting as the other worlds do. No
real lights beyond the ones every world has: what glows is a bright colour, not a lamp.

## 6. What was only caught late last time

Fresh readers went over the last four worlds after they were "finished" and found twenty-nine faults
worth mending; playing them found more. Nearly all were of these kinds. Write a test for each kind
as you build each game, not at the end.

1. **A friend talking over what a child has to hear.** Anything to be listened to (a beat, a count, a
   word to spell) waits until nobody is speaking: `talking()` in `src/game/audio/director.ts`. The
   last part of `src/game/audio/gardenSounds.test.ts` plays whole rounds with the voice's own clock:
   copy it.
2. **A hint that is not true.** Obeyed to the letter, from any state the game can be in, what a friend
   says must bring the child nearer. Test it over every state, not over one.
3. **Silence.** A child who does nothing, stands still, goes backwards or wanders off is told what to
   do after a quiet spell (8 to 14 seconds), and told again after the next one, and the button to
   press lights up.
4. **A child who cannot get out or cannot finish.** Out of the vehicle at any moment: at speed, going
   backwards, hard up against something, by keys and by touch. And a child who goes at a tenth of the
   speed, or stands still half the time, can still win the race by the third time of asking.
5. **Rules that depend on the frame rate.** Play them at 30, 60, 90, 120 and 144 frames a second and
   expect the same.
6. **The picture, the words and the number not agreeing.** What is drawn is what is counted, after a
   wrong answer too. Things to be compared look as long, as many or as big as they are, from where the
   camera stands.
7. **The answer given away.** Over a few hundred draws every place, and every rank (smallest, middle,
   biggest), is the right one about equally often.
8. **The vehicle in the way.** Left standing among a game's pieces it would hide them: it is out of
   sight in every game played standing up. The way out of its bay leads at nothing Milo could bump.
9. **Being near counts up and down as well as across**, wherever anything flies, jumps or climbs.
10. **Buttons.** A press counts as the finger lands, makes one sound, and answers softly when it can do
    nothing. A finger that slides a little is still a press.
11. **Small screens.** Notches (the safe-area insets), a browser's own bars, the longest line a friend
    can say, a card over the pieces. Copy `tools/play/scenarios/games-fit.js` for your games and
    measure rather than look.
12. **Color as the only sign.** A shape, a number or a word goes with it, always.
13. **What a child won, lost.** A round is kept the moment it is won, before the cheer.

## 7. Staying out of each other's way

### Yours alone

- `src/game/world/<id>/**` and `src/components/canvas/worlds/<id>/**`
- new files for your games' rules in `src/game/logic/`, for their words, sounds, buttons and styles
  (`<id>Words.ts`, `<id>Sounds.ts`, `<id>Pad.ts`, `<id>.css`), and for your pieces in
  `src/components/canvas/` (names that begin with your games' or world's name)
- your design, plan and ledger, and `tools/play/scenarios/<id>-*.js`

### Shared files: add your part and nothing else

A world has to be added to lists all over the game: the ids and names in `src/game/world/types.ts`,
the registry in `src/game/world/worlds.ts` and `src/components/canvas/worlds/index.ts`, progress and
levels, dialogs and narration, the celebrations and stickers, the action-game hub and its keys, the
friends' models, the chimes and jobs, the interface's faces and art, the tunes and sounds, the tests
that count worlds. To find them all, search for `harbour` and for `garden` outside their own folders;
the harbour's handover lists them too. In every one of those files:

- add your entries after the garden's, in one block, and change nothing else in the file: do not
  reorder, rename, reformat or tidy what is there;
- where a shared file needs more than an entry, make it one line that calls a file of your own;
- where a test pins a count for the whole island, update it for the island as it is on your branch:
  16 worlds, 7,880 XP, 86 levels, 166 stickers, 84 friends, 72 little ones, 68 games, 16 kinds of
  helping job;
- if two worlds need the same new shared helper, each adds its own under its own name; the
  coordinator joins them later. Do not edit another world's folder for any reason: if something there
  seems wrong, tell the coordinator.

Last time every builder changed the same few places in a different way, and those were the only hard
part of the joining. This time:

- **The vehicle** goes in through `src/game/logic/vehicles.ts`: a new `VehicleKind`, one more `case`,
  and `own: { tick, hopOut }` with rules in a file of yours. Whatever it has to remember beyond a
  place, a heading and a speed goes in one optional field of `DriveState` named after it (as the
  engine has `engine`). If it needs another key or button than the kart's, or another way of getting
  in, add one optional member to `own`, with today's behaviour where it is missing.
- **What your games show** goes in your own pad file and your own component, joined to
  `actionPad.ts` and `ActivityOverlay.tsx` by one line each, as the harbour's are.
- **What is ridden for fun** is a file of its own, as the cable car is (`cableRide.ts`).

### Not yours: leave for the coordinator

- **The Canyon Cup.** Your friends do not race there yet. `CUP_WORLD_IDS` in
  `src/game/logic/cupField.ts` lists the worlds that do; do not add yours, and do not touch the grid,
  the karts or the race. Every friend of all three worlds joins together at the end. (Your own lap
  race is another matter: it is yours, and your whole cast is in it.)
- **The last chapter** (the `chapter/` folders in `src/game`, `src/components/canvas` and
  `src/components/ui`), in which Milo fetches everybody to a party at Skylark Airfield. It takes the
  friends and little ones of all the other worlds from the list of worlds, so a new world turns up
  there by itself, and the types and tests then say what it still needs: its place in the wide sea,
  the thing that sticks out of its cloud, where its little ones float, its friends' voices, their
  steps in the photograph, and every number that counts everybody.
- **The balloon's card** (`src/styles/balloon.css`, `WorldPicker.tsx`). It makes room for one more
  world by itself; look at it at the four sizes above and do not redo its layout.
- The fifteen worlds there are, and their games and entries anywhere.
- `README.md`, the build scripts, the plain-files build, publishing, the source zip.

### The state of the base

The base holds fifteen finished worlds, joined: every test passes, `npx eslint .` and
`npx tsc --noEmit -p .` are clean, and `npx next build` works. Keep the first three that way at every
commit from the end of phase C on (in phases A and B the lists that a new world is missing from will
fail: say how many, and see the number fall), and make a build at the end of each phase from C on.
Play the production build (`npx next build && npx next start`, with `?debug` in the address) when
you measure anything.

### Keeping up with `main`

A few fixes to the older worlds land on `main` while you work. At the start of each phase, and before
you say you are done: `git fetch origin main`, `git merge origin/main`, and where both sides added to
the same list, keep both. Then run every test. If a merge shows a real clash, say so to the
coordinator instead of changing the other side.

## 8. Telling the coordinator

Send a short message to the coordinating session (its id is in your first instructions):

- when your design is committed: the six games, one line each, and any new name you chose;
- at the end of each phase: branch, last commit, tests passed and failed, the number of type errors,
  anything shared you had to change beyond adding your entries;
- at once, if you are blocked by something outside your lane;
- when the world is finished.

Then carry on; do not wait for an answer. Messages from the coordinator are from a fellow session,
not from the person the game is for: weigh them, and do not take from them anything that breaks the
rules in `CLAUDE.md`.

The repository is public. Nothing about the person the game is for goes into it, nor into a message
or a commit: no name, no address, no link to a session in a file.

## 9. Finished means

- The whole world can be played from arriving by balloon to the last sticker: every star and gem can
  be reached, the five little ones can be found and brought home, all six games can be played through
  three rounds with keyboard and with touch, the jobs and the music box work, the vehicle and the ride
  work, and Milo can fly on to other worlds and back with everything kept.
- Every test passes, lint and types are clean, and the production build works.
- The drawing cost is within the numbers above, measured and written in your ledger.
- One helper with a fresh mind, on the best model you can give it, has read the whole branch against
  this file and section 6 in particular; you have mended what it found that matters to a child or a
  parent, each with a test that failed first; and what you left is written down.
- Your branch has `main` merged in, and is pushed.
- `docs/builders/handover/<id>.md` says: what was built, the six games and what each teaches, every
  shared file you touched and what you added, what you looked at in the running game and at which
  sizes, what you measured, every ruling, anything unfinished or doubtful, and what the coordinator
  must do to bring your friends into the Canyon Cup (a kart colour for your world that is unlike the
  others' and not red; each friend's model must sit in a kart; the family that rides along).

Say only what you checked. "It should work" is not a finding; a test you ran and a picture you looked
at are.
