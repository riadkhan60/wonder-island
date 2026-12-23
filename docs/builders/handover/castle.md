# Handover: Storybook Castle (world 17, `castle`)

Built on `claude/world-17-castle`, with `main` merged in as of 2026-12-23 (`7a39583`). The design, plan and
ledger are the three `2026-12-23-storybook-castle` files under `docs/superpowers/`.

## What was built

A honey-stone castle out of a picture book, in long afternoon light: a home and a library, never a
fortress. Inside its moat are a courtyard with a well, a great hall open at the front, a library that
climbs a whole tower, a kitchen garden, round towers with pointed roofs, and a stair of giant books to hop
up. Round it lies a park to the sea: a mown course the whole way round (423 metres), a riding meadow and
stables, a hedge maze, an orchard on a hill, two brooks, and Esme the dragon's den with its bubble pool.
Milo's house is a big book stood open like a tent.

Twenty stars (three of them over hedges, caught by a leap on the pony), eight gems, Esme's five dragonets,
seven friends of whom six have a game, a music box with eight velvet cushions, six sleepy windows to open,
twelve stickers, six levels (81 to 86), 23 sounds and a tune.

Milo rides Domino, a black and white pony: Go asks her on through walk, trot, canter and gallop, Whoa slows
her, Jump gives a long floating leap. The faster she goes, the wider she turns. She is asked with a word,
never pulled or kicked, and gets a pat and an apple. The other ride is a soap bubble Esme blew, which
floats Milo over the walls between the den, the courtyard and the maze, and comes down early if he asks.

The shutters of the sleepy windows have half a word on each side (*rain*, *bow*), and the picture the two
make together is behind them.

| Game | Friend | What it teaches |
|---|---|---|
| The Castle Gallop (`galloping`) | Leo | pace: easing for a bend, jumping in good time, reading *canter* and *gallop* on the arches; laps against all seven friends on ponies, the dragonets riding with Esme once they are home |
| Royal Orders (`reading`) | Tabitha | reading a sentence and doing it on the pony: *behind*, *between*, *next to*, *in front of*, *first* and *then* |
| Moat Letters (`spelling`) | Cordelia | spelling: three letters, then two that go together at the start, then the middle of a word |
| Rhyme Banners (`rhyming`) | Percy | rhymes: two that rhyme, the odd one out, a new first letter; Percy makes a verse of them |
| The Story Tapestry (`telling`) | Walter | the order of a story by its sentences: *first*, *then*, *after that*, *at last* |
| The Castle Library (`shelving`) | Pandora | the order of the alphabet: by first letter, where one more belongs, by second letter |

What is to be read is never read out at once: a button with a speaker says it whenever the child asks (E on
a keyboard), and help comes by itself after two tries or a quiet while. Everything that is said can also be
seen, so that nothing depends on a voice.

A child who loses the way in the two ridden games is shown an arrow that leads round water, walls and hedges
(`ponyTrail.ts`), and Domino knows the way herself: whoever only holds Go is carried back.

Names it has taken, beside those in `docs/builders/worlds/README.md`: Domino the pony; the six games' ids above; the
job `open` (sleepy windows); the singing `cushions`; `riding`, for a star that is caught in the saddle; and the sounds
`apple`, `aroom`, `awoo`, `bubbleoff`, `bubbleon`, `burble`, `harp`, `herald`, `hoof`, `hoofcanter`, `hoofgallop`,
`hoofland`, `mip`, `page`, `patpat`, `peeow`, `prrow`, `shelve`, `shutters`, `stone`, `unroll`, `whicker` and `whoop`,
with the tune `music-castle`.

## Shared files touched

Entries for the castle, after the garden's:

- `src/game/world/`: `types.ts`, `worlds.ts`, `clearance.ts`
- `src/game/logic/`: `actionInput.ts`, `actionWords.ts`, `activities.ts`, `celebrations.ts`, `dialogs.ts`,
  `minigames.ts`, `narration.ts`, `progression.ts`
- `src/game/config/about.ts`, `src/game/audio/audio.ts`
- `src/components/canvas/`: `characters/friendParts.ts`, `lib/palette.ts`, `world/Jobs.tsx`,
  `world/chimeModels.ts` (with the cushion itself), `world/jobModels.ts`, `worlds/index.ts`
- `src/components/ui/`: `GameUI.tsx`, `art/Faces.tsx`, `art/Stickers.tsx`, `kit/Icon.tsx`,
  `play/MinigameOverlay.tsx`, `play/Toasts.tsx`, `screens/StickerBook.tsx`
- `src/app/globals.css` (one import), `src/test/places.ts`, `scripts/generate-sounds.mjs`

More than an entry:

