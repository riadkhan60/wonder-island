# Ledger: the new look

Design: `docs/superpowers/specs/2026-12-31-graphics-upgrade-design.md`. Base is 9bff1b7 (`main`, the finished polish), work on the
branch `graphics-upgrade`.

Setup: Ruling: the ten upgrades live on a branch and a page of their own, and nothing of them goes to `main` — asked for in so many words: the version everybody plays must not get any trouble from them first — if wrong, one merge.
Setup: Ruling: Low graphics stay exactly as they are — they are for phones that can only just keep up, and every upgrade costs something — if wrong, a phone on Low sees no difference between the two versions; one column in `graphics.ts`.
Setup: Ruling: the new look is on at first in this version, and one switch turns all of it off — whoever opens this page wants to see it — if wrong, one word in `save.ts`.

## The switches

Switches: Ruling: an upgrade writes its part into the shader a material has already, after what that shader does by itself, instead of every material getting a new shader — then "all off" is the very text from before, under the very name — if wrong, the ten parts move into the materials' own files.
Switches: Ruling: every shader of a kind is handed the uniforms of all the upgrades of its kind, also of those that are off — three keeps a material's shaders and takes an old one up again without asking, with the uniforms of the last one — if wrong, a switch turned back on would show nothing.
Switches: Ruling: eight lit materials are not dressed (the bed of the sea, the gems and the star, the storybook's paints, the clouds, soap bubbles, the falls, the sleds in their race), each with its reason in `dressed.test.ts` — they are see-through, or a picture in a book, or have a light of their own — if wrong, one word each.
Switches: Ruling: on Low the card shows the one switch and says that the new look begins with Medium, instead of hiding it — whoever looks for it finds out why nothing changes — if wrong, one condition in `NewLook.tsx`.
Switches: Ruling: `tools/play/steady.js` stops the page's own clock and hands it frames of 16 ms — a play that is to come out the same twice cannot go by how fast this machine draws — if wrong, nothing: it is a check, not the game.
Switches: checked: with everything off, ten seconds on foot in Rainbow Forest, in a kart in the Canyon Cup and swimming at Sparkle Reef came out the same as in the finished polish (9bff1b7) to the last of 3,338, 66,048 and 3,038 numbers on High, the race on Low as well; and of 129,600 dots of the picture at the end of each, none differs.

## What things are made of

Marks: Ruling: every corner that is painted in a colour with a name remembers what it is made of (`made`, four whole numbers, eight bytes), and the palettes say which colour is wood, bark, leaf or lamp, instead of a word at each of some nine hundred models — one place per island to read and to put right, and what is built later is covered by naming its colours — if wrong, one attribute to take out of `geometry.ts` again.
Marks: Ruling: the crowns of trees, and those with needles, are things of their own apart from single leaves — only a crown can grow leaves, and a lily pad must not — if wrong, two words in a list.
Marks: Ruling: animals, Milo and whoever rides in a batch carry no marks — fur, feathers and shells have the colours of boards and stones, and nobody may come out with a grain or shine like a lamp — if wrong, one word where they are built.
Marks: Ruling: where an island uses another island's colour for something else, it writes it in capitals, which is the same colour and stands for nothing — the islands share one list, so 57 colours would have meant something only once the other island had been visited, and the door frame of the moon rocket would have shone like a lit window — if wrong, a plain corner where a child would see none anyway; a test holds every palette to it.
Marks: Ruling: only what is a lamp, a lit window or a lantern is called a lamp, not what is merely yellow — the glow is to mean something — if wrong, one word in a palette.
Marks: Ruling: cacti, corals, toadstools, fruit, teapots, planes and toys stay made of nothing in particular — they are smooth by nature, and a pattern would only make them dirty — if wrong, one word in a palette.
Marks: Ruling: the cliff of the falls, the lawns in the lagoon, the tracks and their turntable are drawn as things and the rugs as paint, no longer with the material of the animals — the new look lights somebody up a little in the shade, and would have done it to a cliff — if wrong, one material; with all upgrades off nothing about them changes.
Marks: checked: all nineteen islands painted in one test colour for each thing and looked at in four places each; the castle, the rocks of six islands, the railway's walls and the moon's boulders had no marks at first, as their painters or joiners write their corners by hand.
Marks: checked: ten seconds on foot, in a kart and swimming are the same as in the finished polish to the last of 3,338, 66,160 and 3,038 numbers, and to the last of 129,600 dots at the end of each, though one of the two was made to load slowly; four islands get ready in the same time as before (snow 0.93 and 0.94 s, castle 1.37 and 1.33 s, city 1.60 and 1.74 s, canyon 0.98 and 0.95 s, the middle of six).

## What the upgrades share

Shared: Ruling: how much the new look may add is written down island by island (`upgrades/room.ts`), from the heaviest picture found of each, and shared out between rocks, grass, leaves and the mirror — a density that followed the picture would be seen to change as one turns round, and one number for all islands would be ruled by the funfair — if wrong, one table to measure again.
Shared: Ruling: the picture is taken out of the frame loop's hands only while the mirror or the light that spills over is on, both of which High has and Medium has not — with everything off, and on a phone, nothing about the drawing changes — if wrong, one condition in `Picture.tsx`.
Shared: Ruling: everything drawn for one picture is counted as one, the mirrored picture as well — a budget that left out half of the work would be worth nothing — if wrong, three lines.
Shared: Ruling: in the check of the play three's names for its things have a chance of their own, and what counts is the number of frames from when the island is there — names are made of chance too, so more things in the picture moved the sparks and the starting places, and a busy machine started a few frames late now and then — if wrong, nothing: it is a check, not the game.

## Slow devices

Slow devices: Ruling: where picture quality sets itself (Auto), a device that cannot keep up gives up the new look first, its full version and then its light one, and only then the level of pictures — the new look costs more to draw, so a phone that showed Medium before could otherwise have gone down to Low, and then the new version would have looked poorer on it than the original — if wrong, a slow computer goes through four steps instead of two.
Slow devices: Ruling: it takes two steps at once where there are fewer than half the frames there should be — every step takes seconds to prove itself — if wrong, a device may end one step lower than it had to for three visits, after which a higher step is tried again anyway.
Slow devices: Ruling: whoever chooses Low, Medium or High keeps it with all of the new look there is on that level, however slowly it runs, and the card says so where the game has taken the new look back by itself — somebody who wants to see the new look on a slow phone can, and nobody wonders where it has gone — if wrong, one sentence on the card.

## Putting it together

Putting together: Ruling: the ten were built side by side in five copies of the project, two in each, and joined one after the other as they were done, each as the commit it was made in — ten things in one copy would have been in each other's way for hours, and a mistake is found faster in one part than in ten — if wrong, nothing: the branch holds each of them by itself.
Putting together: Ruling: what haze there is, is told by the kind of fog that hangs in the scene: three's `Fog` is the game's own, its `FogExp2` stands for the new one — three makes a program for each kind by itself, water and glass included, so nothing has to be made anew by hand, and with the switch off not one letter of any shader is changed — if wrong, a define for every material that has fog.
Putting together: Ruling: what a shader is called by goes by the kind of thing it draws as well as by the switches — two kinds with the same switches on have different words in them, and would have shared one program — if wrong, nothing.
Putting together: Ruling: the leaves on a crown are added to a shader before the strokes of the brush, against the order of the list — the strokes leave a crown alone that has leaves painted on it, and have to see that — if wrong, one line in `patches.ts`.
Putting together: Ruling: the room of Turbo Canyon counts the full grid of the Canyon Cup (365,000 triangles) — the first list had been measured without it — if wrong, one number in `room.ts`.
Putting together: Ruling: the leaves of the gates of the lambs' pens on Breezy Peaks are drawn two at a time, in the old look as well — the glow takes three draw calls, and that island had none left for it (143 of 150, and eight spoken for); it asks for 140 now, so even its water can show the island — if wrong, two files to put back (`worlds/peaks/penGates.ts`, `LambMeadow.tsx`), and the island is gone from that water.
Putting together: checked: the pens from three places with all upgrades off, in the finished polish and here: of 691,200 dots five differ, by one or two of 255 shades, which is how a graphics chip rounds; all 984 views of the island measured again, at most 140 calls and 241,000 triangles.
Putting together: Ruling: the light that spills over reckons with three draw calls everywhere, whether or not a lamp is to be seen — a number that came and went with the lamps could pass the limit in a picture nobody has measured — if wrong, the mirror might have three more on a few islands, which it has no use for.
Putting together: Ruling: the seconds of work that Turbo Canyon does after it is opened are left as they are — they are the racers for the Canyon Cup being made simpler, which the original does just the same — if wrong, that work is to be cut finer in both versions.
