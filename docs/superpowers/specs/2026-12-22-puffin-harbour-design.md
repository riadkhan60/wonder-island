# Puffin Harbour (world 14, `harbour`): design

Written by the builder of the branch `claude/world-14-harbour` from `docs/builders/worlds/harbour.md`.

## Intent

A working harbour round a sheltered bay, where the new way of moving is a little boat: it gathers way
slowly, slides a little sideways in its turns and glides on when the child lets go. The learning is a
sailor's and a shopkeeper's: finding a square on a chart, compass directions, coins and change,
measuring in units, sharing equally, and tallies and picture charts.

## What the child meets

- A ring of green land round a wide bay. In the south, where Milo starts, stone quays with a clock
  tower, the harbour shop with its striped awning, the fish market and the ferry; in the south-west
  a hill with a row of painted cottages; in the east the harbour office with its weather vane and a
  boatyard with a slipway; in the west the chart room; in the north two arms of land and a
  drawbridge across the harbour mouth. Puffin Rock, a small island, stands in the bay at the end of
  a footbridge. A lightship is moored outside the mouth.
- The mission: Marnie the puffin's five pufflings (Sprat, Minnow, Shrimp, Winkle and Cockle) have
  wandered off round the harbour. Home is her burrow on the west shore, by the bridge to the Rock.
- Twenty stars, three of them out on the water, to be caught from the boat; eight gems; six torn
  fishing nets to mend (the helping job); eight glass floats that sing (the music box).

## The vehicle: Milo's boat, the *Bobbin*

- Same pedals and wheel as the kart and the digger, on touch and keys. On the water: slow to gather
  way, a long glide, wide curves, and a sideways drift that dies away. Backing up is gentle.
- The bay is closed: shore, quays and the low drawbridge keep the boat in. Every bump is soft.
- There are five landings (jetties) round the bay. Getting out beside one, Milo steps onto it and the
  boat ties up there. Getting out anywhere else, the boat sails itself to the nearest landing and
  sets him down, so nobody is ever stuck on the water.

## The six games (three rounds each)

| Game (id) | Friend | What the child does | What it teaches | Rounds |
|---|---|---|---|---|
| Harbour Regatta (`sailing`) | Gulliver the albatross | full-control laps round the numbered buoys against friendly boats | numbers in order, compass words to the next buoy | 2 laps of 4 buoys, 2 boats; 2 laps of 6, 3 boats; 3 laps of 6, 3 boats |
| Captain's Compass (`charting`) | Sylvie the heron | sails to a square of the chart and stops there | grid squares, directions | "Sail to C2"; "2 squares north, then 1 east" from here; from a named square, in three legs |
| Harbour Shop (`paying`) | Lottie the lobster | puts play coins on the counter | coins of 1, 2, 5, 10, 20; fewest coins; change | pay up to 10; pay up to 30 with the fewest coins; give the change |
| Fair Shares (`sharing`) | Winnie the manatee | deals crates out to the waiting boats, then says how many each has | equal sharing, what is left over | 2 boats; 3 boats; 3 or 4 boats with some left over |
| Measure the Berth (`mooring`) | Hector the seal | lays crates end to end along a boat, then picks the berth that fits | length in units | one boat; two boats, how much longer; again with half-size boxes, and the number doubles |
| Tally the Catch (`tallying`) | Flora the flamingo | makes a mark for each thing that comes ashore, then reads the picture chart | tallies in fives, picture charts | which is most; which is fewest; how many more |

Every game always finishes: whoever comes last in the regatta is cheered, and a wrong answer says what
happened and what to try. Help shows itself after two or three tries or a quiet while.

## How the lane keeps clear of what is taken

Parcel Post (canyon) uses the compass to name houses; Captain's Compass counts squares on a grid.
Bridge Builder measures a gap with planks; Measure the Berth lays units and counts them. Sums
through gates adds; the shop makes amounts from coins.

## Non-goals

No Canyon Cup places for these friends yet, no new balloon card, no other world's games, no swimming,
nothing beyond the bay.

## Anti-goals

No real money, nothing "too dear", nobody short of coins; no sea creature is caught (what comes
ashore is fish-shaped biscuits, shells and seaweed, said and drawn as such); nobody falls in; no
storm; no clock, no visible timer; no loud horn; nobody is shoved, stranded, or told they are wrong.

## Constraints

Rules in `src/game` with tests first, drawing in `src/components`; about 150 draw calls and 400,000
triangles at most; every control works by key and by thumb at 1280×720, 844×390, 640×360 and 360×640.