- `logic/freeDrive.ts`, `logic/vehicles.ts`, `state/gameStore.ts`, `state/events.ts`: the pony shares the
  kart's place in the store, with what is on her mind beside it; `vehicles.ts` gives her rules of her own
  (`freeRide.ts`, new). The store has the bubble (`bubble`, `nearBubble`, `tickBubble`), which ends a tune,
  blocks other play as the cable car does, and sets Milo down at its hoop if he goes to the menu. New
  events: `pony-event`, `bubble-in`, `bubble-down`, `bubble-out`. While one of the castle's games is
  played, the action key reads its card aloud.
- `logic/activities.ts`: the tick passes on whether somebody is talking (`input.talking`) and whether Jump
  is held. The castle's six games join through one file, `castleHub.ts`.
- `audio/director.ts`: a turn of its own for what a child asks to have read, which is never talked over;
  a remark by the way (who is ridden past) is only said when nothing else is; `talking()` tells the games
  that a friend is still speaking, and `sayingTime` how long a line takes.
- `play/ActivityOverlay.tsx`: at the castle a hint goes from the screen when it is no longer true, and a
  remark by the way does not take the place of words still being read (`captions.ts`, new).
- `play/PlayControls.tsx`, `play/playButton.ts`, `play/actionPad.ts`: two more kinds of pad, `pony` and
  `castle`; a vehicle's button may have words of its own ("Ride Domino"); up in the bubble only the button
  to come down is on the screen.
- `worlds/boards.ts` exports `boardPress`, which can be told what a press does.
- `lib/materials.ts`: what is drawn in one batch (`BatchedMesh`) now melts away before the camera too.
  Nothing outside the castle is drawn that way with these materials.
- `play/ActivityOverlay.tsx` also takes the keys on the card from the castle's own view, since they do not do
  the same in every round.
- Counts in shared tests: 62 games became 68 and 34 action games 40, 77 friends 84, 7,255 XP 7,880, 80 levels 86, and
  the lines on what is practised went from 62 to 68. These have an entry or a case for the castle: the tests of
  `about`, `activities`, `celebrations`, `dialogs`, `minigames`, `narration`, `progression`, `vehicles`,
  `gameStore`, `save`, `wonRounds`, `jobs`, `music`, `worlds`, `chimeModels`, `materials`, `playButton`,
  `PlayControls` and `StickerBook`.
- `tools/play/scenarios/games-fit.js` also finds words squeezed into a column with room at either side, and
  drawn words that leave their button. `games-keep.js` plays the castle's games too. New beside them:
  `tools/play/keep-save.js` (goes on from what an earlier play saved), `tools/play/pretend-voice.js` (a voice for
  a browser that has none) and nine scenarios called `castle-*.js`.

## What was looked at in the running game

All by script (`tools/play/scenarios/castle-*.js`) in a real browser, with real key presses and real touches on what is
on the screen, and the pictures opened and looked at. No real phone or tablet was used, and a pretend voice stood in for
a device's own.

- **All six games, all three rounds, to the last card and on their way again.** In every round of the four word games one
  wrong try was made and the speaker pressed once; Royal Orders was ridden by a child who jumps and stops at the wrong
  things first; the Gallop was ridden well.

  | Game | Keys | Touch |
  |---|---|---|
  | The Castle Gallop | 1280x720 | 844x390, 640x360, 360x640 |
  | Royal Orders | 1280x720 | 844x390, 640x360, 360x640 |
  | Moat Letters, Rhyme Banners, The Story Tapestry, The Castle Library | 1280x720 | 844x390, 640x360, 360x640 |

- The four word games again, by a child who presses on before the cheer is over (1280x720).
- **A child who does nothing,** 50 seconds in each game by touch at 640x360: told what to do after 11 to 14 seconds and
  every 12 after that; the speaker lights with the first reminder, and what to press with the help (in the Gallop, Go).
- **The whole world on foot and in the saddle** at 1280x720: Esme's story and her five dragonets brought home, all
  twenty stars (three with a leap on Domino, one up the stair of giant books), all eight gems, a talk with each of the
  seven friends, a start and a leaving of each game, six windows, three tunes, the bubble from each of its three places,
  up on Domino and down again, the flight to the forest and back, and the page loaded again with everything kept.
- **One run on the built game from the first flight to the last sticker,** with keys at 1280x720 and all on one save: a
  child who has finished the other fifteen worlds flies to the castle, plays the six games through their eighteen rounds,
  and then finds, opens, sings and rides everything there is, as above. At the end nothing is left to do, all 166 stickers
  are earned and the level is 86.
- **After the review,** since it changed how pictures are chosen and how a lost child is led back: the tapestry
  with keys at 1280x720 and by touch at 844x390, 640x360 and 360x640; Royal Orders again at 360x640 and the Gallop at
  640x360; the ribbon across the way into the maze in both ridden games; the keys on the card in every round; and a lost
  child who holds nothing but Go, who was back after 14, 19 and 27 seconds from three places.
- **Every screen of the six games measured** (`games-fit.js`): copies kept while they were played, and the same with the
  widest buttons and the longest cards of 400 draws of every round put in. Nothing covered, cut off, off the screen or
  too small in 30,475 by touch (265 sizes, from 320x504 up) and 7,938 by keys (63 sizes). The smallest letters are 13.4 px.
  The title screen for a child who comes back to the castle: nothing wrong at 522 sizes.
