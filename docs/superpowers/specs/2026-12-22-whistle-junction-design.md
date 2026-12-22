# Whistle Junction (world 13, `railway`): design

Written by the world's builder on 2026-12-22, from `docs/builders/BRIEF.md` and
`docs/builders/worlds/railway.md`. The name is kept: it says what the place is and what it sounds like.

## Intent

A little country railway where Milo drives a steam engine. The canyon gave children a kart that goes
anywhere; here the pleasure is the opposite one: a heavy, friendly machine on rails, where what you decide
is when to go, when to brake, when to whistle and which way the points lie. The learning is numbers to a
hundred, the number line, pairs that make ten and twenty, the clock, and planning a row of steps before
setting off.

## What the child meets

- A green island among heather and hedgerows, in cream, bottle green and brass. Two tracks run right round
  it, over a viaduct above a stream and through a tunnel in a hill. Inside the loop lie the junction
  station, a level crossing, a clock tower, an engine shed with a turntable, a goods yard, a signal box and
  a branch line that forks, and forks again, to seven little halts.
- The mission: Daphne the deer's five fawns have wandered off along the line. Bring them home to their
  bed of ferns.
- **The engine**, a small apple-green tank engine. It waits at the station. Go opens the regulator: it
  takes a moment to get moving, and rolls on when the regulator is shut. Brake stops it, and backs it up
  once it is standing. Left and right move the lever for the next points, whose way is shown by an arrow on
  the track. The whistle toots. It cannot leave the rails; it slows by itself if it takes a bend too fast,
  with a wobble; it stops by itself at the end of a line; and on the turntable, Go turns it round.
  Milo can get out anywhere, at any time.
- Like every world: 20 stars, 8 gems, six helping jobs (dull brass bells along the line to polish), a music
  box with eight singing railway sleepers, and a heap of soft mailbags to bounce on.

## The six games (three rounds each, all of them out in the world)

| Game | Friend | What the child does | Learns | Rounds |
|---|---|---|---|---|
| Loop Line Race (`steaming`) | Freddie the ferret | Drives laps of the loop beside two friendly engines on the other track: brake for the bends, whistle at the boards for a clear line | control, looking ahead | 2, 2 and 3 laps, with quicker rivals |
| Tens and Ones Train (`coupling`) | Maggie the magpie | Couples coaches of ten seats and trucks of one until there is a seat for everyone waiting | tens and ones to 99 | teens and twenties; to 99; some seats taken already |
| Stop at the Number (`stopping`) | Clyde the horse | Drives along a track marked 0 to 100 and brakes to stop at the number asked | the number line to 100 | tens; fives between the tens; any number, few marks |
| Ten Truck Yard (`shunting`) | Pippa the porcupine | Picks the truck whose load makes ten with the one waiting, and couples them | pairs that make ten and twenty | to ten with crates to see; to ten with numbers only; to twenty |
| Station Clock (`chiming`) | Gilbert the rooster | Turns the hands of the tower clock to the time on the timetable, then rings the bell | telling the time | o'clock; half past; quarter past and quarter to |
| Plan the Route (`routing`) | Angus the moose | Lays a row of arrows for the points ahead, then watches the engine follow them to a halt | planning a route as steps | first arrow given; three arrows; one line closed, so go round |

Two are driven with the regulator and brake (the race and the number line). The other four are played at
big buttons, or keys. Every round can always be finished; a wrong try says what happened and what to try;
and after a few tries, or a quiet while, the next thing to do lights up.

## The friends

Daphne the deer (the family), Angus the moose (signalman), Maggie the magpie (ticket office), Clyde the
horse (stationmaster), Gilbert the rooster (the clock), Pippa the porcupine (goods yard) and Freddie the
ferret (engine driver). In the race Freddie's cousins Tansy and Teasel drive the engines Marigold and
Bluebell. The fawns are Dapple, Thistle, Heather, Conker and Bracken.

## Non-goals

No places for these friends in the Canyon Cup yet. No timetables to keep, passengers to lose or coal to
run out of. No free-roaming trains: while Milo is on foot, nothing on the rails moves.

## Anti-goals (from the original brief and every world since)

No crash, no derailing and nobody on the line; no countdown (the station clock tells a time and never runs
one down); nothing lost; never "wrong"; no shrill whistle; no ads, purchases, personal data or requests to
other sites.

## Constraints

Rules in `src/game`, drawing in `src/components`; about 150 draw calls and 400,000 triangles at most; every
game playable with keys and with thumbs, from 360x640 to 1280x720; the town's entries, the Canyon Cup and
the balloon's card are left alone.

## Approaches considered for the engine

1. A graph of tracks, the engine a place along one of them. Chosen: it cannot come off, points are choices
   at the graph's nodes, and planning a route walks the same graph.
2. The kart's rules, held to a line. Rejected: rails would feel like a narrow road.
3. An engine that drives itself, with the child calling "go" and "stop". Rejected: the last worlds were
   liked for full control.
