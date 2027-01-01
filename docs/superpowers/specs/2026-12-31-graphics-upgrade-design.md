# The new look: ten graphics upgrades, each with its own switch

The request: ten upgrades from a list of the family's own ("10 graphics upgrade prompts for any game"), after the polish, as
**another version**: on the branch `graphics-upgrade` and on a page of its own. `main` and the page that everybody plays stay
as they are until somebody who has tried both says otherwise.

## What must not change

- How Milo moves, what stops him, where anything stands, what the games ask and count, the camera, the buttons, the sounds.
  Graphics code may read the state of the game and never writes to it, and it never takes a number from the game's own dice.
- Milo, his friends, stars, gems and everything a game is played with stay at least as easy to see as they are.
- The soft, clean toy look. Nothing gets photographs, dirt or sharp glitter.
- Nothing flashes, nothing is sudden, nothing falls on anyone.
- With every upgrade off, the game draws exactly what it drew before: the same shaders, letter for letter, the same shapes and
  the same number of calls. (One thing is drawn in fewer calls: the gates of the lambs' pens on Breezy Peaks, whose two leaves
  were two things each. The picture is the same.)

## Sizes to go by

Milo is 1.7 m tall with his ears: `P`. On foot a child looks for things up to 30 m ahead, in a race up to 70 m: `R`. The eye is
5.4 m above his feet and 8.7 m behind him as it stands at first, and between 6 and 15 m from him wherever a child turns it.

## The switches

`src/game/config/graphics.ts` holds the ten names, what each of them does on each level of picture quality, and the words for
the settings. The names are those of the list, so that it can be followed:

| # | Name | On screen | Low | Medium | High |
|---|---|---|---|---|---|
| 1 | `displacement` | Bumpy rocks | as before | boulders, crags and cliffs with an uneven outline | more corners, and so a finer outline |
| 2 | `scannedTextures` | Painted surfaces | as before | brush strokes on what is built, read once | strokes in rock, moss and treetops too, read from three sides |
| 3 | `alphaFoliage` | Leafy trees | as before | leaves on the trees nearest to Milo | on more trees, more leaves, leafy shadows |
| 4 | `instancing` | Grass | as before | some short grass round Milo | thick short grass, further out |
| 5 | `softShadows` | Soft shadows | as before | a soft shade at everybody's feet, a little light in the shade | and edges that get softer the higher up a thing is |
| 6 | `subsurface` | Sunlit leaves | as before | sunlight through leaves, petals and cloth | the same |
| 7 | `planarReflection` | Mirror water | as before | the sky and the sun in the water | and the island, mirrored at half its size |
| 8 | `animatedNormals` | Ripples | as before | small waves in the light on the water | and in the mirror |
| 9 | `volumetricFog` | Soft haze | as before | a thin haze over the ground | that drifts, and is warm towards the sun |
| 10 | `emissiveBloom` | Glow | as before | a soft light round what shines | light that spills over, worked out from the picture |

Low is for weak phones: it stays exactly as it is, on purpose. Settings hold one switch for the new look as a whole and, folded
up under it, the ten. Both can be used in the middle of a game, and the picture changes at once.

### Fit, adapt or skip

- **Fits as it is:** 5, 6, 8.
- **Fits with changes:** 1 (only what stands still and is made of stone or bark: the ground's own corners carry Milo's feet and
  stay), 3 (the old crown stays inside, a little smaller, so that a tree is as full from far off as it was), 4 (nearly everything
  that stands about more than twenty times is drawn in one call already, so the switch stands for what that makes room for:
  grass), 7 (one plane holds all water there is, so one mirrored picture is enough; on Medium only the sky is mirrored, as a sum
  and not as a picture), 9 (worked out for each pixel in one sum along the way of the eye, not in 40 steps: that needs no picture
  of the depth and works for water and glass as well), 10 (the tones stay where they are worked out now, since every colour of the
  game was chosen for them; what shines says so in the fourth channel of the picture, and only that spills over).