- **What stays behind** when Milo flies away: nothing. Five visits and 24 games started and left give the same number of
  shapes and pictures on the graphics card each time.
- Every place in the world from the ground at 1280x720 (`castle-look.js`), from behind things too; the sleepy windows, the
  sticker book, the travel ticket and the bubble at phone sizes by touch.

## Measurements

Drawing, high graphics, 1280x720, on the built game (`castle-cost.js`, and `castle-play.js` with `COST=1`), the
most of each:

| Where | Draw calls | Triangles |
|---|---|---|
| Where Milo arrives, looking round | 146 | 371,552 |
| The courtyard | 134 | 343,097 |
| The library | 139 | 339,601 |
| The riding meadow | 144 | 367,834 |
| The orchard and its hill | 140 | 352,400 |
| Round the course on Domino | 116 | 318,652 |
| In the bubble | 154 | 369,441 |
| Royal Orders | 142 | 373,282 |
| The Castle Gallop | 95 | 343,706 |
| Moat Letters | 116 | 320,574 |
| Rhyme Banners | 124 | 330,678 |
| The Story Tapestry | 111 | 312,437 |
| The Castle Library | 104 | 297,242 |

Seventeen places were looked at in all, each in four directions; the others lie between these. The brief asks for about
150 draw calls and 400,000 triangles at most: only the bubble goes over the first, by four, for a second or two high up.

All 9,804 tests in 325 files pass, `npx eslint .` and `npx tsc --noEmit -p .` are clean, and the production build works.

What is made anew in every frame for the windows' leaves and the order flags, and thrown away again, came to 14 KB when the
reviewer looked, and comes to less than 2 now. Finding the way for a child who is lost takes 0.04 ms on the average and 0.7
at the worst, over 3,000 places.

## Unfinished or doubtful

- **Nobody has listened to the sounds.** They were measured against the others for loudness, brightness and
  sudden starts. Someone should hear them: Domino's hooves in each gait first, then the tune and the friends'
  voices.
- **No real phone or tablet was used,** and speed on a mid-range phone is not known. Screens were a browser's,
  at the sizes given above, drawn by software.
- `README.md` does not mention this world yet; it was not mine to change.
- **The balloon card with sixteen worlds,** measured at 1,820 sizes in five states (`balloon-card.js`): in each
  state 223 sizes have something wrong, all of them very small or low windows. At 207 (280 to 540 high) there
  is no picture to be seen, at 100 (280 to 500 high) the card scrolls, at 12 (915 to 1000 wide, 280 to 304
  high) something is out of view and at 6 of those a button too. It was not mine to change, and I did not
  measure how it was with fifteen. Look at it again when three worlds join.
- What was noticed and left as it is:
  - Beside a friend, the round button of a child on Domino says "Talk to …"; the way down comes back a few
    steps on. It is the shared rule for every vehicle.
  - Little ones can be found while riding past them, in a race too, as in the other worlds.
  - In Moat Letters at 640x360 the strip with the answer lies over the far row of stones for about three
    seconds. The same letters stand on the buttons.
  - In the Story Tapestry's view the small flags on the hall's front beam are partly melted away, since they
    hang close before the camera: it is the game's usual see-through.
  - Behind the giant books, with the camera outside the east wall, Milo is only partly seen.
  - An answer to a wrong try pressed before the round's question has been said is only written, not spoken.

## Rulings

Each is in the ledger with its reason and what to change if it is wrong. Those most worth a second opinion:

- Royal Orders is played in the saddle in a riding meadow, not at a table in the hall, since games with full control
  were asked for.
- In the Castle Gallop any place finishes the round and is cheered. The friends keep to shares of the child's own pace,
  wait when they are well ahead, and make way; a child who rides well wins.
- Royal Orders has no help with the steering, but for the way back when a child is lost. A slow or clumsy rider needs
  about two to four minutes for a round.
- A child who has lost the way and only holds Go is carried back by Domino, at an easy canter.
- In the Story Tapestry a picture is read at the first tap and hung at the second.
- What is to be read is not said aloud before the child asks for it at the speaker, or help comes. The word to be
  spelled is said, but not shown.
- E reads the card aloud while one of the castle's games is played.
- The six stories come back longer from round to round, instead of new ones each time.
- Ordinary words only: a sled is left out, since Britain says sledge, and so is every word with a picture that has more
  than one common name.
- A press within 0.4 s of one that did something counts as the same press.
- Percy has two tails: a fan when he stands, a folded train when he rides.
- Only Domino's hooves are heard in the race, not the other seven ponies'.
- The tune is quieter than those of most other worlds, since four of the games are for listening to words.
- Places have their names on boards ("hall", "library", "garden", "pony", "den", "maze"), as in a picture dictionary.

The full list:

