# Ledger: Everybody's Storybook

Plan: `docs/superpowers/plans/2026-12-26-storybook.md`. Design: `docs/superpowers/specs/2026-12-26-storybook-design.md`.

  Ruling: "storybook" is a book inside the game with a page for every single animal, and Milo's as the first — the words were "a profile and story of each animals in storybook" — if a printed book or a web page was meant, the texts in `src/game/storybook/chapters` can be used for it as they are.
  Ruling: designed and built without asking for approval of the design first — the first request says not to stop after a plan.
  Ruling: no stickers and no points for reading — a story is not a task, and the counts of 208 stickers and 10,000 points are complete — if wrong, it is one more badge.
  Ruling: on a page, and when it is read aloud, the short profile comes before the story (name, first words, loves, good at), then the story, then "Did you know?", then the faces of the best friend and the family — a child wants to know who it is about before something happens to them — if wrong, the order is one list in `spoken.ts` and one in the page.
  Ruling: best friends go both ways, all but the three marmots, who are each other's in a ring — "Olive's best friend is Milo" and Milo's is somebody else would be a sad thing to find out — if wrong, it is one test.
  Ruling: the six lambs and seven of the ponies get names that are only in the book, with "Lola's lamb" and "Esme's pony" beside them — in the game they are called after whom they belong to, and a page about "Lamb" six times over would be nobody's — if wrong, a line in a chapter.
  Ruling: every other picture is mirrored, and bedtime pages have a night sky — 219 pictures from one arrangement would look alike.
  Ruling: the models of Rainbow Forest and Snowflake Hills moved out of their components into `models.ts` files, unchanged — the book needs them without the island round them.
  Ruling: a doubled last corner of an outline no longer moves the corners after it in the castle's word pictures (`layered`) — the book's "hut" showed it as a stray corner; the game's own pictures are the same as before (its tests pass) — if wrong, a one-line change.

## The other chapters (tasks 1, 3 and 4)

- All 219 pages are written: Milo, 105 friends, 87 little ones, 20 guests and the six lambs.
- Ruling: stories of little ones and lambs have 40 to 80 words, all others 60 to 100 — a page
  should be read in a minute or so, and the pages of the little ones are the simplest — if wrong,
  a number in `pages.test.ts`.
- Ruling: every animal has a best friend who names it as theirs too, mostly on another island —
  so that a child who follows the friends gets about the book — if wrong, one word on two pages.
- Ruling: facts are told as they are for the kind of animal in general, the way a picture book
  does ("a moose's antlers fall off every winter", which is true of the bulls), and facts with a
  number that nobody could back up lost the number: the muscles in an elephant's trunk, how many
  years a donkey remembers — if wrong, a sentence on a page.
- Looked up: the red dragon of Wales, how big the first dragonflies were, the elephant's trunk,
  the donkey's memory, how far a fennec jumps, how many songs a nightingale knows. The rest is
  general knowledge and was not looked up one by one.
- Ruling: a dragonfly's wings are held up, turned to the reader and a quarter shorter in the
  book, and she is seen from the side — flat out, as in the air, they were four thin lines, and
  the face between them was tiny — if wrong, one constant in `figures.ts`.

## The open book (task 5)

- The parts are called other things than in the plan: `StoryWords.tsx` is what is written on a page
  (profile and tale), `StoryPicture.tsx` the picture with what stands in for it, `ClosedBook.tsx` the
  cover, `StorybookPanel.tsx` the window that fetches the book, and `readAloud.ts` does the reading,
  as a class that tests can use without a page.
- Ruling: a book of two pages in a wide window (picture and profile left, story right, the fold in
  the middle), and a picture over its words in a high one — it is how picture books lie, and how a
  phone is held — if wrong, two blocks in `storybook.css`.
- Ruling: on a phone held sideways the picture has the left page to itself, every button stands at an
  edge where a thumb is, and "Read to me" is a picture only (its words are still there to be heard);
  the list of everybody has no heading there, and the islands stand in its place — half the screen
  was buttons and headings before — if wrong, one block each.
- Ruling: what an animal says is a speech bubble under the picture with its tail towards it, and
  there is no other bubble in the picture — the same words twice would be read twice.
