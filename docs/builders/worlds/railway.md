# World 13: Whistle Junction (`railway`)

Read `docs/builders/BRIEF.md` first; this file is only what is particular to your world.

- **id** `railway` · **name** "Whistle Junction" (a working name: keep the id, improve the name
  only if you find a clearly better one, and say so in your handover)
- **Opens at** 150 stars
- **Branch** `claude/world-13-railway`

## The place

A small country railway among rolling hills: a junction station with a clock, a signal box, an
engine shed with a turntable, a goods yard, a level crossing, a viaduct over a stream, a tunnel
through a hill, a water tower, and a loop of track that runs right round the map. Morning light,
heather and hedgerows, cream-and-green station paint, polished brass. Friendly, a little
old-fashioned, busy without hurry.

## How Milo moves here

He drives a little steam engine, as he drives the kart in the canyon and the digger in the town
(`src/game/logic/freeDrive.ts`, `vehicles.ts` and the canyon's and town's drive code are the
pattern), but on rails: a regulator to go, a brake, a whistle, and at each set of points a choice
of which way to go. The engine has weight: it takes a moment to get going and to stop, gently.
It cannot leave the rails, cannot bump anything hard, and stops by itself at the end of a line.
Milo can get out at any platform and walk.

## What the games teach (your lane)

Numbers to 100 and what the two digits mean (tens and ones), the number line and stopping at a
number on it, pairs of numbers that make ten and twenty, telling the time to the hour, half hour
and quarter hour, and planning a route as a row of steps before setting off (the beginning of
programming).

A starting list of six. Reshape them as your design needs, but stay inside the lane:

1. **A lap race on the loop line**, driven with the regulator and brake: laps round the map
   against two or three friendly engines, slowing for the bends and the crossing. The world's
   full-control game.
2. **Tens and ones**: couple coaches of ten and single trucks to carry exactly the number of
   passengers waiting, up to 99.
3. **Stop at the number**: the track is a number line; brake so the engine stops at the number
   asked, first by tens, then fives, then any number, with the marks growing fewer.
4. **Make ten**: shunt together two trucks whose loads make ten (later twenty).
5. **The station clock**: set the clock's hands to the time on the timetable; o'clock, then half
   past, then quarter past and quarter to. Never a clock that counts down.
6. **Plan the route**: lay down a row of arrows (left, straight, right) for the points ahead,
   then watch the engine follow them to the right station; if it ends up somewhere else, the
   plan is shown again to change, with nothing lost.

## Who lives here

| id | Animal | A part they might play |
|---|---|---|
| `daphne` | deer | the family: her five fawns have wandered off along the line |
| `angus` | moose | the signalman, big and slow and kind |
| `maggie` | magpie | the ticket office, fond of shiny things |
| `clyde` | horse | the stationmaster |
| `gilbert` | rooster | keeps the station clock |
| `pippa` | porcupine | the goods yard |
| `freddie` | ferret | the engine driver who lends Milo an engine |

Little ones: a new kind, `fawn`, called Dapple, Thistle, Heather, Conker and Bracken.

Mind what is already on the island: the mountain world has a cable car and the canyon has laps in
karts, so make the railway feel like rails (weight, points, signals, a whistle), not like a kart
on a track. Sounds are soft: a gentle chuff and a mellow whistle, nothing shrill. The audio code
already has sounds called `chuff`, `toot`, `clack` and `puff` for other things: give yours names
of their own.