- Setup: Royal Orders is played on the pony in a riding meadow, not at a table in the hall — older children want
  more games with full control, and doing what a sentence says with the reins in hand is the reading itself; the
  hall holds the tapestry — if wrong, one rules file and one camera.
- Setup: words that join are on the shutters of the helping job, not a game — six games is what a world has — if
  wrong, the words come off the shutters.
- Setup: the friends in the race move along the course and do not ride by the pony's full rules — they can never
  be stuck or crash, and they can wait — if wrong, `gallopRace.ts` alone.
- Task 2: the moat is the same width all round, with its inner corners rounded less than the plan said — with
  rounder ones the castle's corner towers would have stood on the bank — if wrong, one number in `sites.ts`.
- Task 2: the brooks rise at springs of their own in the park and run to the sea — the moat lies lower than the
  park, so no brook could run out of it — if wrong, the two lines in `sites.ts`.
- Task 2: the stepping stones are always three rows of three, and a pair of letters that make one sound is one
  stone — every word is then three hops — if wrong, the rows in `layout.ts`.
- Task 2: the giant books to climb stand by the east wall of the courtyard, not in the library — there they
  would hide the game's shelf — if wrong, one site.
- Task 2: the library is the castle's fourth corner tower, and it and the great hall are open to the south — the
  camera follows from the south and must see in — if wrong, their walls.
- Task 2: the orchard's fifteen apple trees are placed by hand and nothing else grows on the hill — its top is a
  place to look out from and to land on — if wrong, one list.
- Task 3: every press before the very edge of a jump gives a leap, a late one without the burst of speed (the
  plan had "later than 0.24 s is too late") — a press is never a dead button — if wrong, `PONY.late` and the
  rule for a clean leap.
- Task 3: the ford is wider, with its stones in the south half and an open lane for the pony, and the west gate,
  north gate and small bridge are wider — she needs room of her own beside the stones — if wrong, `sites.ts`.
- Task 3: she never stands on top of a jump and will not step back over one — a pony balancing on a hedge looks
  wrong and could be stuck there — if wrong, two rules in `pony.ts`.
- Task 4: the brooks can be leapt anywhere along them, not only where the course crosses — a child who rides
  freely meets them everywhere — if wrong, `FREE_HURDLES` in `layout.ts`.
- Task 4: she waits beside the stables looking along the way round, not at the stable doors — a child who only
  holds Go then joins the course in its own direction, and it keeps the shared test that every vehicle has
  thirty-five clear metres ahead — if wrong, `PONY_SITE`.
- Task 4: the three stars over hedges hang 10 cm lower than planned — so that a leap at every gait, asked early
  or late, reaches them — if wrong, `HEDGE_STAR` in `layout.ts`.
- Task 5: nine arches stand over the course, one with a golden shoe at the start and eight with "canter" or
  "gallop" on a banner before and after the sharpest bends — reading them is worth something, because flat out
  she runs wide of those bends — if wrong, `ARCHES` in `layout.ts`.
- Task 5: at a gallop she turns in a circle of twenty metres, where the plan had thirteen — with the tighter one
  nothing was ever gained by easing off — if wrong, `PONY.turn.gallop`.
- Task 5: the friends ride at shares of the child's own pace, never faster than their best, wait when they are
  well ahead and make way for Domino — good riding wins, a steady canter comes second to fourth, and a child at
  a tenth of the speed or standing still half the time comes first at least once in three races (measured with
  pretend riders) — if wrong, `GALLOP`.
- Task 5: there is no count of tries and no rematch: any place finishes the round and is cheered — the hub has
  no number of tries to give, and the help is in how the friends ride — if wrong, one field.
- Task 5: Domino eases in right behind another pony instead of riding into it, and a friend in her place moves
  over — nobody bumps and nobody is pushed — if wrong, `easedIn` and `apartFrom`.
- Task 6: what is shared by the word games is built here, not in task 7, and uses the clockwork of the harbour's
  quay games (`quayGame.ts`) — it is the same: turns, rests, help after two tries or 25 seconds — if wrong, one
  small file.
- Task 6: jumping a fence on the way to a place, and standing still before a jump, are not answers at all — a
  child may play in the meadow and may stop to read — if wrong, one line in `did`.
- Task 6: where two places share ground (next to the barrel, in front of the shed) either is right when it is
  the one asked for — both are true — if wrong, the boxes in `ORDER_PLACES`.
- Task 6: she begins at the south edge of the meadow looking north, not beside Tabitha — everything an order can
  name is then before her — if wrong, `ORDERS_START`.
- Task 7: *sled* left out (Britain says *sledge*), and *lid*, *pin*, *map*, *mug* are not spelled — a picture of
  them has more than one common name — if wrong, two or three words fewer to spell.
- Task 7: each word has its own list of what may be on the other stones, worked out by trying every way across
  against the two lists of unkind words, and never a letter that looks or sounds too like the right one (b and
  d, c and s, m and n) — if wrong, a deal is a little easier than it might be.