- Ruling: a sentence to a line, as in first readers.
- Ruling: the picture is drawn at up to twice the pixels at every quality, and only while something
  in it moves — it is small, and stands still most of the time — if it is too much for a phone, one
  number in `Stage.tsx`.
- Ruling: a page turns every 320 ms at most, and a held arrow key turns one page.
- Ruling: opening the list stops the reading; whoever is chosen there is read about if somebody was
  being read about before.
- Ruling: saying hello to an animal is only spoken while nobody is being read to; the hop and its
  sound are there always.
- Ruling: the title screen has the islands and the storybook as two picture tiles under "Play", and
  beside it on a low screen; the pause card has its four other choices two by two — a row more would
  not have fitted on small phones. On those the pause card's help gives way or is scrolled: it ran
  out of the card there even before.
- Ruling: the storybook has a picture of its own (a bunny standing up out of a book), since the plain
  book has always meant the sticker book.
- Ruling: whatever sticks out over the edge of a card is part of the card: a tap on the arrow at the
  side of the book must not put the book away in browsers that do not know `closedby` (`isOutside`).
- Ruling: in a wide window that is not a big one, a long profile is scrolled rather than that the
  picture gets less than 12rem — on 700×560 the longest left 118 px of picture.

## Played, measured and broken on purpose (task 6)

- `tools/play/scenarios/storybook.js` plays the book in the production build: opening it, leafing with
  buttons, keys, swipes and somebody hammering on them, reading aloud, hello, the list, visiting
  friends, all 219 pages one after another, closing it in every way there is, coming in from the pause
  card, a drawing surface that is taken away or refused, "reduce motion", coming back another day, and
  a download that fails. Played at 320×568 (processor slowed four times, low graphics), 390×664 and
  844×390 and 768×1024 by touch, at 1024×600 and 1280×720 with the mouse and keys, and in the
  plain-files build inside a strict frame.
- After the whole book as much is kept on the drawing surface as after its first page (41 buffers, 6
  textures, 3 programs).
- `tools/play/scenarios/storybook-cost.js` measures it. With the processor slowed four times and low
  graphics, in a container without a graphics card: the words are there after half a second, the
  picture begins to stand up after a good second the first time and at once on later pages, and
  stands after 1.6 to 2.2 s. At most 17 draw calls and 32,000 triangles. The page's file is 211 kB
  (73 kB compressed) and is not loaded before the book is opened.
- 162 deliberate breaks: 142 were noticed at once. Of the other 20, 16 have a test now, among them the
  world that must rest behind the book, which is a rule of the store now (`isWorldResting`). Three
  broke lines that were not needed, and those are gone. One is noticed only by the play: the portrait
  in place of a picture that cannot be drawn.
- Ruling: all figures of the book have one rule for their size — the little ones' own rule gave what
  the grown-ups' gives, but for 3 % — if wrong, one constant.
- Ruling: an island's ring for the keyboard goes round inside its button — the row cut it off in low
  windows.

## Read with fresh eyes (task 7)

- Ruling: the words and pictures of the book come along with the game. The plan had them fetched
  when the book is opened, so that the first visit would not grow. Measured, it grew all the same:
  4,774,691 bytes before there was a book, 4,848,917 with the book as a file of its own (and 73 kB
  more when it is opened), 4,850,422 with everything in it. What the book shares with the game has
  to be handed from file to file then, and twice as many smaller files compress less well. So nobody
  waits for the book, it opens without internet, and the cover that said it did not come is gone —
  if wrong, `StorybookPanel` fetches it again.
- Two readers who had not seen any of it made went through the book: one read the code and played
  it, the other read all 219 pages with their pictures. The first found thirteen things and none of
  them grave; the second proposed 225 changes on 140 pages.
