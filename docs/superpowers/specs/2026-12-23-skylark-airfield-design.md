# Skylark Airfield (world 19, `airfield`): design

The person the game is for asked for "a plane world", having asked before for "more fun games",
"full controll racing" and "every single animal ... race with him". So this island is about flying a
plane oneself: Milo gets one of his own, four of the six games are flown in it, and the whole cast
races him in the air.

## Intent

A sunny airfield by the sea, where Milo has a little yellow plane. She gathers speed, lifts off, leans
into her turns, goes faster down than up, loops the loop, and comes down on the runway, on a meadow or
on the water. Milo may jump out with a parachute whenever he likes. The learning is a pilot's: the
world seen from above, the continents, numbers in hundreds, counting on in threes and fours, and a load
that balances.

## What the child meets

- A long green island with a runway down its middle, a striped windsock, a control tower, two round
  hangars whose doors stand open at both ends so that a plane can fly through, a terminal with a cafe
  terrace, a hill with an old windmill, a pine wood, a beach with a pier, and a lighthouse on its rock.
- **The World Garden** in the north: the seven continents as lawns in a shallow lagoon, north at the
  top, big enough to read from the air and to walk on, each with an animal clipped out of a hedge.
- **The Big Fan** on the green: it blows Milo gently up into the sky, to three white clouds that hold.
  From up there he steps off and floats down under a parachute he steers.
- The mission: Suki the sugar glider's five little gliders (Puff, Gust, Breeze, Flit and Drift) spread
  their arms and sailed off on the wind. Home is the round nest-house in the tallest pine.
- Twenty stars, some of them in the air and some on a cloud; eight gems; six big pinwheels that are
  stuck and want a spin (the helping job, `spin`); eight propellers in the grass that whirr on a note
  when he steps on them (the music box).

## The vehicle: the plane *Buttercup*

- **One idea on every device.** On the ground the pedals are Go and Slow, as in every vehicle on the
  islands. In the air the same two are Up and Down. Left and right turn her, and one more button loops.
- With Go held she gathers speed on anything flat, grass, tarmac or water, and lifts off by herself
  once she is fast enough. With nothing pressed she flies on, level and straight, at an easy pace.
- Down makes her quicker and up slower, so a dive is worth something in a race. She never stalls, never
  falls and never runs out of anything.
- Over anything flat, Down brings her to a soft landing by itself, whatever her speed, and she rolls out.
  Over trees, roofs and slopes the air holds her up; what is tall she slides round; the sky has a soft
  top and a soft edge where the wind turns her for home.
- A loop always comes out right: it goes up and over from where she is, with a ribbon of colored smoke.
- Out at any moment: on the ground Milo steps out, on water he paddles ashore or is set down on it; in
  the air he jumps, his parachute opens at once, and the plane flies herself to the nearest of her four
  bays.
- The plane leans, climbs and loops. The picture stays level.

## The six games (three rounds each)

| Game (id) | Friend | What the child does | What it teaches | Rounds |
|---|---|---|---|---|
| Ring Race (`zooming`) | Amelia the goose | full-control laps round the island in the air, against all seven friends in planes of their own, the little gliders aboard with Suki; a ring flown through gives a push | steering in three directions, looking ahead, laps and places | 2 low laps; 2 laps with climbs and dives; 3 laps, through the hangar and round the lighthouse, everybody quicker |
| Sky Drawing (`drawing`) | Marco the macaw | flies through numbered puffs in order, trailing smoke, and sees from above what he has drawn | counting on in twos from an odd number, in threes and in fours | a kite in twos; a fish in threes; a rocket in fours |
| World Post (`posting`) | Stefan the stork | flies over the World Garden and lets parcels down by parachute on the right continent | the seven continents by name, shape and place, and an animal that lives on each | the name, with its shape on the card; the animal is the clue; two parcels in one flight, by name alone |
| Photo Flight (`spotting`) | Quinn the quokka | looks at a photo taken from straight above, finds the thing on the island, flies over it and takes the picture | what things look like from above: a plan, not a side | things with an easy outline; things alike from the side but not from above; a photo that is turned |
| High and Low (`landing`) | Yasmin the yak, in the tower | calls planes down in the right order, each flying as high as its number says | numbers in hundreds up to 1,000: lowest, highest, between | whole hundreds, the lowest first; hundreds and tens; the same digits in other places, and one that is between two others |
| Level Load (`balancing`) | Rufus the rhino | puts crates into the holds of a big cargo plane on a trestle until she is level | balance: what is further out counts for more | one crate against one; two against one; near and far (two crates at one step are as good as one at two) |

Every game always finishes, in whatever place and after however many tries. What was tried is answered
with what happened and what to try next; help shows itself after two tries or a quiet while.

## How the lane keeps clear of what is taken

Skye (peaks) is steered between two ways and Shimmer (garden) hovers; Buttercup must keep moving, wants
a run-up, trades height for speed and can loop. Weighbridge (town) makes two weights equal; Level Load
asks where a weight is put. Tens and Ones Train (railway) stops at 99; High and Low goes on to 1,000.
Sparkle Reef counts in twos to ten and the canyon in twos, fives and tens; the puffs go in threes and
fours, and in twos from an odd number. Captain's Compass (harbour) finds a square on a chart; World Post
is about the world itself. Dino Shadows (valley) are outlines from the side; the photos are from above.

## Ways of building it that were weighed

- **How she is flown.** A stick that pitches and rolls is how real planes fly, and how a small child ends
  up upside down in the sea. Turning, climbing and sinking by themselves, each with one button, can be
  learnt in a minute and still leave everything to the child.
- **Whether up is up.** Pilots pull to climb. A child presses the arrow that points up. So up is up.
- **What happens to a missed ring.** Going back for it is slow and dull, so a missed ring only gives no
  push. How far round somebody is, is measured along the course, and only ever forwards.
- **Where the photos come from.** Drawn pictures of things from above could differ from the island. The
  game takes its photos of the island itself, from straight above, with its own camera.
- **How many planes fly by themselves.** Free rivals would need rules for the air. They follow the course
  line, each a little to its own side, as the rivals do on every other island.

## Non-goals

No other world's games, no tickets or money, no real airlines, flags, countries or borders; no weather
that has to be fought.

## Anti-goals

Nobody crashes, falls, runs out of fuel, is lost or is shot at. Nothing is dropped on anyone: parcels
come down slowly under parachutes, on lawns. No sirens, alarms or shaking cabins. No clock and no
visible timer. The camera never rolls or whips round, not in a loop either. Nobody is told they are
wrong, and nobody has to fly to see the rest of the island: all but the stars in the air can be reached
on foot.

## Constraints

Rules in `src/game` with tests first, drawing in `src/components`; about 150 draw calls and 400,000
triangles at most, from the air as well, where the whole island is in the picture; every control works
by key and by thumb at 1280×720, 844×390, 640×360 and 360×640.

## Numbers

Opens at 240 stars. 625 XP, levels 99 to 104 at 9235, 9335, 9440, 9540, 9645 and 9750. The island then
has 19 worlds, 9,755 XP, 104 levels, 202 stickers, 105 friends, 87 little ones, 86 games and 19 kinds of
helping job, and the Canyon Cup 112 karts.