- Task 7: six stories of five pictures, each told in three, in four or in five, in place of separate stories for
  each round — thirty pictures serve all three rounds, and a story met again is told more fully — if wrong, a
  child who plays all three rounds meets a story twice.
- Tasks 8–11: the word to be spelled is said aloud with its picture, its letters are not — hearing *cat* and
  spelling it is the task; the sentences of the tapestry and the words of the library and banners are never said
  before the child asks — if wrong, one line to leave out.
- Tasks 8–11: while the odd one out is looked for, the tower's own banner is blank — with a word to go by it
  would be the first round over again — if wrong, that round is a little harder.
- Tasks 8–11: in the tapestry a first tap picks a picture out so that its sentence can be read, a second tap or
  the big button hangs it; in the other three games a tap chooses at once — if wrong, one tap more or less.
- Task 12: the castle's games join the shared hub through a file of their own, one line in each of its functions
  — two other worlds change the same file at the same time — if wrong, a small file folded into a large one.
- Task 12: when a ridden game ends Milo is still in the saddle where she stands, as in the other worlds' races —
  he can ride on, or get down — if wrong, one row of `DROP_OFF`.
- Task 12: Royal Orders begins two metres further west than task 6 had it — there she stood against the last
  hedge of the course and could not hop — if wrong, `ORDERS_START`.
- Task 13: the bubble rises out of its hoop before it drifts, and the hoop stands on a post with its middle 2.4
  m up — else it went through an arch and the maze's hedges — if wrong, `BUBBLE.climb`.
- Task 13: it can be asked down at the courtyard while it has not begun to pass; asked too late there is no
  button and it floats on — a child is out of it within half a minute either way — if wrong, `earlyStop`.
- Task 13: how high the castle's roofs may stand is fixed now (`TALL` in `sites.ts`), as the bubble floats over
  them — the drawing keeps to it — if wrong, `BUBBLE.high`.
- Task 14: an order, a banner, a picture's sentence and a book's title are not said before the child asks at the
  speaker or help comes, and the word to be spelled is said but not written until it is spelled — reading is the
  game — if wrong, one `say` each.
- Task 14: help that comes for an order reads it out with the arrow — a child who cannot read it yet has then
  heard it, and sees where it leads — if wrong, one line.
- Task 14: the joined word of a window ("Rain, bow. Rainbow!") is written here (`joinedLine`) and spoken in task
  25 with the other sounds — if wrong, nothing.
- Task 16: a lawn with flagstone paths inside the walls, not a paved yard as the design had it — it is a home,
  and grey paving looked like a fortress — if wrong, one row of paint.
- Task 16: each path lies on a level of its own where paths meet, and flat shapes are cut along the folds of the
  drawn ground — else the stones of two paths mix, and stones dip out of sight on a slope — if wrong, `LEVELS`.
- Task 16: the mown course stops at the banks of the brooks, and the brooks' water has a small material of its
  own — one plane of sea is drawn over the whole world, and a brook stands higher than that — if wrong,
  `Roadway.tsx`.
- Task 16: the ground's paint may change by 0.33 between neighbours, not 0.3 as in the other worlds' test — one
  short soft stretch of sand in the east reaches 0.311 — if wrong, a slightly harder edge there.
- Task 16: the letters are plain numbers in `src/game/logic/lettering.ts`, drawn before their own task — arches,
  name boards, shutters, stones and buttons are all written in the one hand — if wrong, nothing.
- Task 17: places have their names on boards ("hall", "library", "garden", "pony", "den", "maze") — like a
  picture dictionary, the thing itself is the picture — if wrong, `nameBoard`.
- Task 17: the den has a face that sleeps and smiles, with no spikes and no open mouth — the first one looked
  cross — if wrong, `buildDen`.
- Task 17: the jumps of the course stand in three groups, shown as each race has them, but what stops Milo on
  foot is always there — nobody is on foot on the course while it is raced on — if wrong, a hedge he bumps into
  before he sees it.
- Task 17: the landmarks are 83,000 triangles in four pieces, where the plan had 80,000 — with one piece behind
  the camera nearly all the time it is within the budget — measured in task 26.
- Task 18: the shutters themselves, the words on them and the pictures behind them are drawn by the castle's own
  scene, with the pictures of task 21 — the shared scene draws one shape for all six places of a job, and here
  no two are alike — if wrong, nothing.
- Task 18: a moon hangs over a sleeping window and the sun over one that is awake — a child sees from afar which
  are still to do — if wrong, two shapes.
- Task 19: each friend carries what their game is about — Leo a prize rosette, Tabitha a scroll with a seal,
  Cordelia a water lily, Percy a poet's bow and a quill, Walter a storybook, Pandora three books and a pencil,
  Esme a ring for blowing bubbles — a child who cannot read yet can tell who does what — if wrong, only looks.
