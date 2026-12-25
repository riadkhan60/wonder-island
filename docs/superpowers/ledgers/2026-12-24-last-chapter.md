# Ledger: The Last Chapter: The Big Rescue

Plan: `docs/superpowers/plans/2026-12-24-last-chapter.md`. Design: `docs/superpowers/specs/2026-12-24-last-chapter-design.md`.

- Before the first task. The request was: "and aftert that there will the last chapter that he saves every single animals and brings to the plain land".
  Ruling: "the plain land" is read as the plane island, Skylark Airfield, which came right before in the same conversation as "a plane world" — if wrong, only where the party is changes (`Destination`, `party.ts`); this reading was told to the person who asked.
  Ruling: a chapter of its own and not a twentieth island: no stars, gems or games of its own — it is to be the end, and it asks for what the nineteen islands have taught — if wrong, the counts of worlds stay as they are and nothing has to be taken back.
  Ruling: nobody is in danger; what the animals are saved from is a sleepy cloud on every island, which nobody can see out from under — the game is for children of four to eight and has no harm in it anywhere — if wrong, the words are in `words.ts`.
  Ruling: from the seventh island on a cloud has four snores and from the thirteenth three, since everybody who is aboard helps to wake it — eighteen times the same five would be long for a small child — if wrong, `snoresOf` in `snores.ts`.
  Ruling: the sea is small enough that two neighbouring islands are five seconds apart (rings of 130 and 245 m, not 150 and 290 as in the first sketch) — an empty sea is dull to fly over — if wrong, `RINGS` in `sea.ts`.
  Ruling: what is saved is kept in `progress.chapter`, not `progress.rescue` — the saving rules know a save from before the second island by a field called `rescue`.
- Task 1 (the cast): two hundred, counted by a test. `Passenger` carries a `species` where it is somebody of a friend's kind (Tansy and Teasel are ferrets) and not a `shape`; the drawing decides the rest by who it is.
- Task 2 (the sea, `createWorld`).
  Ruling: the sky ends 340 m from the middle, not 315 — she circles an outer island at 47 m while its cloud wakes, and must not meet the wind at the edge there — if wrong, `EDGE` in `sea.ts`.
- Task 3 (snores, little ones adrift, the rescue). All eighteen islands take a sure pilot 12 minutes, one who is half a second late 13, one with four keys 12.2, one who lets go again and again 15.4, and nobody at all 11.5.
  Ruling: which little ones hide, float in a row and so on was assigned anew island by island (`DRIFTING` in `adrift.ts`) so that no two neighbours are alike — if wrong, one table.
  Ruling: things are caught from 5.5 m, growing by 1.2 m for every second about the island after the second one, without a limit, where the plan had 3.4 m — with 3.4 a child half a second late needed twice as long — if wrong, `NEAR` and `RESCUE.grows`.
  Ruling: she turns at two fifths of her speed while her nose passes what the arrow points to, and with both hands off the pedals is brought to its height — or late children circle round it for ever — if wrong, `handsUpTo` and `handsTowards` in `pilot.ts`.
  Ruling: the number aboard goes up only by whole islands, as they are what is saved — if wrong, `aboardSoFar`.
  Ruling: nobody steers for two short moments at every island, a cloud waking and everybody together — each is over in less than six seconds — if wrong, `RESCUE.join`.
  Ruling: as soon as everybody of an island is together the picture is cut over to a ring of 60 m round it, so placed that her nose points to the next island when it is over — turning her towards it in flight took her over the island with the new cloud beside her — if wrong, `setsOut`.
- Task 4 (seats, the parade). Clouds are never nearer than 12.5 m to each other and 11.6 m to her in half an hour of flying by eight kinds of children, at 12 to 144 pictures a second.
  Ruling: rows of the arrow are 15.5 m apart and clouds 14.5 m, where the plan had about 13 — seats in rows by the friends' measured sizes make a deck 13 m wide — if wrong, `PARADE`.
  Ruling: the garden's four dragonflies fly beside their cloud and do not sit — if wrong, `flies` in `seats.ts`.
  Open: that a giraffe is given a giraffe's room is only held by the drawings, so its test comes with them (Task 9). Lola's six lambs were given seats with Task 6.
