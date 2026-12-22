# Dewdrop Garden Implementation Plan

**Goal:** Add Dewdrop Garden (`garden`), world 15 of Wonder Island: a garden from a bug's height,
a dragonfly flown freely in three dimensions, and six games about equal groups, doubles, symmetry,
fair shares and rhythm.

**Architecture:** The same split as every world. Rules are pure, tested modules in `src/game`; they
join the action-game hub in `src/game/logic/activities.ts`. The drawing is in
`src/components/canvas/worlds/garden/`, following Builder's Town file by file. The touch controls
are the garden's own component, hooked into the overlay by one line each.

**Spec:** `docs/superpowers/specs/2026-12-22-dewdrop-garden-design.md`
**Ledger:** `docs/superpowers/ledgers/2026-12-22-dewdrop-garden.md`

## Global constraints

- `CLAUDE.md` and `docs/builders/BRIEF.md` hold throughout: child safety, originality, phones,
  no new dependencies, only our entries in shared files, after the town's, in one block.
- Test first; then deliberate breaks with `tools/breaks/break.py`; then look at it in the game.
- Before each commit: every test passes, eslint is clean, exactly the base's type errors remain.
- Fixed values: 180 stars to open; 20 stars, 8 gems, 7 friends, 5 buglets, 6 games of 3 rounds,
  6 job spots, 8 chimes. Whole island on this branch: 13 worlds, 6005 XP, 68 levels, 63 friends.
  Levels 63 to 68 at 5485, 5585, 5690, 5790, 5895 and 6000 XP.
- Drawing: at most about 150 calls and 400,000 triangles on high at 1280×720.

## Review focus

1. Hopping off Shimmer in any place at all: Milo ends on ground, a pad or a pot he can walk from,
   never in deep water or inside something solid.
2. Mashing buttons while something is still moving: ignored, never queued.
3. Leaving a game half way, or losing the window: the round starts afresh, nothing earned is lost.
4. A save from before the garden: it loads, and the garden's page is new and empty.
5. A child who never presses a key in Beat and Rest, or only ever the same one in any game: help
   comes, and the game can still be left.

## The world at a glance

| id | name | species | role |
|---|---|---|---|
| `lacey` | Lacey the Ladybird | `ladybird` | mission host; five buglets |
| `darcy` | Darcy the Dragonfly | `dragonfly` | Pond Laps (`skimming`) |
| `anton` | Anton the Ant | `ant` | Seed Rows (`planting`) |
| `ember` | Ember the Firefly | `firefly` | Double Dew (`doubling`) |
| `bert` | Bert the Beetle | `beetle` | Matching Wings (`mirroring`) |
| `barnaby` | Barnaby the Bee | `bee` | Petal Cake (`slicing`) |
| `griff` | Griff the Grasshopper | `grasshopper` | Beat and Rest (`drumming`) |

Buglets (`buglet`): `fleck`, `freckle`, `smudge`, `pippin`, `polka`. Job `"prop"`, places
`garden-seedling-1…6`. Chimes `"toadstools"`, `garden-toadstool-1…8`. Bouncer: a giant dewdrop.
Home: a teapot. Vehicle: Shimmer. Flyers in the race: Glint, Twizzle, Sunbeam.

```
                     N
   shady wood           far bank
 Ember        ( the  pond )            Griff (over the silk bridge)
              ( lily pads )~~~ stream ~~~> sea
 toadstools   Darcy                 fallen apple
        Lacey   |  paving stones    Barnaby, tall flowers
 vegetable patch|                   flowerpot village (Bert)
 (Anton)        |                   watering can
       landing leaf  signpost  balloon
              teapot   spawn (0, 60)
                     S
```

## File map