- Task 19: Percy has two tails, a fan when he stands and a folded train when he rides — a fan three metres wide
  would hide the ponies behind him and stand in his neighbours — if wrong, one word in the scene.
- Task 19: tummies, cheeks and brows are patches laid on the skin, not balls sunk into it — a clean edge with a
  third of the triangles, which all seven friends needed to stay under 4,800 — if wrong, only looks.
- Task 19: no tree grows between the way in and the front of Esme's den — a poplar stood before its sleeping
  face, seen in the running game — if wrong, one tree.
- Before task 20: windows, flowers, ivy, books, signs and stones that show have no shadow of their own — they
  are too small or lie too flat for one to be seen, and everything that casts is drawn twice — if wrong, take
  the word `quiet` off a line.
- Before task 20: the castle's places are made by nearness (`PLACES` in `landmarks.ts`), not by a list — a thing
  moved on the map moves to the right piece by itself, and a test holds each piece to a sphere of 33 metres — if
  wrong, one middle to shift.
- Task 20: the feet are put where each gait puts them and the joints follow — a walk of four beats, a trot of
  two, a canter of three and a gallop of four can be told apart by looking, as the design asks — if wrong, only
  numbers.
- Task 20: no bit and no reins, a soft halter with a bell and a handle on the saddle to hold — she is asked with
  a word, never pulled — if wrong, one shape.
- Task 20: the ponies are one batch and one draw, each in four shapes from fine to simple by how far off it is,
  and the sun always sees the simplest — eight ponies with riders would else have cost sixteen draws and 60,000
  triangles — if wrong, `PONY_DETAIL`.
- Task 20: a friend who rides keeps their own shape, without their feet and with a leg hung on each side — no
  second set of friends to look after — if wrong, a shape each.
- Task 20: the dragonets ride in Esme's baskets only once they are home, as the families of the Cup do — if
  wrong, one condition.
- Task 20: the camera goes up with less than half of a leap, keeps out of walls and towers and lets hedges and
  bushes melt — a leap is seen as a leap, and nothing whips round — if wrong, `RIDE_SHOT`.
- Task 20: the friends' ponies nibble while they wait for the word — nobody at the start looks as if they were
  in a hurry — if wrong, one word.
- Task 20: her pat is two hearts, an apple in three bites and her head turned to Milo; his arm does not move —
  Milo's own movements belong to the shared code — if wrong, an animation there.
- Task 20: the play button, five icons, the kinds of pads and the cards of keys were made here and not in task
  24 — the page stops without them, so nothing could be looked at — if wrong, nothing.
- Task 21: the pictures are plain numbers, drawn by the same code in the scene and on the buttons — a picture on
  a button is the very one on the banner — if wrong, a drawing each.
- Task 21: what is read has its own light and is one batch — a word is as plain in the shade of the hall as on
  the bridge, and thirty things cost one draw — if wrong, one material.
- Task 21: the furniture of a game is only there while it is on, and so are its letters — the courtyard, the
  hall and the library stay free to walk in — if wrong, one condition.
- Task 21: the stars of the hall, the library and the stepping stones moved to one side — each stood before a
  word in a game; a test now sends rays from the camera to the corners of everything that is read, in every
  round — if wrong, three places on the map.
- Task 21: Rhyme Banners remembers the words its letter was changed from (`was`) — in the third round the last
  word hung twice — if wrong, one field.
- Task 21: the whole alphabet stands along the edge of Pandora's shelf — help that is always there, and takes
  nothing from the game — if wrong, one line.
- Task 21: the flags of the Royal Orders fly at all times but the round's own — bare poles would look forgotten
  — if wrong, one condition.
- Task 22: up in the bubble the button to come down stays on the screen, and nothing else — the play controls
  hid everything while Milo cannot walk — if wrong, one condition in `playButton.ts`.
- Task 22: it can be asked to come down only after four metres — a finger that presses twice at the hoop would
  have changed where it goes — if wrong, one number.
- Task 22: the camera keeps its distance and looks from a little to one side where a wall is behind the bubble —
  coming in close cut the bubble off at the foot of the picture — if wrong, `freeHeading`.
- Task 22: in the courtyard Milo is set down looking west over the court — looking north the camera stood
  outside with the gate tower between — if wrong, one angle.
- Task 23: the castle's ticket is the gold of a long afternoon (#ffcf70) — plum lies too near the canyon's lilac
  and the peaks' pink — if wrong, two entries in `Stickers.tsx`.
- Task 23: the picture of the Gallop is the whole of Domino in the air over a pole — a head behind a hurdle
  looked like a hobby horse — if wrong, one picture.
- Task 24: a press within 0.4 s of one that did something counts as the same press — young fingers press twice,
  and what comes next would be chosen unread — if wrong, one number.
- Task 24: E reads the card aloud while one of the castle's games is played — the speaker needs a key of its
  own, and E did nothing there — if wrong, one condition in `interact`.
- Task 24: the speaker lights only once the child has been asked again and has still done nothing; it never
  lights beside the help — reading comes first, and only one thing glows at a time — if wrong, one condition.