- Of the thirteen, each with a test that failed first:
  - a tune that was not unpacked yet when the book was opened began at its full loudness, or was
    turned down from a loudness it did not have;
  - with the screen switched off, the page that was about to be read was read all the same;
  - the second of two quick taps went through what the first had opened: to a page beyond the chosen
    one, or out of the list again;
  - a voice that cannot speak raced through the whole book in silence; after two lines running that
    cannot be said the reading ends now;
  - after turning the page the keyboard's place was lost, and the page was announced twice;
  - whoever had only read could not start over;
  - with letters of 20 and 24 pixels the reading button lay under the arrows of a low window;
  - each opening of the book left its drawing surface in memory, because paints that the whole game
    shares remember who draws with them: the book has paints of its own (`paints.ts`);
  - a guest who was waiting to say who they are said it into the story;
  - after turning a page with a finger, the next button pressed with a key did nothing;
  - the arrow keys moved the story while the keyboard was in the profile;
  - soft dark spots lay in the picture before the things that stand on them.
- Ruling: whatever puts something else under the finger (a face in the list, a friend's face) holds
  up all other presses for 600 ms; the list's and the reading button hold up only themselves — small
  fingers tap twice — if wrong, whoever picks a page and turns it at once waits up to 0.6 s. A press
  is judged by when it was made and not by when the page gets round to it: a busy phone hears both of
  two taps late.
- Of the 225 changes to the stories 209 are taken as they were proposed, eleven in other words, and
  five left out. Most are a smoother word or a clearer sentence. Some were things that a child had
  better not copy (eating while bouncing, licking the dust, pressing a red button, brushing a
  machine that is running), and some facts that said more than is known.
- Ruling: the book speaks as the game does. "Round" for "around", "straight on", "signal box",
  "jetty", "Post!", "Ladybird", "car park" and "biscuit" stay where the game says them too, and
  "tyre", the game's only one, is "tire" now, as in the book — if wrong, a later pass changes both.
- A story can happen in the snow on a green island (`snowy`): the ground is white then. Four of
  Breezy Peaks do.
- The page for grown-ups says where the book is, that what was read is kept on the device, and that
  starting over clears it as well.
- With letters of 24 pixels the lower buttons of the pause card were out of reach on phones held
  sideways. In windows as low as that (18rem) every card has the whole of the window, and the pause
  card's buttons scroll where they do not all fit; on the narrowest phones they stand in one column.
- Where a profile has more words than room, browsers let the keyboard stop at it. The page draws its
  ring: its own was a hair thin and faded out with the last line.
- 58 more deliberate breaks: 57 were noticed. The other left out the giving back of the paints when
  the book is closed, which nobody would notice: they go with the book.
- Not a fault, though it looked like one: after closing the book the keyboard is at the button that
  opened it only if that was pressed with a key. A finger or a mouse never puts it there anywhere in
  the game, so that the space bar goes on being Milo's jump.
- Open: a press in the very moment in which a card closes can get lost (one in 42 tries of a
  script), with every card of the game.
- Open: with letters a quarter or half as big again, "Read to me" and the closing button lie over
  each other in windows of 900 to 1000 pixels by only 250 to 300. No phone's window is so low and so
  wide.

## The finished book

- 17,650 tests in 631 files pass.
- The play (`storybook.js`) passes on the production build at 390×664 and 844×390 by touch, at
  320×568 by touch with the processor slowed four times, at 768×1024 by touch, and at 1024×600 and
  1280×720 with mouse and keys, all 219 pages one after another included; and in the plain-files
  build inside a strict frame at 1280×720 with keys, and at 390×664 and 844×390 by touch. What came
  last, the ring round a profile, was played once more in both builds.
- Measured again on the finished build in a browser without a graphics card, with the processor
  slowed four times, at 390×664 with low graphics: the first picture stands after 3.4 s, later ones
  after 1.5 to 2.3 s, and the longest frame while turning is 133 ms. At most 19 draw calls and
  42,774 triangles with high graphics at 1280×720. The page's memory went from 24.5 to 25.9 MB in 8
  openings, and from 24.4 to 30.3 MB in 20, with one drawing surface at a time.
- The first visit is 4,850,916 bytes, 76 kB more than before there was a book.
- The title screen with its new button was measured at 816 computer windows, 279 upright and 345
  sideways phone sizes, with everyday words, with the longest and, on phones, as on a first visit:
  nothing touches anything else or leaves the screen.
- Never tried: a real phone, Safari, Firefox, a screen reader, a child. Nobody has listened to it
  being read aloud: which line is read and when was checked with a voice that only pretends to speak.
