# Lantern Fair (world 18, `funfair`): design

Written by the builder of the branch `claude/world-18-funfair` from `docs/builders/worlds/funfair.md`.

## Intent

A fair in a summer meadow at dusk, where the new way of moving is a big clear ball: it gathers speed
downhill, slows going up, rides up the side of a banked bend and rolls on when Milo stops running.
The learning is about shape and space, for slightly older children: turns, area, totals made of
several numbers, the angle a ball leaves a wall at, and what a slope gives and takes back.

## What the child meets

- A round green island with a lake in the middle, lanterns floating on it, and the fair all round the
  lake: the big wheel on the north shore, turning slowly against a peach and violet sky; the stage
  and the carousel in the west; the hoop tent and the lantern golf in the east; the helter-skelter
  on the hill in the north-west; a wooden coaster over a little valley in the south-east.
- The **marble run** goes round all of it: a painted channel as wide as three balls, about 430 m to a
  lap, that climbs slowly round the west and north and then forks. The long way is smooth, swings out
  and drops early; the short way goes over the grassy hilltop and drops only at its end. Both meet in
  the valley under the coaster, and the run swings round a big bowl and comes home past the gate. Any
  ball can roll into it anywhere, and anybody can walk across it.
- The mission: Vera the bat's five batlings (Dusky, Velvet, Echo, Inky and Tinsel) have fluttered off
  about the fair. Home is the Hanging House, where they hang up to sleep.
- Twenty stars, three of them best caught from the ball; eight gems; six big soft animals to pump up
  and then bounce on (the helping job); eight lanterns that sing (the music box).
- For fun, with nothing to win: a slide down the helter-skelter, and a turn on the carousel.

## The vehicle: Milo's ball

- The kart's pedals and wheel, on touch and keys. Milo runs inside, the right way up. The slope does
  half the work: down is fast, up is slow, and the side of a bend carries the ball round.
- With nothing pressed it rolls on, and settles in the next dip. Pressing back stops it on any slope,
  and then backs it up. A ball that stands still stays where it is until Milo runs, wherever that is.
- Everything it meets turns it aside softly; the water's edge does too. Getting out stops it, and it
  waits there. It never rolls off with Milo or without him, and it can always turn on the spot.
- The camera keeps level and swings gently round behind the way Milo runs.

## The six games (three rounds each)

| Game (id) | Friend | What the child does | What it teaches | Rounds |
|---|---|---|---|---|
| Marble Run Laps (`marbling`) | Paco the pangolin | full-control laps of the run against all seven friends in balls of their own, the bat family in one | using a slope: what goes down gets quick and stays quick on smooth ground, so the long way is the fast way | 2 laps, the short way shut; 3 laps, both ways open to compare; 3 laps, everybody quicker |
| Build the Coaster (`coasting`) | Posy the possum | puts hills in order, sends the car, then rides it | the car loses a little on the way, so the tallest hill comes first; nothing rolls higher than it started | 3 hills; 5 hills; the hills stand, choose the lowest start that will do |
| Lantern Golf (`putting`) | Kiri the kiwi | turns the arrow, picks the strength, rolls a glowing ball home | aim and strength; a ball leaves a wall as it came; a quarter turn on | straight; off one wall; through the windmill, which makes a quarter turn as the ball comes |
| Hoop Toss (`tossing`) | Tulip the tapir | throws hoops over pegs of 2, 3, 5 and 10 to make a total exactly | adding several numbers, and more than one way to a total | any number of hoops; exactly three hoops; the same total another way |
| The Big Wheel (`wheeling`) | Wallace the wombat | turns the wheel a quarter, a half, three quarters or a whole turn, this way or that | parts of a turn, both ways round | one way round; either way, with one size of turn given; say who will be at the platform or the top before it turns |
| Tile the Stage (`tiling`) | Nina the nightingale | turns tiles and lays them on the stage, no gaps and nothing over the edge, and counts the squares | area; shapes that fit; two shapes of floor can take just as many | straight tiles; corner pieces, and triangles that make squares; two floors of different shapes |

Every game always finishes. Whatever place Milo rolls home in is cheered, and a try that does not come
out says what happened and what to try. Help shows itself after two tries or a quiet while.

## How the lane keeps clear of what is taken

Ramp Roll (town) asks how far; the coaster asks how high, and in what order. Parcel Post (canyon) turns
a compass; the big wheel turns by parts of a turn and asks who comes where. Petal Cake (garden) cuts
halves and quarters of a thing; here they are turns. Harbour Shop makes amounts from coins with as few
as can be; the hoops ask for an exact number of throws, and a second way. Sum Gates and Kart Skittles
add two numbers; the hoops add three or more. Shape Puzzle names shapes; the stage fits them together.

## Ways of building it that were weighed

- **How the ball is steered.** Pushing the stick the way to go is quick to learn, but turns round with
  the camera and needs a second set of controls. The kart's go, back, left and right are known from
  five worlds, so the ball has those, and may turn on the spot.
- **How the marble run is made.** Pieces standing on the ground would cross paths and block walking.
  A channel in the ground itself, with a painted lining laid on it, can be rolled into and walked over
  everywhere, and costs one drawing.
- **How the coaster decides.** A free simulation can end in ways nobody can explain to a child. One
  rule does: each hill takes a little of the height the car started with.

## Non-goals

No Canyon Cup places for these friends (the coordinator does that), no change to the balloon's card or
to another world, no rolling on the water, no shops, no ride on the big wheel.

## Anti-goals

Nothing that looks like gambling: no stakes, tickets, prizes or luck, and nobody calls a child to one
more go. Nothing flashes; lights change slowly, and not at all with reduced motion. No clowns, ghosts,
sirens or sudden drops. No clock and no visible timer. Nobody is shoved, stranded or told they are
wrong. The camera never rolls or whips round.

## Constraints

Rules in `src/game` with tests first, drawing in `src/components`; about 150 draw calls and 400,000
triangles at most; as easy to see as by day, on low graphics too; every control works by key and by
thumb at 1280×720, 844×390, 640×360 and 360×640.