- Task 24: Royal Orders says its reminder and shows no words about the speaker; its Jump button lights too once
  help is there — the card already carries the order — if wrong, one line each.
- Task 24: the library's card is away while a turn is cheered, asks "Look at the second letter too!" in the last
  round, and marks in the alphabet only the letters that tell — the books tell the rest — if wrong,
  `libraryCard`.
- Task 24: in the library's second round the shelf stands beside its buttons with the book where it would go,
  and the card no longer repeats the word — on a phone the shelf in the scene is too small to be read — if
  wrong, one field of the pad.
- Task 24: no ticks in the Gallop, a race strip instead, as at the Canyon Cup — nobody counts turns in a race —
  if wrong, one line.
- Task 24: the buttons are there with a keyboard too, as at the quay, and wear their number — a mouse is a
  finger as well — if wrong, one condition.
- Task 24: Jump stands over the steering arrows at the left and not over the pedals — one thumb keeps asking her
  to go while the other jumps — if wrong, one place in the grid.
- Task 24: the way down from Domino stands where a kart has it — one place to learn — if wrong, one class.
- Task 24: the reins come down in size with the height of a phone held sideways, never under 4rem — the order
  and what is said have room over them — if wrong, `--steer-size`.
- Task 24: the alphabet stands in two rows on every screen held upright — one row would have letters of 11 px —
  if wrong, one media query.
- Task 24: the cameras leave the card and the buttons the room that was measured for them, in pixels, by game
  and by the shape of the screen — a share of the height was right on one screen only — if wrong, the table
  `ROOM`; whoever changes the styles measures again.
- Task 24: the line with a story's loose pictures is in the scene only on wide screens — elsewhere it would be a
  small copy of the buttons, and without it the tapestry is seen from much nearer — if wrong, `lineShown`.
- Task 24: on a screen held upright a told story has its picture on the card, as the page of a book, the first
  with the title as on a cover — four pictures side by side are too small there — if wrong, one style.
- Task 24: while a story is told on a phone Milo need not be in the picture, and on phones held sideways he
  stands half behind a button in the Story Tapestry — the pictures are what is looked at — if wrong, one
  condition in `wordShot`.
- Task 24: the hall's star stands half a metre further east — it stood before the fifth picture on narrow
  screens — if wrong, one number.
- Task 24: the window's card gives way to a tune or a game, sits at the bottom on phones held sideways and moves
  the notes down where it is at the top — it never covers what is asked — if wrong, `ShutterCard.tsx`.
- Task 25: Domino's hooves are one sound to a foot at a walk and a trot and one to a stride at a canter and a
  gallop, told of a picture early instead of a loop like an engine's — they keep even time at any number of
  pictures a second, and she is no machine — if wrong, `Hooves`.
- Task 25: only Domino's hooves are heard in the Gallop, not the other riders' ponies — six ponies would drown
  Leo — if wrong, one loop.
- Task 25: what a child asks to have read is said at once and never talked over; what a friend says meanwhile
  comes after it — it was asked for — if wrong, the turn "asked" in `speechTurns`.
- Task 25: the rest after a turn lasts for as long as a friend is still talking, at most 12 seconds more, and a
  press goes on at once and lets the talk go — a verse takes longer to say than any fixed rest, and the next
  question went unsaid — if wrong, `HUSH`.
- Task 25: who is passed in the Gallop is said only when nothing else is — it cut off "Now jump!" — if wrong,
  one line in the director.
- Task 25: an opened window says its word, in halves and whole, before the count — the word is what it is for —
  if wrong, one line.
- Task 25: "The word is rain", not "This is a rain" — one sentence that is right for every word — if wrong, one
  line of `castleWords.ts`.
- Task 25: the tune is quieter than most of the others — four of the games are for listening to words — if
  wrong, one number in the generator.
- Task 25: the sound for a press that nothing comes of is made in one place, `answered`, for buttons, keys and
  the things in the scene — the arrow keys were silent — if wrong, one function.
- Task 26: no help with steering is added in Royal Orders — a round takes a slow or clumsy rider about two
  minutes, no other race has such help, and full control was asked for — if wrong, the smallest take longer than
  they like; a little pull towards the way in `tickOrders`.
- Task 26: a friend keeps out of the eight metres behind Milo unless it is well to one side — the camera looks
  over his shoulder there — if wrong, `GALLOP.wake`.
- Task 26: words of the moment fade in the Gallop, and a hint goes as soon as it does not hold — a hint that is
  not true sends a child the wrong way — if wrong, `stillTrue` in `castleWords.ts`.
- Task 26: Go lights up in both riding games for a child who has been told and still stands, but not where she
  is to stand still — if wrong, `reinOf` in `castlePad.ts`.
- Task 26: who is ridden past is a remark by the way for the eye as for the ear, and does not take the place of
  words still being read — if wrong, `byTheWay`.
