# Everybody's Storybook: design

## What was asked, and what it is for

"Make a profile and story of each animals in storybook." Wonder Island has 218 animals besides Milo.
A child has met them, raced them, brought them home and run with them over Friendship Field; now each
of them gets a page of their own in a storybook inside the game: a picture, a short profile and a
little story, read aloud for whoever cannot read yet. It is the quiet corner of the game: nothing to
win, nothing to wait for, good for the last ten minutes before bed.

## What there is

- **219 pages.** Milo first, then all 218 animals, island by island in the order a child meets the
  islands, families together (Dottie, then Pip, Pop and Puddle). Everybody is in it from the start,
  also from islands that are not open yet: a book has no locks.
- **A page** has
  - a **pop-up picture**: the animal's own 3D figure on a small hill of its island, with some of the
    island's own things round it, whoever else is in the story, and perhaps a paper cut-out. The
    things stand up out of the page one after another as it is opened, the animal last with a hop.
    Then everything is still. A tap on the picture: the animal hops and says hello in its own voice.
  - the **name** ("Olive the Owl"), and the island they live on;
  - the **story**, with a title: 60 to 95 words for a friend, 40 to 70 for a little one, sentences a
    small child can hold in their head, each story with a shape of its own and no moral hung on it;
  - the **profile**: loves, is good at, best friend, family (faces that lead to their pages), and
    **"Did you know?"**: one true thing about the real animal, never the same one twice. What is told
    of dragons is told as what stories say.
- **Contents**: the nineteen islands as a row of stickers, and everybody of the chosen one with their
  face and name. Whoever's story has been read has a ribbon on their picture.
- **Read to me** reads the page from the name to the last fact, one sentence after another, and the
  sentence that is being read is marked. It goes on over the turn of a page until it is pressed again.
- **Ways in**: the title screen and the pause card. It opens where it was closed.

## How it looks

An open pop-up book: a cover in the castle library's lilac, cream paper, the game's own type and ink.
On a phone held upright the picture stands above the words; held sideways or on a wide screen it is
the left page and the words are the right one. The picture is the one loud thing. The words are large
and quiet, nothing beside them moves, and all buttons sit in one bar at the bottom: back, Read to me,
on.

Studies of picture books on screens find that things which move and have nothing to do with the story
take a child's mind off it. So nothing moves by itself but the page as it opens.

## Ways it could be built

1. **A small 3D picture of its own inside the book** (chosen). A second, small canvas in the page,
   drawn only while something moves; the island behind the book rests meanwhile. Every animal looks
   as it does in the game, for no new pictures at all: 219 drawings would be megabytes, and never
   quite them. Costs a second WebGL context while the book is open.
2. *Drawing in a corner of the game's own canvas and copying it over*, as Photo Flight does. One
   context, but no sky of paper behind it, only as sharp as the island, and every hop would have to be
   copied frame by frame.
3. *Drawings (SVG)*, as the stickers. There are faces of everybody, but no bodies; 218 new drawings
   that a child would compare with the animals they know.

Where a browser refuses a second context the page shows the animal's face from the sticker book.

## Rules

- Everything the game promises holds here too: no violence, no fright, nothing lost, nobody told they
  are wrong, no clock, no reward for reading more, no personal data; what has been read stays on the
  device with the rest of the save, and "Start over" clears it.
- Everybody is as they are in the game: how they look, what they wear, what they say, where they live,
  who their family is. Whoever has no name of their own there (seven ponies, six lambs) has one in the
  book.
- `src/game/storybook` holds words and rules and knows nothing of three or React.
- The picture is made in small steps, one thing a frame, so that the words are there at once and no
  phone stands still. At most 40 draw calls and 80,000 triangles.
- It comes along with the game, so that it opens at once and without internet. (Planned as a file of
  its own, fetched when the book is opened; measured, that saved nothing on the first visit.)
- With "reduce motion" the picture is simply there, and pages change without sliding.

## Left out

Stickers or points for reading (the counts of the sticker book stay), games in the book, visiting an
animal from its page, printing, other languages, recorded voices.
