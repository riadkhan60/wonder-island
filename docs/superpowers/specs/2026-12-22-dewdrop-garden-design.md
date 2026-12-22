# Dewdrop Garden (world 15): design

Built from the coordinator's brief (`docs/builders/BRIEF.md`) and the world's own file
(`docs/builders/worlds/garden.md`). The name stays "Dewdrop Garden".

## Intent

A garden seen from a bug's height, for the older end of four to eight. The last two worlds put the
child at a wheel; this one gives them the third dimension: a dragonfly flown freely, up and down as
well as round, low over a pond as big as a lake and between flower stems as tall as towers. Its
games open the door to multiplying: equal rows, doubles and halves, mirror pictures, quarters of a
whole, and the beat under a tune.

## What the child meets

- Early morning, everything hung with dew. Giant paving stones lead north from Milo's teapot house
  to the pond. West of them is the vegetable patch, east the flowerpot village and a watering can as
  big as a house; beside the pond lie a fallen apple and a ring of toadstools; over the stream that
  runs from the pond hangs a spider-silk bridge strung with dew. The far, north side is shadier and
  greener.
- The mission: Lacey the ladybird's five buglets (Fleck, Freckle, Smudge, Pippin and Polka) have
  wandered off among the stems. Home is a nest of dandelion fluff by her leaf house.
- The way to move: **Shimmer**, a big gentle dragonfly, Darcy's sister. Forward, turn, up, down. Let
  go and she levels and hovers. Edges and ceiling turn her back softly, and stems and pots are
  brushed, never crashed into. "Hop off" always sets Milo down somewhere he can stand: straight below
  if that is ground, a leaf or a pot, and otherwise on the nearest landing leaf. Left behind, she
  flies to the landing leaf nearest him, so she is never out of reach.
- Lily pads to hop across, upturned flowerpots to land on, a giant dewdrop to bounce on.
- Twenty stars (some on top of pots and out on the pond, for flying to), eight gems, a helping job
  (six drooping seedlings to prop up with a twig), a music box in a ring of eight toadstools, a
  signpost and the balloon.

## The six games

Each has three rounds that step up, and help after a few tries. A try that is not it is answered
with what happened and what to try.

1. **Pond Laps** (Darcy the dragonfly, `skimming`; flying with full control). Laps of the pond
   through rings of bent reed, against two or three friendly damselflies (Glint, Twizzle and
   Sunbeam). A ring gives a little puff of speed; one that is missed costs nothing. Round 1: two
   laps, rings at one height; round 2: rings high and low; round 3: three laps and three flyers. A
   finished race is a passed one, whatever the place. After missed rings the next one glows and
   draws her gently in.
2. **Seed Rows** (Anton the ant, `planting`; rows and columns, counting in steps). Arrows make more
   or fewer rows, and more or fewer seeds in each; then Plant. Every row is then counted in steps:
   "5, 10, 15!" Round 1: "3 rows of 5"; round 2: a planted patch, how many seeds?; round 3: "12
   seeds, 4 in each row: how many rows?"
3. **Double Dew** (Ember the firefly, `doubling`; doubles and halves). Two leaves side by side by
   the shady pond. Round 1: make the second leaf the same, and hear the double; round 2: one leaf is
   shown, how many on both?; round 3: every drop is on one leaf; roll drops across until each has
   half.
4. **Matching Wings** (Bert the beetle, `mirroring`; symmetry). One wing of a big paper butterfly is
   painted; paint the other to match across the middle, square by square, with the arrows and the
   brush or by touching the squares. Two by three squares and one colour, then three by three and
   two colours, then three by four and three colours. Matched, it flaps away.
5. **Petal Cake** (Barnaby the bee, `slicing`; halves and quarters). Slide the cutter and cut.
   Round 1: a round, a square and a leaf-shaped cake into two halves; round 2: two cuts for four
   quarters; round 3: serve what is asked for: one quarter, two quarters (the same as a half), three
   quarters. Parts that are not equal are laid side by side to see, and the cake is whole again.
6. **Beat and Rest** (Griff the grasshopper, `drumming`; rhythm, never pitch). Griff taps a row of
   beats and rests on his leaf drum; the child taps it back as a light runs along the row. Round 1:
   four beats with a rest; round 2: eight, with quick pairs; round 3: make up a row of your own and
   hear the whole band play it. After a couple of tries the light goes slower, and then it waits at
   each beat for as long as the child likes.

"How things grow" from the starting list is left out: Jungle Falls already has a game of just those
life stories (Fern's "How Things Grow"), so the rhythm game takes its place. The butterfly, the
seeds and the seedlings carry the theme of growing instead.

## Non-goals

No change to another world or its games; none of the garden's friends join the Canyon Cup yet; no
new layout for the balloon's card; no wind or weather to fight in the air.

## Anti-goals

As in every world: nothing that hurts or frightens, no visible clock, nothing lost, nobody told they
are wrong, no child trapped anywhere. For this world besides: nothing creepy. The insects are round
friends with big eyes; no stings, no webs that catch anyone (the silk bridge is only a bridge),
nobody eaten. No fall from the air: there is no way to fall off Shimmer.

## Constraints

- Rules in `src/game`, plain and tested; drawing in `src/components`.
- At most about 150 draw calls and 400,000 triangles on high graphics: blades, stems and drops are
  instanced, landmarks merged into one mesh.
- Keyboard: arrows and Space alone fly her (up: forward; left, right: turn; Space: rise; down:
  sink). Touch: the stick under the left thumb, two big buttons, up and down, under the right.

## Decided here

- The mount is Shimmer rather than Darcy herself, so Darcy is always at her place to be talked to.
- Pond Laps is always passed once flown, unlike the Canyon Cup: the lesson is steering in the air.
- Friends' places: Lacey by the path; Darcy on the pond's south shore; Anton at the patch; Bert in
  the village; Barnaby among the tallest flowers; Ember on the shady north-west shore; Griff over
  the silk bridge.
