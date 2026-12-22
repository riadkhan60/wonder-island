# World 14: Puffin Harbour (`harbour`)

Read `docs/builders/BRIEF.md` first; this file is only what is particular to your world.

- **id** `harbour` · **name** "Puffin Harbour" (a working name: keep the id, improve the name
  only if you find a clearly better one, and say so in your handover)
- **Opens at** 165 stars
- **Branch** `claude/world-14-harbour`

## The place

A busy little working harbour in a sheltered bay: stone quays and a harbour wall, fishing boats
and a ferry, a fish market with striped awnings, a boatyard with a slipway, a harbour office with
a weather vane, cranes for crates, a row of painted cottages up the hill, buoys in a ring out on
the water, and a small island across the bay. Sea light, whitewash and weathered blues, bright
boats. Milo walks the quays and sails the water between them.

Seashell Bay (`beach`) already has a lighthouse, gulls and sandcastles, and Sparkle Reef is under
the sea: give the harbour landmarks of its own (a clock tower, a drawbridge, the ferry, a
lightship), and stay on the surface.

## How Milo moves here

He sails a little boat, as he drives the kart in the canyon and the digger in the town
(`src/game/logic/freeDrive.ts`, `vehicles.ts` and the canyon's and town's drive code are the
pattern), but on water: it gathers way slowly, drifts on a little after he lets go, and turns
in a curve. Bumps against a quay or a buoy are soft and never tip anything. The boat cannot
leave the harbour's water and always has an easy way back to a jetty, where Milo can step out.
The water needs to read as water cheaply: a moving surface and a wake, not a costly effect.

## What the games teach (your lane)

Compass directions and finding a place on a grid map, coins and giving change, measuring length
in units, gathering data as tallies and reading a picture chart, and sharing equally.

A starting list of six. Reshape them as your design needs, but stay inside the lane:

1. **The regatta**: laps round the numbered buoys in order, sailed with full control against two
   or three friendly boats. The world's full-control game.
2. **Captain's compass**: the harbour is a grid on a chart; sail to the square the friend names
   ("two squares north, then one east"), first with north always ahead, later with the boat
   turned round.
3. **The harbour shop**: pay for what the friend asks for with coins of 1, 2, 5, 10 and 20;
   later with the fewest coins; later take the right change.
4. **Fair shares**: share the catch equally between the boats waiting, and say how many each
   gets.
5. **Measure the berth**: measure a boat in crate-lengths and moor it at the berth that fits;
   later compare two boats, then measure with a shorter unit and see the number grow.
6. **Tally the catch**: count what comes ashore as tally marks, build a picture chart from it,
   then answer which is most, which is fewest and how many more.

## Who lives here

| id | Animal | A part they might play |
|---|---|---|
| `marnie` | puffin | the family: her five pufflings have wandered off round the harbour |
| `hector` | seal | the harbour master |
| `sylvie` | heron | the chart room, tall and careful |
| `gulliver` | albatross | the old sailor who has been everywhere, and starts the regatta |
| `lottie` | lobster | the harbour shop |
| `flora` | flamingo | the fish market's scales and tallies |
| `winnie` | manatee | the ferry, and the boat Milo borrows |

Little ones: a new kind, `puffling`, called Sprat, Minnow, Shrimp, Winkle and Cockle.

Coins are play coins of the island (plain numbers on them), not any real money. Nothing is ever
"too dear" and nobody runs out: a wrong amount is answered with what was given and what to try.
Fish and shellfish are shown as a happy catch in crates, never hurt. The audio code already has a
sound called `pearl`: give yours names of their own.
