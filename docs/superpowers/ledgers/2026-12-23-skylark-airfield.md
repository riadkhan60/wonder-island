# Ledger: Skylark Airfield (world 19, `airfield`)

Plan: `docs/superpowers/plans/2026-12-23-skylark-airfield.md`. Design: `docs/superpowers/specs/2026-12-23-skylark-airfield-design.md`.

- Before the plan: something springy now catches whoever hops at it. From right beside it with the stick held on, Milo used to sail just over it (0 of 8 sides at the forest's mushrooms and the snow tubes, at a run). `landOnSpringy` (`logic/springyLanding.ts`) eases his pace while his way leads over something springy, just enough for him to come down on it; a flight that began on something springy is left alone. In the running game, 640x360: forest 7 to 8 of 8, fair and town 8 of 8, from every side, with a run-up and from standing. Ten deliberate breaks, all caught (three only after the tests were sharpened).
  Ruling: a hop whose way leads over the middle of something springy always comes down on it, on every island but the reef, where he swims. Nobody can jump clean over a mushroom any more — a child who hops at a mushroom wants the bounce — if wrong, `KEEPS` in that file up to 0.75 and only the last bit of the way is taken off.
- Task 1 (the ground, the continents, the courses): done. 62 tests with the track's; 24 deliberate breaks, one of them caught only after a test was added (the gentle beginning and end of a climb in `roundedSkyLoop`); types and lint clean.
  Ruling: the airfield is level in two pieces (one along the runway, one round the apron and the hangars) instead of one big field — one field cut the windmill's hill off as a wall — if wrong, `LAWNS` in `sites.ts`.
  Ruling: Antarctica is cut to 168° west to 174° east with its corners off, and drawn a little higher up than in an atlas laid out flat — it reached out of the lagoon — nobody walks round the back of it, and it still lies along the whole foot of the map.
  Ruling: the continents are slabs laid into the lagoon by `layout.ts`, not a part of the terrain; under them the ground is the lagoon's bed with a line of surf round it — the ground's grid of 1.25 m would round every coast off to a blob — if wrong, nothing but `propHeight` knows them.
  Ruling: the courses are straights and round bends (`roundedSkyLoop` in `track.ts`), not a curve through points — the curve had bends of 12 m, and she turns in about 12 — if wrong, the corners are in `courses.ts`. The third begins between the hangars and not over the runway, so its line is a ring in the air, as the others' are.
  Ruling: seven things on the island are there to be looked at from above, for Photo Flight: a heart and a star of flowers, a hedge in a spiral, three tents that look alike from the ground, and three patchworks that differ in what lies across from the lavender — the design asked for shapes seen from above — if wrong, each is one entry in `sites.ts`.
- Task 2 (what stands where, what grows, the entry in the world list): done. 59 tests of the island's own, and the shared tests of worlds, jobs, music and games reach it too; 35 deliberate breaks, two of them caught only after a test was sharpened (how high the flown stars hang, crowns near stars from twelve seeds). `tsc` names 35 lists the world is still missing from; they belong to phases A to D and are filled in as those come.
  Ruling: `WorldDef` has three new optional parts: `laidGround` (hard ground laid on the terrain, here the continents), `clouds` and `fans` — nothing else in the game has a floor that is no step and no bridge, or lifts Milo — other worlds have none of them and work as before — if wrong, they are read in one place each.
  Ruling: home, balloon and signpost stand a little aside from where the design put them, for the shared rules about paths and room — if wrong, `sites.ts`.
  Ruling: the lighthouse's rock is a little wider and the windmill's hill a little lower than designed (5 m), so that nothing on the island is steeper than 39 degrees — the water under the footbridge is a wade in the middle and not a swim — if wrong, `ROCK` and the hill in `sites.ts`.
  Ruling: the airfield is a little wider than the canyon, till now the widest island — a runway, a lagoon with a map in it and room to fly over both do not fit on less — the test that said the canyon is the widest now says how much wider the airfield may be.
  Ruling: every friend has a small plane of their own parked near them — the Ring Race needs seven, and an airfield without planes is none — they are hidden while they race.
  Ruling: the hedge that goes round and round can be walked in to its middle, where a star is — it would otherwise be a wall to look at — if wrong, `SPIRAL_HEDGE` in `layout.ts`.
  Ruling: two of the five stars in the air hang over the sea, off the end of the pier and beyond the lighthouse — the sky goes on there, and nothing else invites a child out over the water.
  Ruling: the star the design put behind the cargo plane lies in the heart of flowers — Level Load is played beside the cargo plane, and the star stood in its picture.
  Ruling: trees grow in groves only, pines only round the nest tree — from the air a grove is something to steer by and a sprinkle of trees is not — if wrong, `GROVES` in `scenery.ts`.
  Ruling: the six games are already named in `MINIGAMES` (names, words before the start, practice stars), as the shared tests of a world ask for its friends' games — their words were planned for Task 12, which now only has the rest.
- Task 3 (the plane): done. `plane.ts` holds her rules, tested on a plain field (44 tests); `airfieldSite.ts` is the island as her sky, tested on the real one (18), 220 random flights of half a minute among them; 75 deliberate breaks, five of them caught only after a test was added or sharpened (a loop's soft beginning and end, a loop beside a tower, a long pause, ten pictures a second, the pier). `tsc` still names the same 35 lists.
  Ruling: a plane is a kart with a few more numbers, and the way she is drawn (`planePose`) is worked out from them; a loop is only drawn, and the place the rules know goes straight on under it — so the camera, the wheel on the screen and getting in and out are the kart's, and a loop can never end anywhere but where she would have been — if wrong, `planePose`.
  Ruling: things in the air's way are rounds from the ground up (rise over the low ones, go round the five tall ones), and the hangars are halls of their own; the plan's single `obstacles` list is only for rolling — a tree's crown is wide where its trunk is slim.
  Ruling: she rises for what is ahead by looking along the way she is turning, up to 18 m on, and comes back by herself to the height the child left her at — otherwise every wood would leave a child higher than they meant to be.
  Ruling: a hangar takes in whoever heads for its open end from up to 20 m off, and with Down held counts her as low as she will be when she is there — a small child cannot aim at a door of 17 m from the far side of the apron — if wrong, `DRAW` and `wayThrough` in `plane.ts`.
  Ruling: she never leaves the ground by herself over a kerb or the top of a rise; only Go lifts her off — rolling off the lawn of a continent sent her hopping like a kart.
  Ruling: Loop pressed where there is no room for one (on the ground, under a roof, beside a tower) is remembered for a second and then answered with a waggle of her wings — a button that does nothing looks broken.
  Ruling: standing still she turns on the spot, which no real plane does — so nobody is ever stuck in front of a wall.
- Task 4 (in and out of her, the parachute, the clouds, the way home): done. 56 tests in the new files, and the tests of jumping, vehicles and the store reach it too; 123 deliberate breaks, 23 of them caught only after a test was added or sharpened. Beside the suite's own random flights, 5,300 more of forty seconds each and 16,000 flights home were flown once with other seeds. They showed two faults, both mended with a test: she was turned in at a hangar's door all at once if she came aslant, and lifting off beside a tree the air pushed her aside. `tsc` names 36 lists the world is still missing from.
  Ruling: Milo can jump out of her anywhere in the air and floats down under a parachute, instead of the plan's "she taxis to the shore first" — it is what a child will try, and it is the best thing about a plane — if wrong, `letOut` in `freePlane.ts`.
  Ruling: over the sea the wind blows him home until the water is shallow, however far out and however high he jumped — so he is never left swimming — if wrong, `SEA_WIND` in `aloft.ts`.
  Ruling: the clouds hold him by a rule (`caughtByCloud`), not by colliders — he has to come up through them from below — other worlds have no clouds and work as before.
  Ruling: with nobody in her she flies home by a way that is drawn beforehand and checked to be clear, not by her pedals — she must come to a stand in a bay from anywhere, and a pilot by rules missed it now and then — if wrong, `wayDown` in `freePlane.ts`.
  Ruling: she comes to the bay nearest to where Milo comes down, and stops before him, or hops over him, if he runs about there; so she may stand a few metres before or beyond the middle of the bay — nobody is ever touched by her.
  Ruling: from the jump until she can be boarded again takes 10 seconds as a rule, up to 15 over land, and up to 29 if she was left far out at sea; the plan said 12 — Milo himself floats down for up to 20 of them — waiting in the air for a shorter way was tried and won nothing.
  Ruling: after a minute she stands in her bay, whatever happens.
  Ruling: the island as her sky is worked out when it is first flown in, not when the game starts — it took 180 ms of every start on every island.
  Ruling: the suite flies 260 random flights and 220 home instead of the plan's 3,000 — the long batch was flown once, and would take the suite a minute every time.
  Ruling: neither the balloon nor a hiding little one says anything to a Milo who passes high above it — they offered to be boarded and found from 30 metres up.
  Ruling: stars are caught from her within reach of her wings, a metre further than on foot, in the air one more — a small child does not hit a star with the propeller.
  Ruling: a game that begins while she is on her way home puts her into her bay at once.
  Ruling: her strip in the garden lies at 62 degrees and not across it — from the east a hedge animal stood in the last straight, so that way was never used.
  Left for later: `gameStore.test.ts`, "is out of sight in every game Milo plays standing up", stays red until the six games are joined in Task 11. One of 5,000 random flights brushed the edge of a hangar's roof for a few pictures.
- Full suite on Task 4's commit: 11,830 passed, 116 failed in 29 files — every one a list or a table that does not have the airfield yet; they turn green with Tasks 11 to 13 and the phases after.
- Task 5 (Ring Race): done. `ringRace.ts` (31 tests), `pilot.ts` (3), the three courses with 8, 11 and 10 rings (8). Eight kinds of pilot fly it in the tests: a perfect one, a steady one, one with keys only, a wobbly one, one who lets go half the time, one who does nothing, one who flies backwards, and one who goes round and round. 79 deliberate breaks, 8 of them caught only after a test was added or sharpened; one changed nothing in play, and one showed a line that did nothing, now gone. Types and lint clean.
  Ruling: the third course begins over the sea in the south and not between the hangars — eight planes abreast need a long clear straight to come up to the line.
  Ruling: eight, eleven and ten rings, each with room for a plane to miss its middle by 4.2 m — if wrong, `RING_REACH` in `courses.ts`.
  Ruling: the games' sky has no landing — a child who holds Down in the race skims the ground and does not end up parked in it.
  Ruling: the friends' places follow the share of rings flown through and not the pace alone — so cutting corners past the rings wins nothing.
  Ruling: a ring that was left out counts from either side, and being back near it is enough; left to herself she passes the rings by on the left, so whoever does nothing sees them but does not win by it.
  Ruling: while Milo is not coming on, the friends gather 62 m ahead and go round in one wheel of two rows till he is there, and a child who dawdled can still win — nobody waits in an empty sky — if wrong, `RING_RACE.wheel` and `gathering`.
  Ruling: a friend stops beside another instead of pushing past sideways — pushed planes slid along pointing another way than they flew.
- Task 6 (low flight and Sky Drawing): done. `lowFlight.ts` (8 tests), `skyDrawing.ts` (12). 56 deliberate breaks, 5 of them caught only after a test was sharpened. Types and lint clean.
  Ruling: in the three games seen from above the stick points to where on the map she is to fly, as it does for Milo on foot, not to the left or right of her nose — a plane that comes towards the child would turn the wrong way round — if wrong, `pointed` in `lowFlight.ts`.
  Ruling: she never stops there, and after six quiet seconds she finds her own way to what is asked for — so every round ends, and any touch takes her back.
  Ruling: the pictures have 7, 9 and 10 numbers, with 3, 3 and 4 clouds that do not belong; the first number is lit from the start — else a child would have to guess where counting begins.
  Ruling: a wrong number counts only when she flies through its middle, and never when she was led there — the wind may blow her past one.
- Task 7 (World Post): done. `worldPost.ts` (11 tests) and the way ashore in `continents.ts`. 37 deliberate breaks, 7 of them caught only after a test was added or sharpened. Types and lint clean.
  Ruling: a parcel that would only just miss the right lawn is carried there by the wind, 2.2 m at first and 1.6 m more for every one that got wet, up to 8 m — half a second late must be soon enough for a small hand — if wrong, `POST.drift`.
  Ruling: a parcel in the water is no wrong answer, one on another continent is a try; Stefan brings either back.
  Ruling: two parcels in one flight may be brought in either order — the child asked for one and finds the other first.
- Task 8 (Photo Flight): done. `photoFlight.ts` (12 tests). 38 deliberate breaks, 9 of them caught only after a test was added or sharpened. Types and lint clean.
  Ruling: the frame lies round her shadow and not 8 m in front of her nose, as first written — a child who always steers at the thing goes round and round it, and then the frame ran round outside it for ever.
  Ruling: she turns quicker in the three games seen from above than elsewhere, 2.2 instead of 1.75 — for the same reason.
  Ruling: a picture with nothing in it costs nothing, and after each of them the frame counts for a little more; a picture of another thing is a try.
  Ruling: four photos of six things in the first round, three each of the tents and the patchworks after it, where the same may come again but never twice running — else the last one would be found by counting.
- Task 9 (High and Low): done. `highLow.ts` (14 tests). 28 deliberate breaks, all caught. Types and lint clean.
  Ruling: in the first round the planes fly as high as their numbers from the start; in the others they wait in the clouds, and one that is called too soon comes out, flies as high as its number and stays there — if all were to be seen at once a child would look and not read.
  Ruling: in the last round every question has four new planes, all with the same three digits, and the two others that one belongs between are whole tens — so there is always exactly one right answer, with room round it to be seen.
- Task 10 (Level Load): done. `levelLoad.ts` (14 tests). 37 deliberate breaks, 3 of them caught only after a test was added or sharpened; one showed a condition that did nothing, now gone, and one that the search for the next step had no end if a load could not be brought level: it has one now, though every load can. Types and lint clean.
  Ruling: all crates weigh the same, and only where they stand counts — Weighbridge in the town is the game about how much things weigh.
  Ruling: with no crate left on the ground, a tap on an empty hold lets the crate hop over that helps most — a child told "nearer to the middle" means that one — and so even tapping one hold after another comes out in the end.
  Ruling: she is not done while a crate is left on the ground, even if she is level; it is said, and it counts as a try, because wherever the last one goes it is too much.
- Task 11 (the hub): done. `airfieldActivities.ts` (12 tests), and five tests more for the store; the six run in the same hub, store, keys and star reach as every other game. 30 deliberate breaks, 3 of them caught only after a test was added or sharpened; two more changed nothing that can be seen (the photo field is as high in every round, and a second look at a round that is over finds it settled), and one of those went with a simpler way of writing it. Types and lint clean but for the lists that wait for Tasks 12 and 13 and the drawing.
  Ruling: after the Ring Race Milo stays in the air in Buttercup, as he stays in his kart after the Cup; after the three flights seen from above he stands before his friend, and she is where he had left her — a child who leaves because it was hard should have firm ground under its feet, and the friend at hand to try once more — if wrong, `DROP_OFF` in `activities.ts`.
  Ruling: behind the card that tells how a round came out the planes fly on, without a word — nothing can stand still in the air — if wrong, `afterRound`.
  Ruling: a round won by the very last tap is kept also when the child leaves before the next picture, in every game of the hub — it was only kept a frame later before.
- Task 12 (what is said): done. `airfieldWords.ts` (25 tests), and the island in the shared words: the welcome, the job, the mission and its hints, six hosts, the cards. The tests were written first but first run after the lines were there; 56 deliberate breaks prove them, 3 of which were caught only after a test was added. Types and lint clean.
  Ruling: what is said in the race fits in 40 characters — whoever flies has their eyes on the sky.
  Ruling: nobody is told they came in last, and only the first friend home is named.
  Ruling: in the round with the animals a wrong lawn is told by who lives there and which way to look, never by where the asked animal lives — that is the question.
  Ruling: in the flights seen from above ways are said as on the map, further up for north — the stick points on the map — if wrong, `lookFrom` and `photoWords` in `airfieldWords.ts`.
  Ruling: one press is answered by one line; at Level Load a crate that is put in is spoken of only while another is still to come.
  Ruling: help that lights up says nothing, as at the fair; the next reminder speaks of the glow.
  Ruling: the friend who is flown past is a remark by the way, which cuts nothing short.
  Ruling: the only plane left of five is "the last one" and not "the lowest" — it is the lowest of nothing.
- Task 13 (progress): done. Levels 99 to 104, twelve stickers, the goals, the saved page and the page's own words; 9,755 points for the whole of Wonder Island. 19 deliberate breaks, all caught. Types and lint clean but for the lists of the phases to come (26 places that do not have the airfield yet).
  Ruling: `ABOUT.search` says "low-poly scenes" instead of "low-poly cartoon scenes" and "a ball" instead of "a big ball" — it must stay under 600 characters, and the plane had to come in.

The whole suite after Task 13: 12,039 of 12,115 tests pass. The 76 that do not are the lists of what is drawn, written and sounded for every island, which wait for Phases B to E.

- Task 14 (palette, look, sky, ground colours, runway, apron, paths): done. `palette.ts`, `look.ts` (17 tests), `paving.ts` (19 tests), `clouds.ts` (3 tests); the helper that lays paint on uneven ground moved from the fair into the shared folder (17 tests). 67 deliberate breaks, 6 of them caught only after a test was added or sharpened. Types and lint clean but for the 25 lists that wait. Looked at in the running game from 18 places on the ground and in the air at 1280×720, and from four at 844×390.
  Ruling: level ground is painted in pieces as big as they come — square by square the runway alone would be thousands of triangles; the whole paint of the airfield is 6,200 — any island can use it now, and the fair's paths were looked at again — if wrong, `lib/drape.ts`.
  Ruling: the horizon and the haze are one colour as the picture shows them, only here — from the ground the step between them is a thin line, from the air it lies across the whole picture — if wrong, `SKY.fog` in the island's palette.
  Ruling: the clouds stand in a ring out beyond the plane's sky — among them she would vanish, and one of them hid a third of the picture — if the sky near by looks empty, a few small ones can be hung above her.
  Ruling: thin coats of paint leave no depth and are drawn from the lowest to the topmost — millimetres apart they fleck when seen from a hundred metres — only here so far: `coatsMaterial`.
  Ruling: the drawn paths bend softly, up to half a metre off the line that was laid out; the rules keep the straight lines — if wrong, `PATH_LINES`.
  Ruling: no sand is painted under the paths, and no mown green within a square of a lawn's edge — the ground's own colours are mixed over 1.25 m, and shone out past the crisp edges like teeth.
  Ruling: the runway's numbers are the real ones, a tenth of the compass degrees of the way one sets off: 9 to the east, 27 to the west.
  Ruling: a buttercup is painted where Buttercup waits, at each of her four bays — a child who looks for her looks for the flower.
- Task 15 (the World Garden): done. `worldGarden.ts` (11 tests), `hedges.ts` (45 tests), Stefan the stork's own model (4 tests), and sharper tests of the island's ground. 69 deliberate breaks, 7 of them caught only after a test was added or sharpened, or after a line that did nothing was taken out. Types and lint clean but for the 25 lists that wait. Looked at from the air and on foot at 1280×720, 844×390 and 360×640; Milo waded and walked over all seven continents without getting stuck.
  Ruling: every land has a kerb of pale stone, 0.2 m wide, outside its outline — inside it capes and narrow necks would have folded over, and like this the narrowest strait just closes; Milo can stand on it, but only the lawn counts as the continent — if wrong, `KERB`.
  Ruling: the Adriatic and the Persian Gulf are drawn wider than they are — else they would be filled by the kerbs, and everybody looks for Italy's boot.
  Ruling: the lagoon's bed is level, at a depth where the sea has no surf, and the lawns lie 0.12 m over the water, a step that Milo takes by himself — the surf came in teeth, as the sea knows its depth only every 1.25 m — if wrong, `LAGOON_BED` and `SLAB_TOP`.
  Ruling: Africa's flowers are purple and not the green of teachers' maps — green would not show on a lawn. Greenland and Antarctica lie under snow and have no flowers.
  Ruling: what Milo walks on there is a mesh of the very faces that are drawn — the first of its kind in the game, but nothing simpler has the shape of a coast.
  Ruling: only the Nile and the Amazon are drawn — more rivers would be lines nobody can name.
  Ruling: the hedge animals are the friends' own models, built in the colours of leaves and blossoms and without their clothes — for that the builders of six friends now take their colours. Each has a height of its own, the giraffe the tallest, and the kangaroo hedge has a neck that the friend does not need.
  Ruling: Stefan's model came three tasks early — Europe's hedge is a stork.
  Left for later: a remark when Milo steps onto a continent; a board with the map and the names on the south shore, by Stefan.
- Task 16 (the buildings): done. `hangar.ts` (15 tests), `buildings.ts` (33 tests: control tower, terminal, windmill, lighthouse, the pine with the gliders' house, Milo's home), `decks.ts` (10 tests: pier and footbridge), `places.ts` (19 tests), `solids.ts` (3 tests), and the terminal's terrace and Milo's stepping stones in the paving (2 tests). 70 deliberate breaks, 5 of them caught only after a test was sharpened; one more, a parasol's knob that floats a little, is left to the eye. Types and lint clean but for the 25 lists that wait. Looked at from the ground and from the air at 1280×720, 844×390 and 360×640; Milo walked through both hangars, round the terminal and his home, along the pier and over the footbridge, and hopped up the three hat boxes.
  Ruling: the west hangar is blue with a big W on its roof, the east one red with an E — whoever is lost in the air can see which way is which, and the letters are the ones on the compass rose — the letters stand upright for whoever looks north, as on a map.
  Ruling: Milo's home is an old plane that has done with flying, with a door let into its side and the rest of a wing for a porch — every other island has a hut, and this is the island of planes.
  Ruling: the hangars are a mesh of their two skins for the physics, closed at the ends — he walks under them, planes fly through them, and he may come down on their roofs with his parachute, where he slides off by himself; nothing simpler is hollow.
  Ruling: nothing hangs further than 0.45 m into a hangar, and the openings have no doors — a plane that is steered by a child flies through there.
  Ruling: only Buttercup is the yellow of a buttercup among all that is built here — she must be found at a glance; a test asks it of every wall and lamp.
  Ruling: the hat boxes and parasols are drawn in one piece with the terminal, and each building is one drawing — two draw calls more would buy nothing.
  Ruling: every building is looked at 700 ways by a test for faces that are turned the wrong way round — such a hole is not seen in a test that only asks where things are.
- Task 17 (what grows, the tents, the fan and the clouds): done. `growing.ts` (10 tests: pines, oaks, birches, rose bushes, stones, grass, flowers), `placing.ts`, `fields.ts` (15 tests: the heart, the star, the patchworks), `tents.ts` (11 tests), `spiral.ts` (2 tests), `wind.ts` (13 tests: the Big Fan, its wind, the three clouds, the windsock, the cushion), `lamps.ts` (2 tests), and more tests of the places, the solids, the layout and the soft shadow. 81 deliberate breaks, 9 of them caught only after a test was added or sharpened. Types and lint clean but for the 25 lists that wait. Looked at from the ground and from the air; walked through the spiral to its middle, round the tents, into trunks and a boulder, and up in the wind to each cloud and down again. The whole island in one picture costs 154 draw calls and 317,000 triangles on the best graphics, with bears where its own friends will stand.
  Ruling: the fan's grille is a step of 0.12 m that Milo stands on — so there is room under it for the blades, and his soft shadow lies on it — if wrong, `FAN_GRILLE`.
  Ruling: Milo's soft shadow lies on a cloud that holds him — on the ground far below it said that he was falling.
  Ruling: each cloud has a little flag with its number, 1 to 3 from the lowest up, with its face to the wind — a child who is asked "which cloud are you on?" can tell, and it is a goal to go up for.
  Ruling: what can be seen of the wind rises a little faster than Milo does — strokes that he overtook looked as if they fell.
  Ruling: the three tents are alike from the ground and differ only in their plan — that is what Photo Flight asks about; their roofs hold Milo, their flaps stay closed.
  Ruling: the colours of beds and fields are painted on the ground, and the plants on them thin out on lower graphics — so they can be told from the air on every phone.
  Ruling: pale gravel lies under the spiral hedge — green on green it was not to be seen from a plane.
  Ruling: birches are a pale mint and not yellow-green — the hill is yellow-green.
  Ruling: the south side of the heart lies on the mown lawn of the runway — moved north it would stand in the lagoon's bank.
  Ruling: a new check asks of every place and tree that nothing of it hangs in the air; it found three twigs, the tower's sign and a tent's pole — any island can use it: `floating` in `src/test/models.ts`.
  Ruling: the shadows of what stands far off are left out here as at the fair; the piece that does it is shared now (`lib/nearShade.ts`, `lib/Crowd.tsx`).
  Left for later: friends who are far away are drawn in five pieces each, too many for a picture from the air (Task 18).
- Task 18 (the seven friends and the little glider): done. `airfieldFriends.ts` (25 tests: Suki, Amelia, Marco, Stefan, Quinn, Yasmin, Rufus and the glider), `friendParts.ts` (`inOnePiece`, tested for every friend of every island) and `farShapes.ts` (11 tests: how friends and little ones are drawn from far off, on every island). 71 deliberate breaks, 5 of them caught only after a test was sharpened, one of them by taking out a line that did nothing. Types and lint clean but for the 22 lists that wait. Looked at from in front, from behind, waving, at home in their nests and following Milo, at 1280×720, 844×390 and 360×640, and from 24 and 52 m off; on Sunny Savanna and Sparkle Reef from 26 m. The widest view of the airfield costs 123 drawings and 277,000 triangles, where it was 154 and 317,000.
  Ruling: from further off a friend is one drawing and a simpler shape instead of four, on every island — seen from a plane all seven are in the picture at once; they keep blinking and swaying for as long as the camera is within 16.5 m, and whenever they talk, wave or hop — if wrong, `FAR_DETAIL` and `FRIEND_NEAR`.
  Ruling: the simpler shapes are made in the browser, a few milliseconds at a time, as the karts of the Canyon Cup are — nothing more to download.
  Ruling: Suki holds her arms out at rest, with the skin she sails on between them and her sides — hanging down she would be any grey mouse, and it is what makes her a glider.
  Ruling: Quinn holds the camera with both paws and laughs with an open mouth — with arms at the sides a quokka is taken for a bear.
  Ruling: all beaks and horns end as round as a fingertip, and the test measures it — nothing in this game is sharp.
  Ruling: Buttercup's yellow is on none of them — she must be found at a glance.
  Left for later: friends in their karts (Task 25).
- Task 19 (pinwheels, propellers, music box): done. `pinwheel.ts` (8 tests: how it turns and where it is drawn), `pinwheelModel.ts` (8 tests), `singingPropeller.ts` (7 tests), the music box's red (1 test), the way the pinwheels face (1 test), and the airfield's rows in `jobModels.ts` and `chimeModels.ts`. 65 deliberate breaks, 3 of them caught only after a test was sharpened. Types and lint clean but for the 18 lists that wait. Looked at from the ground, from behind, from the air and by touch at 360×640: held, freed, starting, turning; a propeller whirring under Milo.
  Ruling: what keeps a pinwheel still is ivy that has grown over it — "stuck" must be seen, not only said; the wind tugs at it now and then, Milo frees it, and it goes round for good.
  Ruling: the pinwheels face the way Milo comes from where he lands, not the wind — facing the wind most of them would show him their edge.
  Ruling: sails in the place's colour and in cream by turns, about half a turn a second — a wheel of one colour does not show that it turns, and a quicker one would flicker.
  Ruling: whoever asked for less motion sees the wheels go round slowly, and the propellers only light up.
  Ruling: a propeller's plate is dark blue, so that the eight notes keep their eight colours; it whirrs for two seconds when it sings.
  Ruling: the music box is as red as an old biplane — no other island has a red one, and its gold shows on it.
- Task 20 (the plane, Milo in her, his parachute, the flying view, the field of eight): done. `planes.ts` and `emblems.ts` (59 tests), `planeRide.ts` (30: how a plane is drawn as it goes, the camera, her shadow, the propeller), `trail.ts` (10: the ribbon of smoke, the wake), `parachute.ts` (7), the solids of the parked planes (in `solids.test.ts`), and in the rules `family.ts` (how the gliders come along in the air), `riderNamed`, `RACE_SKY`. `characters/seating.ts` is shared with the city's karts now. 114 deliberate breaks, 18 of them caught only after a test was sharpened or written; three of these tests found real slips, put right: the camera went through a hangar's roof as she climbed under it, a glider on a cloud sat too close to Milo, and the shadow asked twice for the height of the sea. Types and lint clean but for the 18 lists that wait. Looked at from every side on the ground, taking off, turning, looping, landing on the runway and on the sea, in all three courses of the Ring Race with everybody in it, under the parachute, with the gliders in the air and on a cloud; on high and on low graphics; with keys at 1280×720 and by touch at 844×390, 640×360 and 360×640. The widest view costs 130 drawings and 304,000 triangles with all eight planes, the race 38 to 75 and up to 210,000.
  Ruling: the friends' planes melt into dots where they come between the camera and Milo, as trees do, and his own never does — a race of eight would hide him — if wrong, the material of the field.
  Ruling: the planes that stand about are those that race; while they race their places are empty, and the race has a sky of its own (`RACE_SKY`) in which there is nothing to rise for over them.
  Ruling: every plane is there whole as soon as he lands on the island, and the simpler shapes for further off join them a few milliseconds at a time — before, they appeared one after another over two seconds.
  Ruling: a soft shadow in the shape of a plane lies right under each of them at any height and on every graphics setting — it tells a child where she will come down; the sun's own shadow falls elsewhere.
  Ruling: the propeller turns less than once a second and a soft disc shows its speed — the blades of a real one would flicker; for less motion there is only the disc.
  Ruling: the hole for the pilot is closed to whoever climbs on a parked plane — Milo can stand on her wings and her back, not in her; he sits in his own Buttercup only.
  Ruling: Buttercup herself stops nobody, as the other vehicles that wait for him do.
  Ruling: gliders he has found sail in a V behind him, sit down round him on a cloud, and glide down when he lands — walking under a flying plane they would be lost to see.
  Ruling: after a race the camera leaves its place behind her and goes round her right side to look at Milo's face, in four seconds; for less motion there is one cut.
  Ruling: in the two games that are played standing (High and Low, Level Load) she is out of sight — nobody is to think that they must fly.
  Ruling: the ribbon of smoke is clear within four metres of the camera — at the end of a loop it lay between the camera and her.
  Ruling: the parachute has two grips tied to his shoulders, and he holds them, his feet dangling.
  Ruling: on every island the sea hides the ground altogether over its last ten metres — from high up one saw where the ground under the water ends, in a straight line; there the water is more than 0.85 m deep on all nineteen, so no shallows change.
  Ruling: a splash and a wake on the water, and a puff of pale dust on land — if wrong, `SPRAY`, `WAKE` and `DUST`.
  Left for later: the on-screen pads for flying (Task 23), her engine and the wind (Task 24); on upright phones the pads of the other vehicles cover her wing tip as she rolls.

- Task 21, first part (the rings, Level Load, High and Low; the three low flights follow): done. `rings.ts` (19 tests) with `RingField.tsx`; `mast.ts` (6); `cargo.ts` (15) and `crates.ts` (23) with `CargoLoads.tsx`; `waiting.ts` (20) and `towerPieces.ts` (12) with `TowerGame.tsx`; `standing.ts` (18: Milo's places, the gliders' row, the cameras of the two games that are played standing); `plainGlyph` in `glyphs.ts` (17 new tests); in the rules a longer rest and mixed rows in High and Low (2 new tests), and a row for the gliders in `family.ts`. 124 deliberate breaks; 15 were not noticed at first, for which seven tests were sharpened, two needless conditions went, and one test now plays whole rounds and watches every frame. Types and lint clean but for the 18 lists that wait. Looked at in the running game at 1280×720, 844×390, 640×360, 360×640 and 390×664, by keys and by touch, all rounds. The widest view of the island takes 136 calls and 321,000 triangles.
  Ruling: the rings hang upright from three balloons, and the room inside the hoop is just what the rule counts — a wider or a narrower one would be untrue — if wrong, `HOOP`.
  Ruling: a ring springs open as she flies through it, and does not spin — its balloons would whirl round with it.
  Ruling: the white stripes of the next ring turn gold and it has a soft light round it, the one after it a third of that — colour is not the only sign; the light goes as she comes near, or it would fill the picture.
  Ruling: the arrow floats beside her and not over her, where Milo's ears are and the said line on a small phone; it points further to the side, and further up or down, than the ring really is — drawn truly it was seen from its end; it is only there when she has to turn or climb while the rings are called, or has flown off.
  Ruling: the numbers of the mast are on both its sides, on boards of one width, five hundred and a thousand on another colour, by which one counts; the pole is only between the boards — it is thicker than they are, and came through the digits.
  Ruling: how far a hold is from her middle is true to its step, 1.35 m each — a seesaw with untrue distances would teach something wrong; for the same reason she tips only when a crate is really in her.
  Ruling: her wings are above the holds and her engines on top of the wings, so that nothing hides a crate; she became longer and higher than first drawn on the map (radius 8.3 m, 6.1 m high), since with a short nose she looked like a bus; Rufus and his plane moved aside for that.
  Ruling: her propellers rest, for she never flies in this island's games; 1.85° a step, at most 7.4° at rest and about 9° in a sway, so that she never touches the ground.
  Ruling: a crate slides out in front of her, across, and in again, and passes through nothing; of two in a hold the upper one leaves first; Milo hops from end to end with it.
  Ruling: a frame goes round a hold and its number, or round a card in the sky: blue for the one picked out, for whoever plays with the keys, and gold with a soft light for help.
  Ruling: between games she is loaded 2 + 3 against 1 + 4 — a true example for whoever looks at her.
  Ruling: on upright phones the last bit of her tail is outside the picture — the holds are bigger for it; a whole hold is 29 pixels wide at 360×640, for which the buttons serve.
  Ruling: a card's middle hangs level with the board of its number on the mast, the plane flies 1.6 m over that, and lines go across the sky from the boards, close behind the cards — a card under a plane that flies at the height itself would hang 80 too low, and lines further back would look untrue.
  Ruling: the hidden planes wait in clouds all at one middle height — nothing but the number tells.
  Ruling: a row never stands in order from the lowest to the highest, or back — its places would tell the answer.
  Ruling: in the last round other friends fly with every question, another in every place, and names and numbers change only inside closed clouds; the round rests 1.4 s longer after a landing, since four new planes are not to come before the last one is on the ground.
  Ruling: Yasmin never flies in it, for she calls from the tower.
  Ruling: the two numbers of "between" stand on gold plates beside the mast, the lower one hanging under its line and the upper one standing on it, with a soft strip between them — so the room for the plane is left free.
  Ruling: one camera for all rounds of each of these two games, in the screen rooms that the fair's games use; the little gliders wait in a row of their own — one behind the other they stood among the crates.
  Left for later: the buttons and the plate of both games (Task 23). High and Low is framed for a plate at the left, as the fair's Big Wheel has it: the plate that stands in for now covers the top of the mast.

- Task 21, second part (Sky Drawing, World Post, Photo Flight): done. `lowShots.ts` (10 tests: one camera for all three) with changes in `planeRide.ts`, `standing.ts` and `family.ts`; `coming.ts` (2) and `lowArrow.ts` (4), shared by them; `skyPicture.ts` and `skyPieces.ts` (30 together) with `SkyDrawer.tsx`; `gardenMap.ts` and `postPieces.ts` with `postShown.ts` (49 together) and `PostGame.tsx`, and the hedge animals and their feet apart in `hedges.ts`; `darkroom.ts`, `photoPieces.ts` and `photoShown.ts` (23 together) with `PhotoGame.tsx` and the small store `photos.ts`; in the rules, where a parcel comes down beside an animal, and a way for one let go of over the bank to come down in the water. 195 deliberate breaks; 34 were not noticed at first: 31 have tests of their own now, and three showed code that did nothing, which is gone (a test tells now that no two things are ever in the photo frame at once). Types and lint clean but for the 18 lists that wait for Tasks 22 to 24. Looked at every round of all three in the running game at 1280×720, 844×390, 640×360, 390×664 and 360×640, in high and low quality, with right and wrong answers, with help, and with the gliders aboard.
  Ruling: she and Milo are drawn 1.8 times as big in the low flights — a child has to see from up there which way she goes; the rules keep her size — if wrong, `LOW_SIZE`.
  Ruling: one camera for all three, steep from the south (64°), north up, the view going along in proportion to where she is in her piece of sky — she is at the edge of the picture just when she is at the edge of her sky, and the stick means the same everywhere on the screen; at least 35 pixels from wing tip to wing tip at 640×360.
  Ruling: gliders that follow Milo ride with him in cups on her wings and her tail — far below they would be left behind.
  Ruling: the puffs and the picture hang under her and a little further north than the rules say — seen from the south that is just where she flies through them.
  Ruling: round digits on puffs and badges, for they are read there, not from far off; the last badge is 1.4 times as big, because the count goes on from it.
  Ruling: each picture has a pen of its own and a white edge, like a sticker; the rocket's pen is a darker violet, or it would be lost on the sea.
  Ruling: all fills and lines are done before the card of the round comes.
  Ruling: a parcel hangs right under her on a long rope, just over the ground (4.3 m, clear of the tallest hedge), and not at a mark in front of her; she flies 2 m higher for it — what the child lets go of is where the child sees it; it does not trail behind her, and 80 to 95 % of it is seen on every heading.
  Ruling: nothing comes down on an animal: the wind takes the parcel to the nearest free side of it on the same lawn, in the animals' round beside the figure that lies there; the wind acts first and the sinking after — nothing falls on anyone, and the animal stays to be seen — if wrong, `besideAnimal`.
  Ruling: from over the bank the wind takes a parcel out on the water, so that "Splash!" is always true.
  Ruling: the mark on the ground is like a postmark, open in the middle and never like a sight, and shows where she is; it says nothing of the wind before she lets go — it would give the lawn away.
  Ruling: the animals lie down on plates and grow, for from above a standing hedge is a green blot; all seven at once only in the round that asks for them; the plates are violet with a white edge, a colour that no lawn and no animal has.
  Ruling: names stand on cards with clear space between the letters; they stay where a parcel was brought, come for four seconds where another lawn's name is told, and make way for a parcel that comes down on them; Europe's lies north of its plate so as not to cover Africa, North America's a metre further west.
  Ruling: in the animals' round the animal of a wrong lawn only nods, and no name comes — where the animals live is for the child to find.
  Ruling: the light over a lawn is only a fifth strong and its coast nearly full — the flowers, sands and rivers by which a child knows it again stay to be seen.
  Ruling: parcels are opened with confetti and go — the map stays clear for the next.
  Ruling: Photo Flight's photographs are real ones, taken of the island from straight above in a corner of the screen just before that frame's own picture — they have the very colours and shapes that the child looks for, and there is no second way of drawing to keep up; the one that is asked for at once, the others one in every sixth picture, so that no picture takes long.
  Ruling: stars, gems and sparkles are left off the photographs — they may be gone by the time the child gets there; the sun is moved for the photograph so that shadows fall there too.
  Ruling: the photographs go to the interface through a store of their own, are thrown away with the game and never leave the page.
  Ruling: the frame goes over to whatever she comes near and takes all of it in, right or wrong, like a camera that has found something; its corners get bold and not another colour — what is in the frame is what will be on the picture, and it says nothing of right or wrong.
  Ruling: the frame is drawn high up on the way to the eye, so that no roof and no tree hides it, and only the frame lights up as the shutter opens, softly and at most twice a second.
  Ruling: help is a second, golden frame round the thing and an arrow beside her, the same as in World Post.
  Ruling: a number counts as flown through at 3.4 m from its middle if it comes next, and only at 2.3 m if it does not — whoever brushes a wrong one on the way is not told so.
  Left for later (Task 23): the plates, the photo card, the names and the buttons of the three; on the upright phone the stand-in Brake button covers a puff of Sky Drawing and a corner of the photo frame, and the stand-in plate the top of the map. The photo card shows `photos[thing]`, turned by quarter turns in round 3; Milo's own pictures are the same photographs, for the frame takes the thing in whole.

- Task 22 (faces, stickers and icons): done. 19 tests new or longer; 63 deliberate breaks, of which three
  went unnoticed: two that only changed a small part of a face to something hardly different, left alone, and
  one that put two stickers on the same colour, now caught (each of the twelve is on a colour of its own).
  Types and lint clean but for the two lists that wait (the keys of the games and the sounds). Looked at: the
  seven portraits and the twelve stickers, large and as small as they are shown; the sticker book on a wide
  screen and an upright phone; the buttons for the plane, the parachute and the pinwheels.
  Ruling: the ticket is periwinkle (#b8c0ff) — of the blues of the sky it is the one that is not already
  another island's — if wrong, one value in `Stickers.tsx`.
  Ruling: while she is in the air the button shows a parachute and says "Jump out", on the ground "Hop out of
  the plane" — the same press does two very different things, and a child should know which — if wrong, the
  `aloft` line in `playButton.ts`.
  Ruling: what the stickers show is true in the games (the kite counts in twos, both heights have the same
  digits, the load is level) and is tested — a sticker with a wrong sum on it teaches the wrong sum — if
  wrong, nothing.
  Ruling: the small tables of the play button, the notes, the way back and the sticker book were filled here
  rather than with the pads — they were one line each — if wrong, nothing.
- Task 23 (pads, plates and cards, and nineteen tickets on the balloon's card): done. 81 tests new or longer; 137
  deliberate breaks, of which eight went unnoticed the first time: four are caught now, two were checks that can
  never matter and were taken out, one only took a pale brow off the raccoon and is left alone, and one leaves the
  same picture. Types and lint clean but for the five lists of the sounds that wait. Looked at: all six games with
  what is said after a right and a wrong answer, with the help lit and at the end of a round, and flying about
  freely, with keys at 1280×720 and by touch at 844×390, 640×360, 360×640, 390×664 and 375×553, on small tablets,
  unfolded phones and low windows; the fair's games and the city's hover race beside the build before this one
  (no button has moved); the balloon's card with nineteen islands at 1,820 sizes in five states, on phones with
  a notch, and pressed by finger and by keys.
  Ruling: Down and Slow pull the stick back, for the jump key, which brakes a kart, is Loop — one key cannot do
  both — if wrong, `PLANE_PEDALS`.
  Ruling: the two pedals keep their places and their colours as she takes off, and only their words and arrows
  change; the button to get out has its place beside Loop's on the ground too — a thumb that is on Go as she
  lifts off is on Up, and nothing moves under a finger — if wrong, a few lines of CSS.
  Ruling: Amelia's call stands on the card with the way that is right just now, worked out by the rule that lights
  the button, and "Straight on" has no arrow; there is no call while Milo is off the course — the card and the
  button must never say two things — if wrong, `airfieldCall`.
  Ruling: the big button of the low flights glows only while a press would be right — a light that is on all the
  while teaches pressing, not looking — if wrong, `lowView`.
  Ruling: the animal's parcel does not say the name of its continent before it has been brought — that is what
  is asked — if wrong, one line.
  Ruling: when Milo's picture shows another thing it is laid beside Quinn's for five seconds, marked "Yours" and
  nothing else, in the place of the words, so that the card stays as large as it is — he can compare, and nobody
  tells him he was wrong — if wrong, `PHOTO.looks`.
  Ruling: a photo that has been found turns the right way round by the shorter way; the album is on the plate, in
  the place of the ticks, and stays when the round is over — it is what he has won — if wrong, two small pieces.
  Ruling: the planes on Yasmin's buttons have the colours of the friends who fly them, and one that waits in the
  clouds is a cloud — the buttons never tell more than the sky; who flies which was moved from the drawing to the
  rules for it (`crewOf`, `turnOf`) — if wrong, `planePicks`.
  Ruling: Rufus's buttons stand under Milo's end of the plane, and are called by what a press does (put, move,
  take) — if wrong, `half` and `CRATE_NAMES`.
  Ruling: which games leave a column at the left is said in one place (`standsBeside`), and the styles go by
  `data-beside` — it stood as a list of games in three stylesheets — if wrong, nothing.
  Ruling: on small tablets, unfolded phones and low windows the plate of every game that is seen in a room of its
  own, the fair's too, is one low row without name and how-to — the card lay over the game or the stick there —
  if wrong, one block of `funfair.css`.
  Ruling: the balloon's card has four tickets to a row on an upright screen and seven on one held sideways —
  with three and six the pictures of nineteen islands were 20 px high on a phone; twenty and twenty-one islands
  fit as well — if wrong, `balloon.css` and two numbers in `WorldPicker.tsx`.
  Left for later: "between" on upright phones is to be looked at once more in play; the pad at the right covers
  the tip of her wing while she rolls; the README still says three to a row (Task 26).

- Task 24 (tune, voices, engine and sounds): done. 81 tests new or longer; 132 deliberate breaks, of which four went
  unnoticed the first time: three are caught now, and one was a condition that can never matter and was taken out.
  Types and lint clean. 21 sounds, a tune and an engine, all made by the project's own script; the 261 older files
  are unchanged, byte for byte. Each was measured as it is played, and sits with its kind: friends' voices between
  -23 and -18 LUFS in their loudest 0.4 seconds (the older ones -22 to -14), the hum of the plane at -31 under
  everything else, the tune at -21. Listened in on the running game (`airfield-hear.js`): every sound comes at its
  moment, the soft landing as she comes home alone among them. Nobody has heard them: they are measured only.
  Ruling: the ring notes and the puffs of a picture are in the key of the island's tune, E flat; a row of rings
  climbs five notes that always go together, and a picture's numbers climb a scale that comes home with the last
  one — whoever plays well makes music, and nothing clashes — if wrong, two rows of numbers.
  Ruling: a crate clonks lower the further out it stands — what counts for more there can be heard as well —
  if wrong, `holdPitch`.
  Ruling: Amelia's calls take the turn of an answer, ahead of a quick word — the ring is two seconds off — if
  wrong, `airfieldTurn`.
  Ruling: at the airfield praise takes over at once from what was said of the last try, right or not; at the
  fair it still waits for that — a quick child would else be further ahead of the voice with every plane — if
  wrong, one line of `givesWay`.
  Ruling: a number of hundreds counts as thirteen or twenty-four letters when it is worked out how long a line
  takes to say — "300" is said as "three hundred" — if wrong, one line of `sayingTime`.
  Ruling: what is said of a plane called down is short now ("300 is the lowest!", "450 is right in between!") —
  with "Down it comes!" and three numbers it took five seconds, longer than the plane — if wrong, two lines.
  Ruling: Buttercup coming home by herself is heard more softly the further off she is, and not at all from 80
  metres on — he may be anywhere under his parachute — if wrong, `heardFrom`.
  Ruling: the time a crate hops is a number of the rules (`LOADING.hop`), for the drawing and the sound both; the
  moment a called plane touches the ground comes from its drawn flight (`SkyShown.touched`), and that a wind has
  opened the parachute from the rules of movement (`lifted`) — a sound that is heard a moment beside what is
  seen is wrong — if wrong, nothing.
  Left for later: the README's numbers for the sounds (Task 26).

- Task 25 (the Canyon Cup with 112 karts): done. 16 tests new or longer; 32 deliberate breaks, of which five went
  unnoticed the first time: four are caught now, and one makes a little dragon a tenth smaller, which nobody could
  see. Types and lint clean. Looked at the seven new racers and the gliders in their baskets from three sides, and
  at the grid, the start and the race in the running game: Suki, Amelia, Marco, Stefan, Quinn, Yasmin and Rufus sit
  as they should, and their dark leather is brown beside Milo's red. 101 draw calls and 428,000 triangles on the
  full grid on Medium, 363,000 on the way; 61 and 282,000 on Low at the size of a phone held sideways: no more than
  with 105 karts, as the far ones are drawn simply.
  Ruling: the front row of the grid stands 3.4 m behind the line and the rows are 2.65 m apart (they were 4 and 2.8),
  so that all 112 fit in front of where the lap begins again, with more than two metres between any two — the grid
  is full now: another island's friends need a second road or shorter rows — if wrong, two numbers.
  Ruling: Milo has 16 to 27 karts in front of him the first time, and 5 to 12 when he races a round again, as he had
  among 105 — his chances are the same: a perfect driver wins nine races in ten, a steady one is second as a rule,
  one at half the kart's best comes 19th to 28th — if wrong, four numbers of `CUP`.
  Ruling: a racer out of sight behind Milo keeps up with him whatever its own pace: from 40 m behind him on it goes
  quicker and quicker, up to nine tenths of the kart's best at 140 m — it was a quarter more than its own pace. A
  child who stands still half the time was five times as quick as the racers he raced again, came round behind the
  last of them on the second lap and was stuck there (eight minutes for a race, with 105 karts too). Now it takes
  him four to six minutes and he is third — if wrong, three numbers of `CUP`.
  Ruling: the slowest children are promised the first three the second time they race a round again, not the first:
  at half the time standing still that is what they need from some places on the grid — if wrong, one test.
  Ruling: the airfield's karts are the dark leather of an old flying jacket — it is the one color left that is far
  from Milo's red and from the other eighteen — if wrong, one line.
  Ruling: a little one who holds its arms out is made smaller until they are over the rim of its basket — the
  gliders' went through its sides — if wrong, one line of `buildRider`.
  Ruling: far off, the whole field may cost 80,000 triangles (78,700 now; it was 75,000 for 105) — if wrong, one test.
  Left for later: the README's numbers for the Cup (Task 26).
- Task 26, first part (the six games and the stars in the sky, played as children play): done. 18 tests new, 5 longer;
  48 deliberate breaks, all caught. `tools/play/scenarios/airfield-games.js` plays every round of every game with
  keys or with a finger; all six were won in all rounds by keys at 640×360 and by finger at 844×390 and 360×640.
  What it showed, and what pretend children who see things late showed after it, is put right:
  Ruling: whoever steers towards a place but sees her a little late keeps the plane on a ring round it, for ever if
  nobody helps: 24 of 24 rounds of Sky Drawing never ended for one who saw her 0.8 s late and moved a hand every
  0.4 s. Now she turns a little more tightly in the low flights, and after one whole turn round what is asked for
  she goes in by herself, unless she is steered away from it — it is help that nobody notices — if wrong, `bend`
  (0.6, it was 0.78) and `about`, `there` and `away` of `LOW`.
  Ruling: brushing past another number on the way in is nobody's try then, and the picture draws itself in 2.6 s,
  not 2.2, as the tighter turns bring her back sooner — if wrong, one condition and one number.
  Ruling: a button held down since before the question is no press — she may still be holding it from the last
  parcel — if wrong, one line of `tickLow`.
  Ruling: the same ring kept slow children from the stars in the open sky (three in four never got the one over the
  garden in three minutes). These are caught from 7 m now, twice as far as other things, and one that she has been
  flown all the way round is caught as well — nobody has to steer to the metre — if wrong, `wide` in `layout.ts` and
  `roundStar.ts`.
  Ruling: a star caught from far off flies over to Milo before it is gone, so that it is plain who has caught it;
  one he touches whirls up as before. The east hangar's star is still to be flown through the doors for, or all the
  way round — if wrong, one number of `caughtStar.ts`.
  Ruling: after the Ring Race the last button says "Fly on!", not "Back to Amelia", as Milo is still in the air and
  free to fly where he likes — if wrong, one line of `actionPad.ts`.
  Ruling: the plain-ground check and the check of the longest words on the smallest screens know the airfield now;
  both had missed it — if wrong, nothing.
- Task 26, second part (the whole island, from the first ticket to the champion's card): done. 2 tests new, 1 longer;
  8 deliberate breaks, all caught. Types and lint clean. `tools/play/scenarios/airfield-whole.js` plays it in parts
  that keep what they have reached: the ticket, Suki's five gliders, gems, stars, a word with every friend, the
  pinwheels, the tunes, the three clouds and the jump from them, Buttercup and the stars in the sky, the last game
  and a flight away and back. Played to the end by keys at 640×360 and by finger at 844×390: 20 stars, 8 gems, 5
  gliders, 18 rounds, 6 pinwheels and 3 tunes each time, all of it kept after flying away and after loading the page
  again. The six games were also won by keys at 1280×720 with a wrong try before every right one. All pictures of it
  were looked at.
  What it showed:
  Ruling: in the last round of High and Low four planes have come down and all the others still wait in their clouds,
  so the tower cheers "You found all four!" there and no longer "All the planes are down!" — what is said has to be
  what is seen — if wrong, one line of `airfieldWords.ts`.
  Ruling: Milo climbs into Buttercup from 3.6 m of her middle, not 3 as with a kart: her wings are 2 m wide to either
  side, and a child who stopped a step short of them stood there without a button — if wrong, `reach` in
  `vehicles.ts`.
  Ruling: the count of what the balloon's flights leave behind waits for twelve pictures of every view instead of a
  fixed time, as on a busy machine some views had not been drawn when it counted — if wrong, one number of the
  scenario.
- Task 26, third part (the finished screens, two fresh readers, and the camera): done. 53 tests new, 14 longer; 165
  deliberate breaks: 161 caught at once and three after longer tests; the last showed a margin that nothing needed, which
  went. Types and lint clean. All pictures of it were looked at.
  *The screens.* `games-fit.js` laid out 172 kept screens of the six games at 279 sizes for touch and 77 for the
  keyboard: 30,212 in all, none at fault now (1,011 of 21,730 and 119 of 5,040 at first), smallest button 54 px, smallest
  letters 15.2 px. The balloon's card with nineteen islands at 1,820 sizes in five states and 64 more with a notch, the
  counters, the notes (also with a notch) and the title screen at 680: none at fault.
  Ruling: fourteen low window sizes were added to that check (tablets on their side with the browser's bars, small
  windows), and it minds pictures shrunk to a speck and words over words — pictures had shown both and no measure had —
  if wrong, two rules of the tool. The older islands' games were not measured at the new sizes.
  Ruling: "1000" on a call button of a screen 320 px wide has about 50 px of room and fills it; looked at, it reads well
  and stays inside — if wrong, one size of letters in `airfield.css`.
  *The two readers* read the branch with fresh eyes, one the rules and one what is drawn and shown. Twelve findings, all
  mended test first:
  Ruling: Antarctica is always asked for with "down" — she flies in from above, and the pointing words are for the map as
  it lies on the screen — if wrong, `lookFrom` in `airfieldWords.ts`.
  Ruling: after the last ring of a lap the arrow and the glow lead to the line — nothing was lit there — if wrong,
  `raceGlow`.
  Ruling: friends at home and the pinwheels are things she steers round, and two pinwheels stand clear of the hangars'
  doors, for a plane that came through had to rise at once over them. The second was moved again, as it had come to
  stand 1.8 m from Breeze: only the tests that all islands share for their jobs saw that, so they are run after every
  change to a layout — if wrong, two places in `layout.ts`.
  Ruling: no Talk button while Milo flies over a friend's head — if wrong, one line of `actionNow`.
  Ruling: she does not touch down in the middle of a loop — if wrong, one line of `plane.ts`.
  Ruling: a ring flown through counts for his place even when he then turns back — if wrong, `ringed`.
  Ruling: the shores round her are worked out once beforehand instead of in every frame — if wrong, `aloft.ts`.
  Ruling: the camera goes round Milo from one kind of shot to the next instead of straight past him, on every island —
  going into and out of a game it whipped the picture round at 600 to 1,100 degrees a second here and at up to 3,180 on
  older islands. It turns at 149 at the most now, takes longer where there is far to turn, rises gently over a hill
  in between, and cuts for whoever asks for less motion — if wrong, `logic/cameraGlide.ts`, which nothing but
  `CameraRig.tsx` uses.
  Ruling: a vehicle set down somewhere else at the start of a new round is a cut for the camera in the plane and on
  Domino; the older vehicles' cameras catch up in a soft swing as before — nothing was seen there that whips — if wrong,
  `wasPut` in `canyon/drive.ts` is there for them too.
  Ruling: E does not put a reward card away; Enter, Space and the button do, as on every island — if wrong, one key.
  *What the readers would not judge*, looked at or measured on the finished copy:
  Ruling: Photo Flight goes on taking its photographs in the first seconds of a round, one every few frames, while the
  island is being drawn — they have to show the island as it stands today, and beside a race or a drawing game its
  beginning is no slower: on Low at 844×390, on this machine without a graphics chip, half the frames took 50 ms and the
  slowest tenth 67, as at any other time, and the longest one 100; on High 84, 117 and 233, beside 83 at other times —
  if wrong, how many frames lie between two photographs is one number.
  Ruling: the first frame of World Post, Sky Drawing and Level Load is left as it is — the longest frame as any of the
  six games begins for the first time is 100 to 133 ms on Low, and 67 to 133 in the games of the castle, the fair and
  the city measured in the same way; the second time it is 67 to 100 — if wrong, what a game is played with has to be got
  ready as Milo comes to the island.
  Ruling: nothing special for the automatic picture quality at the airfield — slow frames count from the sixth second
  after a landing, as everywhere — if wrong, `slowFramesCount` in `useQuality.ts`.
  Not to be judged here, and said so in the README: how the colors and the soft discs look on a real phone's graphics
  chip, and how anything sounds.
  *A star in the sky.* Moving the pinwheels changed the way of one pretend child who sees everything 1.1 seconds late, and
  it flew about the star in the east hangar for four minutes: it had been luck before.
  Ruling: the longer Milo is about a star in the sky (within 26 m of it, and 8 m up or down), the further off it comes to
  him, 0.6 m for each second and 18 m at the most — of 80 such children for each star every one has it within 80 seconds,
  and whoever only flies about finds no more stars than before (0.62 in three minutes, both ways) — if wrong,
  `ROUND_STAR`. A child who sees everything 1.6 seconds late still misses most of them.
  *Measured last, on the finished copy.* The Canyon Cup with 112 karts at 960×540: ready 31 to 33 s after landing; Low 50
  to 58 draw calls and at most 313,588 triangles, Medium 83 to 103 and 399,913, High 90 to 107 and 578,137; while they
  come to the grid up to 91, 133 and 259 draw calls. The driver came second in all three rounds (from 21st, 23rd and
  20th) and never had to back away. 57 flights: textures the same on the second and the third visit, four models fewer
  in all.
  Ruling: `flights.js` judges all islands together, by how much chance can make of the count, and no longer stops at the
  first island that holds a model more — it had stopped at a fish that swam past; ten flights between two islands and a
  leak planted in the recorded numbers show that it tells the two apart — if wrong, a small leak at one island needs
  five rounds to be seen, and the first lines of the scenario say so.
  Left for later: leaving the canyon's Long Jump the picture turns at 224 degrees a second for a quarter of one; the
  older islands' games at the fourteen new sizes.

## Asked for while this was being built

- 2026-12-24: after this island there is to be a last chapter, in which Milo saves every single animal and
  brings them all to the plane island. It is built after this island is finished, with a design and a plan
  of its own. Until then the open ground of the airfield (runway, apron and the meadow round them) is kept
  free, since everybody has to fit there.
