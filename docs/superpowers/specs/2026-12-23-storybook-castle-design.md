# Storybook Castle (world 17, `castle`): design

Written by the builder of the branch `claude/world-17-castle` from `docs/builders/worlds/castle.md`.

## Intent

A castle out of a picture book, where the stories are kept: honey stone, moss green, plum and gold in
long afternoon light. It is a home and a library, never a fortress. The new way of moving is a pony
who loves to gallop and asks Milo along. The learning is a reader's: spelling short words, rhymes,
reading a sentence and doing what it says, telling a story in order, and the order of the alphabet.
The island has only letters so far; this world is where they become words.

## What the child meets

- A moat with lily pads round the castle's own island, and three ways over it: the great bridge in the
  south, a small one in the north, and stepping stones in the west. Inside: a courtyard with a well, a
  great hall open at the front, a library that climbs a whole tower with its side cut away like a
  doll's house, a kitchen garden, and round towers of different heights under pointed roofs.
- Round it a rolling park to the sea: the mown course of the Gallop the whole way round, a riding
  meadow and stables in the south, a hedge maze low enough to see over in the east, an orchard in the
  north, and Esme the dragon's den with its bubble pool in the west. Two brooks run to the sea.
- The mission: Esme's five dragonets (Toasty, Dimple, Wisp, Cinder and Waffle) have wandered off about
  the castle. Home is the den.
- Twenty stars, three of them over hedges, to be caught by a leap on the pony; eight gems; eight
  velvet cushions that sing (the music box); six sleepy windows whose shutters are to be opened (the
  helping job). Each pair of shutters has half a word on each side, *rain* and *bow*, and the picture
  the two make together is behind them: words that join, without a seventh game.
- Rides: the pony; and a soap bubble Esme blows, which floats Milo over the walls to the maze, or back,
  and comes down early if he asks.
- Milo's house is a big book stood open on its edges like a tent, with a door in it.

## The pony: Domino, black and white

- The same steering as the kart. One pedal, Go, takes her up through walk, trot, canter and gallop,
  with a moment's settling at each; each has its own beat, bounce and sound. The faster she goes, the
  wider she turns. Whoa slows her. Nothing is ever pulled, kicked or whipped: Go is Milo asking.
- Jump: pressed in good time before a hedge, a log or a brook, it is one long floating leap, stretched
  to clear it, and she lands a little faster. Pressed too late or not at all, she slows and steps over
  with care. Pressed in the open it is a small hop for joy. Nothing blocks her and nobody falls.
- Free to ride all over the park and over the bridges. Milo hops off beside her anywhere; she grazes
  where she stands, with a pat and an apple.

## The six games (three rounds each)

| Game (id) | Friend | What the child does | What it teaches | Rounds |
|---|---|---|---|---|
| The Castle Gallop (`galloping`) | Leo the lion | full-control laps round the castle against all seven friends on ponies of their own, the five dragonets riding with Esme | pace: easing for a bend, jumping in good time; reading the pace words on the signs | 2 laps, 4 jumps a lap; 2 laps, 6 jumps; 3 laps, 8 jumps |
| Royal Orders (`reading`) | Tabitha the tiger | reads a written order and does it on Domino in the riding meadow | reading a sentence and doing it: *under*, *behind*, *between*, *next to*, *first* and *then* | one thing to do; where to stop; two things in the order asked |
| Moat Letters (`spelling`) | Cordelia the swan | crosses the moat on stones with letters, spelling the picture on the far bank | spelling | three letters; two that go together at the start (*st*, *sh*, *dr*); the middle missing (*b oa t*) |
| Rhyme Banners (`rhyming`) | Percy the peacock | hangs up the banners that rhyme; Percy makes a verse of them | rhymes, and changing one letter to make a new word | hang those that rhyme; find the one that does not; change the first letter |
| The Story Tapestry (`telling`) | Walter the wolf | puts the pictures of a story in order by their sentences, and the tapestry plays it through | order in a story: *first*, *then*, *after that*, *at last* | three pictures; four; five |
| The Castle Library (`shelving`) | Pandora the panda | puts books on the shelf by the alphabet | alphabetical order | by first letter; where one more belongs; by second letter |

Whoever comes last in the Gallop has finished the round and is cheered. What is to be read is never
read out at once: a speaker button says it whenever asked, and help comes by itself after two tries or
a quiet while. Whatever is said is also seen: every word to be spelled or rhymed has its picture.

## Ways considered

- *Royal Orders in the great hall* (put the red cup under the table) or *on the pony*. On the pony: the
  child does what the sentence says with their own hands on the reins, which is more fun for older
  children, and the hall is then free for the tapestry. What it costs: the camera and a place to stop
  must make *behind* and *between* plain, so the shed has a door and a back, and the trees are a pair.
- *Words as pictures of writing* or *as strokes of paint in the scene*. Strokes: the island's own way
  (`glyphs.ts`), sharp at any size, with no pictures to load. The buttons carry the same letters.
- *Friends in the race by the pony's full rules* or *moving along the course*. Along the course: they
  can never be stuck, stranded or in a crash, and a child who is far behind is waited for.

## How the lane keeps clear of what is taken

First Letters matches a sound to a letter, Big and Small Letters pairs capitals with small letters, and
the ABC Climb says the alphabet through; here letters are put together into words, and the alphabet is
used to find a place on a shelf. How Things Grow orders a plant and an animal; the tapestry orders what
happens to somebody, by its sentences. Captain's Compass stops at squares of a chart; Royal Orders at
places named in a sentence. The Canyon Cup's friends drive karts; here they ride, and there are jumps.

## Non-goals

No Canyon Cup places for these friends yet, no new balloon card, no other world's games, no word longer
than six letters to be spelled, no capital letters to choose from, no story that needs the voice.

## Anti-goals

No weapons, jousting, dungeons, guards, prisoners or battles, not in the stories either; nobody rescued
from anybody. Dragons breathe bubbles and golden sparkles and set fire to nothing. No fairy tale retold.
Nobody falls off, refuses, or is scolded. No word with two spellings, with a different spelling on the
other side of the ocean, or that turns rude with a letter changed or a stone missed out. No clock, no
visible timer, nothing that blinks, nobody told they are wrong.

## Constraints

Rules in `src/game` with tests first, drawing in `src/components`; about 150 draw calls and 400,000
triangles at most; every control works by key and by thumb at 1280×720, 844×390, 640×360 and 360×640.
