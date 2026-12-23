# Cogwheel City (world 16, `city`): design

Written by the builder of the branch `claude/world-16-city` from `docs/builders/worlds/city.md`.

## Intent

An inventors' city where everything is worked by something else, and where the new way of moving is a
hover racer: it floats a hand's breadth up, slides wide in its bends and glides on when the child
lets go, so the pleasure is in setting a bend up early. The learning is a maker's: giving orders one
after another, with a pattern that repeats and with "until"; gears; loops of wire and switches; light
and mirrors; sorting by two rules at once.

## What the child meets

- A round, flat city island, cream walls, copper roofs, teal glass and bright enamel under a clear
  morning sky. Milo lands in the south, by the **Copper Pot**, a gum tree in a giant flowerpot with a
  round door in it, where Kora the koala lives. In front of him the race road; beyond it the
  **avenue** with a moving pavement on each side, leading north to **Switch Square** and on to the
  **Tower of Mirrors**.
- One story can be followed with a finger, from end to end: the canal turns the water wheel at the
  **Gear Works**, the wheel turns a train of gears as tall as houses over the rooftops, and the last
  of them turns the moving pavement. Nothing in the city turns by itself.
- West the Gear Works, north-west the **Robot Yard**, east the **Sorting House**, north-east the
  music corner with its eight singing cogs, south-west the **Glass Garden**, a glass dome of plants
  and half-made inventions, south-east Jett's hangar. Little cream houses between, and two parks.
- The mission: Kora's five joeys (Widget, Gadget, Gizmo, Sprocket and Rivet) have wandered off among
  the inventions. Home is the Copper Pot.
- Twenty stars, three of them caught by hopping in the racer; eight gems; six clockwork robots who
  have run down and want winding up (the helping job, `wind`). Small round robots stroll the streets,
  sweeping, carrying and waving.

## The vehicle: Milo's hover racer

- The same wheel and pedals as the kart, on touch and keys, with one more button: **Hop**. No wheels
  to bite, so it glides: it leans, slides wide in a bend and carries its way on. Boost strips on the
  road push it along. A hop clears the canal, a low step or a kerb.
- It floats on water too, only slower: a missed hop is a splash and a slow climb up the far bank,
  never a trap. It goes down every street and through the parks. Every bump is soft, it can always
  turn on the spot and back away, and getting out works anywhere.
- The camera follows level and gently: the racer leans, the picture never does.

## The six games (three rounds each)

| Game (id) | Friend | What the child does | What it teaches | Rounds |
|---|---|---|---|---|
| The Hover Cup (`hovering`) | Jett the lynx | full-control laps of the city against all seven friends, the joeys riding with Kora | looking ahead and choosing a line: out wide, turn in early, hop in good time | 2 laps, easy pace; 2 laps, more boost strips in play; 3 laps |
| Robot Orders (`coding`) | Ada the crow | lays order cards in a row and sends Tock the robot, who does exactly what they say | sequence, repeat, until | a plain row; one short row done three times over (find the part that repeats); "until the wall", one row that must bring both Tock and Tick home from different places |
| Gear Train (`gearing`) | Gordon the gorilla | chooses gears for the empty pegs, then turns the handle | gears that reach, neighbours turn opposite ways, big and small turn slower and faster | gears that reach; say which way the last one will turn; make the bell ring twice, once or every other turn |
| Bright Sparks (`wiring`) | Greta the gecko | closes gates, tries things in a gap, sets switches, then throws the big switch | a spark needs a way there and back; what lets it through; what each switch is for | find the gaps in the loop; which thing from the box lights the lamp; two lamps and two switches, only the lamp that is wished for |
| Bounce the Beam (`beaming`) | Iris the lemur | turns mirrors with the light sweeping live, and wakes sleepy flowers | light goes straight and bounces as it came | one mirror; two and three mirrors, round corners; a splitting glass, one beam for two flowers |
| The Sorting Machine (`sifting`) | Pascal the platypus | works the gate for things that wait on the belt, then guesses the machine's own rule | one rule, two rules at once, finding a rule from what it does | one rule; "round *and* striped"; which of three rules is the machine using? |

Every race finishes for everybody, in any place, and everybody is cheered. A wrong try says what
happened and what to try. A row of cards or a train of gears that is not right yet is "a prototype",
the word real inventors are proudest of. Help shows itself after two tries or a quiet while.

## The rides

- **The letter tube:** Milo gets in at the Letter House, as the letters do, and is puffed through
  teal glass over the rooftops to the balcony of the Tower of Mirrors, and back when he likes.
- **The moving pavement**, one belt up the avenue and one down, and a big gear lying flat in the east
  park that turns slowly with whoever stands on it.

## How the lane keeps clear of what is taken

Plan the Route chooses a way step by step; Robot Orders repeats a pattern and stops at a wall
whatever the distance. Pipe Tunnels turns pieces until a path joins; Bright Sparks is about a loop
that must come back, what lets a spark through and what a switch is for. Which Way? names left and
right; Gear Train is about neighbours turning opposite ways. Matching Wings mirrors a picture; Bounce
the Beam turns a mirror. The mat games sort by one thing; the machine sorts by two, and hides a rule.
The kart grips and brakes for its bends; the racer slides, and is set up early.

## Non-goals

No Canyon Cup places for these friends yet, no new balloon card, no other world's games, no flying,
no inside of any house, no magnets game (one idea fewer, six done well).

## Anti-goals

Nothing plugged in and no sockets: the lamps run on a small toy battery, and Greta says so. No beam
called a laser, nobody looks into it. No paw near a turning gear: gears go in while all is still and
start when the child says so. No robot hurt, cross or called stupid. No smoke, no crash, no visible
clock, nothing that blinks, no camera that rolls, nobody trapped or told they are wrong.

## Constraints

Rules in `src/game` with tests first, drawing in `src/components`; about 150 draw calls and 400,000
triangles at most, far gears standing still on low graphics; every control works by key and by thumb
at 1280×720, 844×390, 640×360 and 360×640.