- Task 26: the dragonet's wing tips are three centimetres further in — it then fits the baskets of the Cup's
  karts, as the other little ones do — if wrong, one point of `buildDragonet`.
- Task 26: the gate's towers have a window towards the bridge only — the leaves of the door lie folded back over
  the other side — if wrong, two plain bits of wall over the doors.
- Task 26: no comma after "Then" in a story — British books for this age leave it out, and nothing can be
  misread there — if wrong, one line in `storyLines`.
- Task 26: these three stay as they are — more room for them would move the camera back in every story on every
  phone, for a sentence or two — if wrong, three numbers of `ROOM` in `castleKit.ts`.
- Task 26: on a narrow phone the arrow takes the place of the friend's face — the words keep their lines when
  help comes, and the way matters more then than who asks — if wrong, two rules in `castle.css`.
- Final: a way-finder of my own rather than the harbour's `kartWay.ts` — that file is not mine, and its shore
  margin and two-metre squares would shut the castle's bridges — if wrong, two files do much the same.
- Final: a lost child who only holds Go is carried back by Domino, at an easy canter, and is told so ("Domino
  knows the way back. Just press Go!"); a rein turns her half as hard while she knows the way — nobody should
  have to read an arrow and steer at once to get back — if wrong, `knowsTheWay` in `castleHub.ts` goes and the
  arrow alone is left.
- Final: in Royal Orders the way back is shown until she is in the meadow again, and not only until she is near
  it — it went out behind the trees — if wrong, one number.
- Final: the everyday test tries places twenty metres apart; `APART=5` tries them all in some minutes, by hand,
  whenever the ground or the way-finder changes.
- Final: no picture is picked out until the child picks one, and one is read before it is hung: "If this one
  comes first, tap it again to hang it up!" — if wrong, `chosen` in `storyTapestry.ts`.
- Final: between the first and the last picture the question is "Which one now?" — "What comes next?" and "What
  comes after that?" are words that sentences themselves begin with — if wrong, one line.
- Final: looking at another thing puts a reminder off by half as long as the looking took: a child who reads one
  after the other is told after 24 s instead of 12 and helped after 50 instead of 25 — if wrong, one line in
  `castleGame.ts`.
- Final: one line on the plate that is true in all three rounds ("Say the words aloud, and listen for the
  rhymes!"), and the card under it says what to do in this one — the plate's line is one to a game in the shared
  list — if wrong, a line for each round needs a change to shared code.
- Task 26: 154 draw calls for a second or two high up in the bubble stand — it is the one moment with the maze,
  the course and the whole castle in one view — if wrong, the bubble's way goes lower over the maze.
- Task 26: beside a friend the round button of a child on Domino says "Talk to …", and the way down comes back a
  few steps on — it is the shared rule for every vehicle (`actionNow`) — if wrong, the order there changes for
  all worlds.

## For the coordinator: the Canyon Cup

None of this is on the branch, but for the dragonets' wings: it was tried in a throw-away copy of the
sources, with the castle joined to the Cup, and what follows is what was measured there.

- **Joining** is `"castle"` in `CUP_WORLD_IDS` (`src/game/logic/cupField.ts`) and a team in `KART_TEAMS`
  (`src/components/canvas/worlds/canyon/palette.ts`).
- **The team's colour:** old gold, `{ color: "#b8901c", dark: "#8f6e12" }`. By the measure the Cup's tests use
  it is 0.128 from the beach's, 0.129 from the peaks' and 0.149 from the jungle's (they ask for more than 0.09),
  and far enough from Milo's red. Honey, stone, cream, rose and terracotta all lie too near another kart.
- **Every friend's model fits in a kart, but Percy must fold his tail.** With his fan open he would be shrunk
  to a third of his size (0.34); with it folded he sits as large as the others (0.62). In `karts.ts`, both
  calls of `fitFriend(getFriendModel(species))`, in `seatFriend` and `buildFriendDriver`, want
  `species === "peacock" ? buildPeacock("train") : getFriendModel(species)`, with `buildPeacock` from
  `characters/castleFriends`. Esme sits at 0.41, as wide as her wings (Coral the seahorse is at 0.42); Leo,
  Tabitha, Cordelia, Walter and Pandora between 0.55 and 0.62.
- **The family that rides along** is Esme's: her five dragonets, once they are home. They fit down inside the
  baskets of a kart; a test on this branch keeps it so.
- **Tests that want new numbers** when a world joins: how many friends and karts race (83 to 90 racers, 84 to
  91 places in the batch), where Milo stands on the grid, how many families ride along (15 to 16) and how the
  racers' paces are spread, in `cupField.test.ts`, `cupField.joining.test.ts`, `karts.test.ts`,
  `karts.joining.test.ts`, `field.test.ts` and `lapRace.test.ts`.
- **One limit is passed:** the whole field seen from far off came to 61,546 triangles, and `karts.test.ts`
  allows 60,000. With three worlds joining, the far-off karts will want to be simpler, or the limit higher.
