# World 16: Cogwheel City (`city`)

Read `docs/builders/BRIEF.md` first; this file is only what is particular to your world.

- **id** `city` · **name** "Cogwheel City" (a working name: keep the id, improve the name only if you
  find a clearly better one, and say so in your handover)
- **Opens at** 195 stars
- **Branch** `claude/world-16-city`

## The place

An inventors' city, where everything is worked by something else: gears as tall as houses that turn
one another over the rooftops, a street with a moving pavement, glass-domed workshops full of plants
and half-made inventions, a tower of mirrors, a square where the city's big switch stands, coloured
tubes that puff letters from house to house, and small, round, friendly helper robots who sweep,
carry and wave. Warm copper, cream walls, teal glass and bright enamel under a clear morning sky: a
city of toys, not of smoke. Everything a child can see turning is turning something.

Builder's Town (`town`) already has cranes, diggers, scaffolding and pipes, and Whistle Junction
(`railway`) a clock tower, an engine shed and rails. Give the city landmarks of its own, and keep
its robots plainly machines and plainly kind: round, slow, soft-spoken, never bigger than a bear.

## How Milo moves here

He drives a **hover racer**: a little open craft that floats a hand's breadth off the ground. It is
not another kart. It has no wheels to bite, so it glides: it leans on its turns, slides wide in a
bend and carries its way on after the child lets go, and the pleasure is in setting it up early.
Boost strips on the road give it a push, and it can hop a gap or a low step. The kart
(`src/game/logic/kart.ts`), the digger and the boat are the pattern for driving; the boat's drift is
the nearest thing to it. Free to drive all over the city, down every street and through the parks.

## What the games teach (your lane)

Making and coding: giving orders one after another, with repeats and "until"; gears; circuits and
switches; light and mirrors; sorting by two rules at once; magnets.

A starting list of six. Reshape them as your design needs, but stay inside the lane:

1. **The Hover Cup**: laps round the city with full control against the whole cast: wide sliding
   bends, boost strips worth lining up for, a hop over a gap. The world's race. It teaches looking
   ahead and choosing a line through a bend.
2. **Robot orders**: lay a row of order cards and press Go; the robot does exactly what they say, and
   the card it is on lights up. First a plain row, then with a "3 times" card, then with "until the
   wall". It ends somewhere unexpected? It scratches its head, and the child changes a card and
   tries again. (Whistle Junction's `routing` plans a route step by step: go beyond it.)
3. **Gear train**: fill the gap between the handle and the bell with gears that reach; then say which
   way the last one will turn before trying it; then choose a big or a small one so that the bell
   turns twice as fast, or half as fast.
4. **Bright sparks**: make a loop from a battery to a lamp and back; then try what is in the box (a
   spoon, a cork, a key, a ribbon) to see what lets the light on; then two lamps and two switches.
   (Builder's Town's `piping` turns pieces to join a path: this must be about the loop, not that.)
5. **Bounce the beam**: turn mirrors to bring a lantern's beam round corners to a sleepy flower; first
   one mirror, then two or three, then one beam that must light two flowers.
6. **The sorting machine**: things come along the belt to be sorted by one rule, then by two at once
   (round *and* striped), and last the machine is sorting already and the child says what its rule is.

## Who lives here

| id | Animal | A part they might play |
|---|---|---|
| `kora` | koala | the family: her five joeys have wandered off among the inventions |
| `jett` | lynx | the hover racers, and the start of the Cup |
| `ada` | crow | the robots and their order cards; she makes tools of everything |
| `gordon` | gorilla | the gears, strong and very gentle with small ones |
| `greta` | gecko | the lamps and the city's big switch |
| `iris` | lemur | the tower of mirrors |
| `pascal` | platypus | the sorting machine; he has never been easy to sort himself |

Little ones: a new kind, `joey`, called Widget, Gadget, Gizmo, Sprocket and Rivet.

The world's helping job might be winding up six clockwork robots who have run down (`wind`), and its
ride the moving pavement and the letter tubes; choose what suits your design.

## Particular cautions

- **Electricity.** The lamps run on a small toy battery, and the friend says so. Nothing in the game
  is plugged into a wall, and no friend ever suggests trying anything with a socket.
- **Light.** The beam is a warm lantern's. It is never called a laser, and nobody looks into it.
- **Gears.** Nobody puts a hand, a paw or a tail near a turning gear: gears are lifted in while
  everything stands still, and start when the child says so. Nothing is ever caught or trapped.
- A robot that goes wrong is never hurt, broken or cross, and is never "stupid": it does what the
  cards say. The word for a row of cards that needs changing is one a child can be proud of.
- The city has a lot that turns. Merge and instance it, turn it slowly, and let far gears stand still
  on low graphics.