- Task 5 (points, stickers, the save). `Progress` has a page of its own for the chapter; 10,000 points and level 105 with everything there is; 206 stickers. A save without that page begins it anew, one from before the second island cannot have one, a photograph counts only with all eighteen home.
- Breaks for Tasks 1 to 5: 120 mistakes put in on purpose, 12 of them not noticed the first time; 11 have a test now, the last is the open one above.
- Task 6 (the party, the photograph): `partyPlaces.ts`, `photo.ts`, `party.ts`, `partyMoves.ts`, `partyCrowd.ts`. 218 are in the picture: the two hundred, Lola's six lambs, and the airfield's own seven friends and five gliders.
  Ruling: the party is the airfield itself with its friends at other places, the great cloud's steps to stand on and nothing to be found (`PARTY_WORLD`), not a world of its own — everything that knows the airfield's ground goes on working — if wrong, one file.
  Ruling: for the photograph they stand on the great cloud, which makes itself into eleven broad steps, the little ones in front — on level ground a picture of 218 shows the first two rows — if wrong, `LITTLE` and `BIG` in `photo.ts`.
  Ruling: it is taken by itself when nobody has touched anything for 45 seconds, and never while a child is busy with the others; Milo is fetched to the star after 12 seconds without a touch, or 36 in any case — nobody has to find out what to do in order to see the end — if wrong, `PARTY`.
  Ruling: a family whose shapes are not ready is waited for 20 seconds at the most; whoever comes later is on the second picture or, at the latest, back at the party — a slow phone does not keep the end from anybody — if wrong, `PARTY.waits`.
  Ruling: guests have no solid bodies; they make way for Milo and close up behind him — two hundred solid animals would be a maze to a small child — if wrong, `partyCrowd.ts`.
  Ruling: where everybody is follows from the state of the party alone and not from picture to picture; only the making way and the turning to him are carried on — it can be tested at any moment, and leaving the page and coming back changes nothing.
  122 mistakes put in on purpose, 11 of them not noticed the first time (one was no mistake, and was put in more strongly): all have a test now.
- Task 7 (the store): `chapter.ts`, `gameStore.ts`, `events.ts`, the veil in `GameUI.tsx`. The rules of both stages are moved on by `tickSea` and `tickParty`; a child is stopped at fourteen moments (menu, way home, page closed, everything begun anew) by the tests.
  Ruling: the plan's `tickChapter`, `leaveChapter` and `cheer` are `tickSea`/`tickParty` (the two take different hands), `takeOff("airfield")` and a press of the round button — fewer ways to do one thing — if wrong, three small functions.
  Ruling: the save says "Skylark Airfield" all through the chapter, and the menu always goes back there — whoever closes the page finds Milo on solid ground with every island that was fetched — if wrong, one goes on at the airfield and has to talk to Suki once more.
  Ruling: everything won in the chapter comes on one card, and not before everybody has hopped off at the party or twenty seconds have passed — a card would cover the flight and the landing — if wrong, `cardsWait`.
  Ruling: from the chapter the way back to the airfield is never closed, even if a grown-up has turned "Open every world now" off in the meantime — nobody is to be stuck — if wrong, one condition in `mayGo`.
  Ruling: once everybody is home the chapter's ticket leads to the party, and the flight is flown again with every cloud asleep and nobody aboard — it is the flight that is fun, not an empty sea — if wrong, `newFlight`.
  Ruling: whoever looks at a card or listens to a friend counts as being at the pads, so the photograph is never taken behind a card — if wrong, `tickParty` in the store.
- Task 8 (the words): `words.ts`, `dialogs.ts`. Every event of whole flights by four sorts of children, and of parties with and without a child at the pads, is run past the rules for words.
  Ruling: after her gliders are home Suki always speaks of the chapter, and her sign asks for Milo until the photograph is taken — it is the only way to learn that there is a last chapter besides the card and the ticket — if wrong, `npcMood`.
  Ruling: the flight is offered again at the party only after the photograph — nobody is to fly off before they are in the picture — if wrong, `partyScript`.
  Ruling: the landmark that sticks out of a cloud is a riddle ("Look, a giant snowman! Which island is this?") that nobody has to answer; the cloud tells as it wakes — if wrong, one line in `seaWords`.
  93 mistakes put in on purpose for both tasks, 7 of them not noticed the first time: all have a test now.