| New | What it holds |
|---|---|
| `src/game/world/garden/{config,sites,terrain,layout,scenery,index}.ts` | the world's data |
| `src/game/logic/dragonflyFlight.ts` | how Shimmer flies, hovers, brushes, sets down, comes to Milo |
| `src/game/logic/pondLaps.ts` | Pond Laps |
| `src/game/logic/seedRows.ts` | Seed Rows |
| `src/game/logic/doubleDew.ts` | Double Dew |
| `src/game/logic/matchingWings.ts` | Matching Wings |
| `src/game/logic/petalCake.ts` | Petal Cake |
| `src/game/logic/beatAndRest.ts` | Beat and Rest |
| `src/components/canvas/worlds/garden/**` | palette, landmarks, stems, Shimmer, game pieces, view |
| `src/components/ui/play/Garden*.tsx`, `gardenPad.ts` | flying controls and the games' buttons |
| `tools/play/scenarios/garden-*.js` | play-throughs |

Shared files get one block each: `world/{types,worlds,clearance}.ts`, `logic/{activities,
actionInput, actionWords, minigames, dialogs, narration, celebrations, progression, vehicles}.ts`,
`config/about.ts`, `state/{gameStore,runtime}.ts`, `audio/{audio,director}.ts`, `test/places.ts`;
in the scene `characters/friendParts.ts`, `world/{Jobs,jobModels,chimeModels}`, `worlds/index.ts`,
`lib/palette.ts`; in the interface `Faces`, `Stickers`, `Toasts`, `StickerBook`,
`MinigameOverlay`, `ActivityOverlay`, `actionPad`, `playButton`; `scripts/generate-sounds.mjs`.

## Tasks

Each ends with its tests passing, breaks tried, a line in the ledger, a commit and a push.

### Phase A: rules and data

1. **The land** (`config`, `sites`, `terrain`). Tests first: level under every place of a game;
   the pond is too deep to wade but shallow under the pads' line; the coast is outside every place;
   slopes Milo can walk; the same everywhere at every call. Gives `terrainHeight`, `coastRadius`,
   `pathDistance` and the sites.
2. **What stands on it** (`layout`, `scenery`). Tests first: counts, ids, spacing from the spawn,
   every star not marked for flying reached on foot, every landing place standable, pads one hop
   apart, no scenery in a clear zone, stems leave gaps wide enough to fly. Gives `STARS`,
   `LANDING_LEAVES`, `STEMS` (rounds with a bottom and a top) and `getScenery`.
3. **Flying Shimmer** (`dragonflyFlight`). Tests first: rises, sinks, turns, slows to a hover and
   levels when let go; never below the surface, above the ceiling or past the edge; turned back
   softly; pushed out of every stem and never stuck in one; `setDown` is standable from a grid of
   places over the whole island; comes to the leaf nearest Milo.
4. to 9. **The six games**, one task each, in the order skimming, planting, doubling, mirroring,
   slicing, drumming. Tests first: each round's asks, a press while something moves is ignored,
   a try that is not it changes nothing earned, help after two or three tries, every ask can be
   answered, long gaps between frames are harmless, `done` always follows the last cheer.
10. **The world joins the island** (types, registry, progression, levels, dialogs, narration,
    minigames, celebrations, hub, words, store). Tests first: the shared counts, an old save, each
    game started, left and finished through the store, on and off Shimmer through the store.

### Phase B: drawing

11. Palette and look: morning sky, light, water, ground colours; every colour readable.
12. Landmarks: teapot, leaf house and nest, pots, watering can, apple, stones, patch, silk bridge,
    dewdrop, leaves and pads, merged into few meshes, with solids that match what is drawn.
13. Stems, blades, reeds, toadstools and dewdrops, instanced, simpler far away.
14. Seven friends, the buglets, the seedlings, the toadstool chimes.
15. Shimmer: model, wings through refs, Milo on her back, the camera behind them.
16. to 18. The games' pieces: rings and flyers; patch and leaves; butterfly, cake and drum.
19. The world's view, joined to `WORLD_VIEWS`; draw cost measured from the worst places.

### Phase C: interface

20. Flying by keyboard and by two thumbs; hop on and hop off buttons.
21. The games' pads, cards, tallies and answers, at the four sizes.
22. Faces, stickers, badges, toasts, sticker book, overlay, the balloon's ticket.

### Phase D: sound

23. The garden's tune, wings, drops, planting, slicing, the drum and the band; all soft.

### Phase E: finish

24. Play everything through at the four sizes, keyboard and touch; put right what is seen.
25. Merge `main`, every check again, measure again, handover, last message.
