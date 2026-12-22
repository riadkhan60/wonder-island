# World 15: Dewdrop Garden (`garden`)

Read `docs/builders/BRIEF.md` first; this file is only what is particular to your world.

- **id** `garden` · **name** "Dewdrop Garden" (a working name: keep the id, improve the name
  only if you find a clearly better one, and say so in your handover)
- **Opens at** 180 stars
- **Branch** `claude/world-15-garden`

## The place

A garden seen from a bug's height. Milo is the size he always is; everything else is huge: grass
blades tall as trees, flower stems like towers with petals for roofs, a flowerpot village, a
watering can as big as a house, a garden path of giant paving stones, a vegetable patch laid out
in rows, a toadstool ring, a spider-silk bridge hung with dew, a fallen apple, and a pond that is
a lake, with lily pads to hop across and reeds standing out of it. Early morning, everything
beaded with dew and catching the light; towards the pond it is shadier and greener.

The word "garden" appears in other worlds' comments, and butterflies, caterpillars and snails
appear as pieces of older games: search before you name things, and give yours names of their
own.

## How Milo moves here

He rides a dragonfly, flown freely: up and down as well as round, with a gentle pull back to
level, a hover when he lets go, and a soft ceiling and edges that turn him back without a bump.
Breezy Peaks already has a flight on an eagle round a fixed loop
(`src/game/logic/eagleFlight.ts` and `src/components/canvas/worlds/peaks/`): read it, then make
this flight a different thing, with the child truly steering in three dimensions, low over the
pond and between the stems. He can set
down on any lily pad or leaf marked for landing and walk on. On a touch screen the flight must
work with two thumbs.

## What the games teach (your lane)

Rows and columns of equal groups and counting in twos, fives and tens (the beginning of
multiplying), doubles and halves, symmetry, halves and quarters of a whole, how living things
grow and what they need, and rhythm.

A starting list of six. Reshape them as your design needs, but stay inside the lane:

1. **Pond laps**: laps round the pond on the dragonfly, through rings of reed, flown with full
   control against two or three friendly flyers. The world's full-control game.
2. **Seed rows**: plant the patch in rows and columns ("three rows of four") and count them in
   steps; later find how many rows a number of seeds makes.
3. **Double dew**: a leaf's dewdrops are mirrored on the leaf beside it: make the double, later
   find the half.
4. **Matching wings**: one wing of a butterfly is painted; paint the other to match across the
   middle, on a grid that grows each round.
5. **Petal shares**: cut a petal cake or a leaf into halves and quarters that are truly equal,
   and give each friend a fair part.
6. **How it grows**: put the stages of a life in order (seed, shoot, bud, flower; egg,
   caterpillar, chrysalis, butterfly; spawn, tadpole, froglet, frog) and give a growing thing
   what it needs. Or a rhythm game with the grasshopper, if it serves the world better: copy and
   then make up a pattern of long and short beats (every world already has a copy-the-tune music
   box, so a rhythm game must be about beat and rests, not about pitch).

## Who lives here

| id | Animal | A part they might play |
|---|---|---|
| `lacey` | ladybird | the family: her five buglets have wandered off among the stems |
| `darcy` | dragonfly | the flyer who carries Milo, and starts the pond laps |
| `anton` | ant | the vegetable patch, all rows and order |
| `barnaby` | bee | the flower tops |
| `griff` | grasshopper | the musician |
| `bert` | beetle | the flowerpot village |
| `ember` | firefly | the shady side by the pond, with a soft glow |

Little ones: a new kind, `buglet`, called Fleck, Freckle, Smudge, Pippin and Polka.

The insects are friends with big eyes and round shapes, drawn in the island's own soft style:
nothing creepy, no stings, no webs that catch anyone, nobody eaten. The spider-silk bridge is
only a bridge. Keep the many stems and blades cheap to draw: instance them, and give far ones
simpler shapes.