- Task 9 (everybody's shapes): `everybody.ts`, `families.ts`, `seaCrowd.ts`, `crowdMeshes.ts`. All 218, each in one piece with arms that lift and eyes that blink, in four steps of detail: 624,000 / 381,000 / 172,000 / 100,000 triangles, about 31 MB on the graphics card, one draw a family.
  Ruling: the list of islands is taken from `WORLD_IDS`, not from the worlds themselves — whoever needs only the names does not build nineteen islands — if wrong, one import.
  Ruling: the sizes in the rules are those of the real models, measured by a test; the giraffe's gap that was open since Task 4 is closed by it — if wrong, the test says who sits in whom.
  Ruling: no more than 170,000 triangles of animals in any picture; whoever is over it is drawn simpler, the furthest first — if wrong, `CROWD_DETAIL`.
  Ruling: friends stand on their own feet, without the lift their home gives them — on a cloud nobody has a pedestal — if wrong, one line in `lookOf`.
  Ruling: an island counts as together only when the last one has really landed, 1.1 s after the last hop — else somebody is still in the air as the plate says that all are there — if wrong, `RESCUE.settles`.
  Ruling: whoever is drawn simpler stays so for a tenth of the way more, and that alone keeps the picture still; the "spare room" there was first did nothing and is out — if wrong, one factor in `CrowdDetail`.
- Task 10 (the clouds): `clouds.ts`, `snoring.ts`, `cloudMeshes.ts`, `snoreMeshes.ts`, `palette.ts`.
  Ruling: the lid over an island is round at its rim in the rules as it is in the picture — else she flies through what one sees — if wrong, `lidHeight`.
  Ruling: a cloud is as big as its family and has a breath of its island's colour; faces are flat features on the puff in front, and they are never the only sign that somebody sleeps — if wrong, `TINTS`.
  Ruling: clouds have a bright material of their own, and the picture-book glass of Milo's helmet serves the snores as well, in other colours — if wrong, `bubbleMaterial`.
  Ruling: the great cloud wears a nightcap, and floats up and away before Milo with its face to him, instead of over his head — from below it was a grey ceiling that hid him on an upright phone — if wrong, `GREAT` in `snoring.ts`.
- Task 11 (the little islands): `islets.ts`, `isletLandmarks.ts`, `isletMeshes.ts`.
  Ruling: a landmark is the island's own model made bigger, or built in the island's own colours; the reef has an old brown ship with a look-out basket, the harbour a bright sailing ship — whoever has been there knows it at a look — if wrong, `isletLandmarks.ts`.
  Ruling: every little island is a mesh of its own instead of one batch — only those in sight are drawn, each with its own colours as its cloud lifts — if wrong, about ten more draw calls.
  Ruling: the ground she flies over in the rules is made of the very triangles that are drawn; race track and rails lie on it as ribbons — if wrong, `isletHeight`.
  Ruling: three tests are looser than the plan has them: a landmark reaches at least 0.7 of the rules' radius, no two outlines need differ by more than 0.35, and masts up to 1.8 m high may vanish from far off — the pictures are right, the first numbers were guesses — if wrong, three numbers in the tests.
- Task 12 (the sea in the game): `seaCamera.ts`, `seaShown.ts`, `seaPlane.ts`, `seaShadows.ts`, `seaSparkles.ts`, `chapterWork.ts`, `SeaScene.tsx`. 30 to 52 draw calls and 15,000 to 186,000 triangles, 2 to 6 seconds behind the veil on the machine it was built on.
  Ruling: at the last snore, when all are together and when the great cloud opens its eyes the picture cuts, and she is put where that is best seen from; anywhere else it glides, never faster than 125 degrees a second — a camera that swings round to a face makes one dizzy — if wrong, `comesPast` and `ELSEWHERE`.
  Ruling: a waking takes 1.5 s and the friends linger 1.4 s, about a second more an island than planned — the yawn was over before one had seen it — if wrong, `RESCUE`.
  Ruling: whoever is in a cup leans and loops with her; Buttercup is one piece with her wheels and cups — if wrong, her wheels do not turn in the air.
  Ruling: no shadow map at sea, but two draws of soft shadows — nothing out there would be worth a second pass over two hundred animals — if wrong, `shadows` in `SeaScene.tsx`.
  Ruling: the wide sea's water has patches of light and small crests instead of the islands' even glints, which were stripes from high up; no other island's water has changed — if wrong, one word in `looks.ts`.
  Ruling: what will be seen soonest is made first, a few milliseconds a frame; whatever cannot be made is left out and counts as done; islands and families stay until the chapter is left — the second flight begins at once, for about 10 MB — if wrong, `ChapterStock`.
  Ruling: she does not set out before there is enough to be seen, or six seconds are over — if wrong, `LONGEST_WAIT`.
  A real fault that the first flight with the best picture found: the twinkles round the stars broke where there are no stars at all. They have a test now (`twinkles.test.ts`).
  325 mistakes put in on purpose for Tasks 9 to 12, 44 of them not noticed the first time: five of these were code that did nothing and is gone, for the others there is a sharper test now.
- Task 13 (the party in the game): `partyMoves.ts`, `partyCrowd.ts`, `softLights.ts` among the rules; `greatSteps.ts`, `partyThings.ts`, `partyLights.ts`, `partyShown.ts`, `partyShadows.ts`, `partyGround.ts`, `partyFriends.ts`, `goldenStar.ts`, `miloInPhoto.ts`, `quinnsPhoto.ts`, `PartyScene.tsx` and the album (`state/album.ts`). 379,000 triangles and 88 draw calls with everybody in the photograph at high, 311,000 and 66 at low; 81 to 108 draw calls walking about.
  Ruling: Milo stands still and sees the whole party first, 2.4 s at least and 7 s at most — from behind him only the bare apron and the great cloud's steps were in the picture — if wrong, a child waits a moment before running off: `PARTY.arrives`.
  Ruling: the great cloud's steps are painted in a pale rainbow — empty white steps looked like a wall — if wrong, `STAIRS`.
  Ruling: the families that land in the first view come first, west and east by turns — the first to come landed out of sight — if wrong, `COMING`.
  Ruling: the camera behind Milo looks up a little at the party (0.22 instead of 0.4) — the great cloud's face and the lanterns were cut off — if wrong, `LOOKS_UP`.
  Ruling: everybody has a soft violet shadow at every quality instead of the sun's — two hundred animals drawn twice are too much for a phone — if wrong, `PartyShadows` and `castShadow` for the crowd.
  Ruling: the photograph was brought from 491,667 to 379,394 triangles at high: 105,000 for the crowd at the party (170,000 at sea), three shapes of puffs instead of two, a simple shape of the great cloud and only the faces turned from the sun for the shadows — the budget is 400,000 — if wrong, `CROWD_DETAIL`.
  Ruling: the airfield's own family is got ready second, and nobody has a shadow before they are drawn — they stand there from the first moment — if wrong, the order in `chapterWork.ts`.
  Ruling: after The End Milo leaps back with everybody else, to the flower on which he arrived, and the camera goes ahead of him in 2.1 s — he would stand before empty steps with the party at his back — if wrong, one stage to take out.
  Ruling: when everybody goes back, the last soft lights of the cheering fade before the next one opens — a new one could open in the same place and look the same — if wrong, `isTooSoon` in `softLights.ts`.
  A real fault that a planted mistake uncovered: one could look into the great cloud through thin cracks between its puffs (885 dots in 49 of 90 views). It is closed now, and a test looks at it from a hundred places (`src/test/openings.ts`).
  307 mistakes put in on purpose for Task 13, 72 of them not noticed the first time; there is a sharper test for each now, and one piece of needless code is gone.
