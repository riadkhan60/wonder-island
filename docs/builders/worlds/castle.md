# World 17: Storybook Castle (`castle`)

Read `docs/builders/BRIEF.md` first; this file is only what is particular to your world.

- **id** `castle` · **name** "Storybook Castle" (a working name: keep the id, improve the name only if
  you find a clearly better one, and say so in your handover)
- **Opens at** 210 stars
- **Branch** `claude/world-17-castle`

## The place

A castle out of a picture book, where the stories are kept: a wide moat with lily pads, a gate and a
bridge, round towers of different heights under pointed roofs, a great hall with long tables and
tapestries, a library that climbs a whole tower, a kitchen garden, a hedge maze low enough to see
over, stables, an orchard, and rolling parkland with streams and low hedges down to the sea. Honey
stone, moss green, plum and gold, long afternoon light. It is a home and a library, never a fortress.

Seashell Bay (`beach`) has a sandcastle, Puffin Harbour (`harbour`) a drawbridge and Dewdrop Garden
(`garden`) hedges and flowers as tall as trees: give the castle landmarks of its own.

## How Milo moves here

He rides a **pony** who loves to gallop and asks him along. One pedal goes up through walk, trot,
canter and gallop, and each feels and sounds different; the faster the pony goes, the wider she
turns. She jumps low hedges, logs and streams: pressed in good time it is a long floating leap, and
pressed too late or not at all she slows and steps over with care. She never falls, never refuses in
a way that scolds, and never throws Milo off. Free to ride all over the park, over the hedges and
across the streams. (`src/game/logic/kart.ts` and `boat.ts` are the pattern for steering and pace, and
the dragonfly's `dragonflyFlight.ts` for a creature Milo rides.)

She is a friend, not a machine: Milo asks with a word, never with a whip, spur, rein pulled hard or
kick, and she gets a pat and an apple. Call her Domino (black and white patches), or something better.

## What the games teach (your lane)

Words and reading. The island has only letters so far (first sounds in `letters`, capitals and small
letters in `lowercase`, the alphabet in `climbing`): go on from there to spelling short words, rhymes,
reading a sentence and doing what it says, putting a story in order, alphabetical order by the first
letters, and two words that join to make one.

A starting list of six. Reshape them as your design needs, but stay inside the lane:

1. **The Castle Gallop**: laps round the castle and through the park on the pony, over hedges and
   streams, with the whole cast on ponies of their own and the family's little ones riding along. The
   world's race. It teaches pace: easing for the bends, and jumping in good time.
2. **Moat letters**: cross the moat on stones with letters on them, spelling the word for the picture
   on the far bank: first three letters, then four and five with two that go together at the start,
   then a word with its middle missing. A stone that is not next dips with a plop and comes back up.
3. **Rhyme banners**: hang up the banners that rhyme with the one on the tower; later find the one that
   does not, and make a new rhyme by changing the first letter.
4. **Royal orders**: read a short sentence and do it ("Put the red cup under the round table"); first
   one thing, then with *behind*, *between* and *next to*, then two things in the order asked.
5. **The story tapestry**: put the pictures of a little story in order with their sentences, *first*,
   *then*, *after that* and *at last*; the finished tapestry plays the story through.
6. **The library**: put books on the shelf in alphabetical order; then find the place where one more
   belongs; then sort by the second letter where the first is the same.

## Who lives here

| id | Animal | A part they might play |
|---|---|---|
| `esme` | dragon | the family: her five dragonets have wandered off about the castle |
| `leo` | lion | the stables, and the start of the Gallop |
| `cordelia` | swan | the moat and its letters |
| `percy` | peacock | the banners; a poet, and rather proud of it |
| `tabitha` | tiger | the great hall, where the royal orders are read out |
| `walter` | wolf | the teller of stories, and the kindest wolf in any of them |
| `pandora` | panda | the library |

Little ones: a new kind, `dragonet`, called Toasty, Dimple, Wisp, Cinder and Waffle.

The world's helping job might be opening the shutters of six sleepy towers (`open`), and its ride a
soap bubble that Esme blows, big enough to float Milo over the walls and down into the gardens;
choose what suits your design.

## Particular cautions

- **Who reads.** What a child is asked to read is not read out for them at once, or the voice does the
  reading. A button with a speaker on it says it whenever they ask, and help comes by itself after a
  few tries. The other way about, nothing may depend on the voice alone: many devices have none, so a
  word to be spelled has its picture, and a rhyme can be found from the words on the banners.
- **Which words.** Short, common, regular words with one plain picture each. None that is spelled
  differently in Britain and America (the game says "color"), none with two common spellings, none
  that makes a rude word with a letter changed or a stone missed out: test that over every deal. Every
  right answer is right: if two words fit, both are taken.
- **A page for a child.** Letters big and plain, in the hand a child is taught where the font allows
  it, dark on pale; nothing moves behind words that are to be read.
- **No weapons.** No swords, lances, bows, cannon, jousting, dungeons, guards at arms, prisoners or
  battles, in the stories either. Suits of armour may stand about holding flowers. Nobody has to be
  rescued from anybody.
- **The dragons** breathe soap bubbles and warm golden sparkles that go out in the air. They set fire
  to nothing and burn nobody.
- **The stories** are your own: no known fairy tale retold, and no one frightened, lost for long or
  punished in them.
