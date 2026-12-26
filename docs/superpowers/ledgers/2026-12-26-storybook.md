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