- **Not as written:** 2. Photographs of real bark and stone do not go with a toy world, and the list itself says so for cartoon
  games: hand-painted strokes instead, made in code.

## How it hooks in

- `src/game/config/graphics.ts`: plain data and rules, tested without a browser. `strengthsOf(level, setting)` says for each of
  the ten how strong it is: 0 off, 1 the light version, 2 the full one.
- `src/game/state/save.ts`: the setting is `graphics: { newLook: boolean; off: Upgrade[] }`, on at first.
- `src/components/canvas/lib/look.ts`: the look the shaders are made with. `dress(material, kind, program, base)` gives a material
  its shader (`base`, as before) and after it what the upgrades that are on add to this kind. `takeLook(strengths)` changes the
  look: every material that was ever used makes its shader anew. Pieces of three's own shaders (its `ShaderChunk`) that an upgrade
  writes anew for everything there is, such as the haze, are changed in there as well and nowhere else.
- `src/components/canvas/lib/useUpgrades.ts`: `useUpgrades()` for components, like `useQuality()`.
- `src/components/canvas/upgrades/`: one file, or a few, for each upgrade. `patches.ts` lists what they add to shaders, in order.
  `marks.ts` tells a shader what it is drawing, `room.ts` says how much each island has left for what is added, and
  `Picture.tsx` draws the picture in steps while something has to be drawn beside it.
- What a thing is made of is remembered by its corners: whatever is painted in a colour that a palette calls a plank, a leaf or a
  lamp carries that along (the attribute `made`; `lib/surfaces.ts` holds the list, and each palette tells its colours at its end).
  So the shaders can give wood its grain and let the sun through a leaf, and `<Instanced>` can grow leaves on a crown, without any
  of the models having to say what they are. Animals are left out: brown fur is not wood.

What an upgrade needs is made when it is switched on and given back when it is switched off.

## What it may cost

At most 150 draw calls and 400,000 triangles in any picture on High at 1280×720, the mirrored picture counted as well. No frame
held up for more than a few milliseconds by what is got ready. Low draws what it drew, and holds 0.3 to 1.1 MB more in memory on
an island and 2.7 MB at the last party, where everybody is (the marks of what things are made of). On Medium a picture may take
up to a third longer than before in the test browser, which has no graphics chip and so overstates everything that is done for
each pixel; on High about twice as long, and up to two and a half times where much is mirrored. That browser also reads a shadow
picture of 16 bits slowly, which a chip does by itself and which costs it about 13 in a hundred on top. If it takes longer, the
haze is turned down first, then the mirror, then the shadows.

The first goal for Medium was a fifth. What was dear was made cheaper until nothing more could be saved without taking something
out of the picture (the ledger says what), and that left a tenth in Turbo Canyon, a quarter in Maple Meadow and Puffin Harbour,
and a third among the trees of Rainbow Forest and at Storybook Castle. What keeps a phone smooth is that with picture quality on
Auto a device that cannot keep up gives up the new look first, before anything else.

## How each one is checked

1. Tests first, for everything that can be tested without a picture; then breaks made on purpose, each of which a test must catch.
2. Pictures before and after at the same places, looked at: on foot in Rainbow Forest, at the start of the race in Turbo Canyon,
   and by the water in Puffin Harbour; and wherever the upgrade shows most. At 1280×720, and at 844×390 and 390×844 on Medium.
3. `tools/play/scenarios/same-play.js`: ten seconds of the same presses with the same dice and a clock that ticks evenly, on foot,
   in a kart and swimming. Milo's place, the stars and all else the game counts must be the same to the last digit with every
   upgrade off and with it on.
4. The time for one picture, the draw calls and the triangles on all three levels, against the version without it.

At the end all ten together, the whole suite, the long plays, fresh readers, and a page of its own to try.
