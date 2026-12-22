# Builder's Town Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Builder's Town, world 12 of Wonder Island: a building site with a digger to drive, six machine
games hosted by six new friends, Bea the beaver's mission, and its seven friends racing in the Canyon Cup.

**Architecture:** Same split as every world. The rules live in `src/game` as pure, tested modules (world data,
one module per game, a per-world vehicle table), and join the existing action-game hub in
`src/game/logic/activities.ts`. The drawing lives in `src/components/canvas/worlds/town/`, following Turbo
Canyon file by file. The on-screen controls extend `src/components/ui/play/actionPad.ts`. Sounds are
synthesized offline by `scripts/generate-sounds.mjs`.

**Tech Stack:** Next.js 16, TypeScript, React Three Fiber 9, drei, Rapier, Zustand, Howler, Tailwind 4,
vitest 5, Playwright (pre-installed) for checks in the running game.

**Spec:** `docs/superpowers/specs/2026-12-19-builders-town-design.md`

## Global Constraints

- Child safety, from the original brief: "No violence or deaths. No stressful countdowns. No advertisements or
  in-app purchases. No personal data collection. Unlimited attempts at every puzzle." Also, as in every world:
  no visible timers, nothing a child has done is ever lost, never trap the player, never say a child is
  wrong (name what happened and what to try next), soft bumps only, nothing topples as a failure, soft
  machine sounds with nothing sudden or loud.
- Performance, from the brief: "Optimize for mid-range Android phones. Reuse geometry and materials. Use
  instanced meshes where appropriate. Compress 3D assets and textures. Provide adjustable graphics quality."
  Crane Stack uses no physics bodies: blocks snap and wobble by script.
- `src/game` never imports `src/components`. No regex `s` flag. No conditional hooks. React Compiler lint:
  never mutate a hook's return value; use `useRef`.
- Comments in plain descriptive language. No Prettier. README lines wrap at about 100 characters.
- Test-first for every rule and every tested helper: red, then green, then deliberate breaks.
- This project is **not a git repository**; do not create one. There are no commits: each task ends at a
  checkpoint (its tests green, lint clean on the touched files).
- Commands start with `cd /home/user/wonder-island &&`. `sleep` is blocked.
- Fixed values: world id `"town"`, name "Builder's Town", `unlockStars: 135`; 20 stars, 8 gems, 7 friends,
  5 kits, 6 games of 3 rounds, 6 job spots, 8 chimes; Cup grid of 64 slots (63 karts); levels 57–62, island
  XP 5380.
- Never claim real children tested the game. Never put a model identifier in any file.

## Review Focus

1. A child mashing a machine's buttons while the hook, beam, barrel or water is still moving: the press is
   ignored, never queued. (Tests in Tasks 4–9: "ignores presses while … is moving".)
2. A key held down on a keyboard: one press, not a stream of them from key repeat. (Task 10:
   `pressesFor` "makes one press of a key held down".)
3. A child who leaves a town game halfway and comes back: the round starts fresh, and nothing earned is
   lost. (Task 10: store test "starts a town game again from the beginning of the same round after leaving".)
4. A save from before Builder's Town: it loads, and the town's page is new and empty. (Task 12:
   "saves from before Builder's Town".)
5. Driving the digger at the stream, the pond or the sea: it stops at deep water like the kart; Milo is never
   stranded and can always hop out onto dry ground. (Task 3: "stops the digger at the pond's deep water and
   sets Milo down on the bank".)

---

## The world at a glance (decisions every task relies on)

**Friends** (`NpcId` / name / `Species`):

| id | name | species | role |
|---|---|---|---|
| `bea` | Bea the Beaver | `beaver` | mission host; five kits |
| `digby` | Digby the Badger | `badger` | Digger Dig (`digging`) |
| `nell` | Nell the Pelican | `pelican` | Crane Stack (`stacking`) |
| `hazel` | Hazel the Woodpecker | `woodpecker` | Bridge Builder (`bridging`) |
| `mabel` | Mabel the Pig | `pig` | Weighbridge (`weighing`) |
| `sprout` | Sprout the Hamster | `hamster` | Ramp Roll (`rolling`) |
| `wilf` | Wilf the Mole | `mole` | Pipe Tunnels (`piping`) |

Kits (`LittleKind` `"beaverkit"`): Birch, Willow, Rowan, Alder, Acorn (ids `birch`, `willow`, `rowan`,
`alder`, `acorn`). Job: `JobKind` `"paint"`, six doors of half-built houses (`town-door-1…6`). Chimes:
`chimeWord` `"pipes"`, eight pipe tops sunk level with the ground (`town-pipe-1…8`). Bouncer: a big bouncy
cushion. Home: the site hut. Vehicle: the digger, which drives by the kart's rules at `gear: 0.6`.

**Map sketch** (x east, z south; Milo starts in the south facing north). Island radius 84 (`size: 220`,
`segments: 192`), mostly level at `BASE_HEIGHT` 1.6 with one sand hill at the quarry (top between 6 and 10).

```
                       N
        Bea's pond + lodge ~~ stream ~~> sea (NE)
   music corner           footbridge   road bridge
 Quarry (Digger Dig)    Town square + fountain     Building plot + tower crane
   sand hill            (Pipe Tunnels)             (Crane Stack)
 W                                                         New road with 3 ditches   E
 Ramp Roll run          houses with doors to paint (Bridge Builder)
                Digger shed + bay      Weighbridge yard
                  site hut · signpost · balloon
                       spawn (0, 60)
                       S
```

**Games** (all three rounds each; every one always finishes, `activityOutcome` "passed"):

- **Digger Dig** (`digging`): drive the digger between a sand pile and a truck; Scoop fills the bucket at the
  pile and tips it into the truck. Three trucks a round. Round 1 asks 1–3 scoops, round 2 asks 4–6 (the truck
  shows that many boxes), round 3 fills a ten-box truck that already holds 2–6 (count on to ten). A truck
  leaves the moment it is full, so it can never be overfilled.
- **Crane Stack** (`stacking`): the hook moves along stops over a yard of blocks and a build pad. Left/Right
  swing one stop, Lower picks up or puts down. A picture shows the build: round 1 one tower of 3, round 2
  towers of 2 and 3, round 3 a little house of 7 (2, 3, 2, roof only on top). A block that isn't the one in
  the picture at that spot is carried back to the yard. Blocks wobble, never fall.
- **Bridge Builder** (`bridging`): drive along the new road; three ditches cross it. At each ditch the digger
  stops at the edge, Hazel measures it, and the child taps one of three planks. Round 1: widths 2–4 with
  numbers on the planks; round 2: widths 4–7, planks marked only with notches; round 3: widths 6–9, two
  planks a ditch (measure what is left after the first). Then drive across to the next ditch.
- **Weighbridge** (`weighing`): a big balance with Mabel's load on one plate and a little truck on the other.
  Up loads a small brick into the truck, Down takes one out; the heavier side goes down. Round 1: 1–5 bricks on Mabel's side; round 2: a sack weighing 4–8; round 3:
  2–4 big blocks, each worth two bricks. Three loads a round.
- **Ramp Roll** (`rolling`): Up/Down set the ramp's notch, Let go rolls the barrel; each notch rolls one step
  further. Three targets a round. Round 1: 3 notches with distance marks painted on the ground; round 2:
  5 notches with marks; round 3: 5 notches, no marks.
- **Pipe Tunnels** (`piping`): tap a pipe to turn it a quarter turn (or move a cursor with the arrows and
  press Turn); water runs as far as the pipes join, and the fountain sprays when tap and fountain are joined.
  Boards: 3×2 (three boards), 3×3 (three), 4×4 (two).

**Help, the same in every game:** a `glow` event lights the next thing to do after 2 slips or a quiet spell
(25–40 s, set per game); after a hit, slips and the quiet clock start again. Events are named as in the
canyon: `ask`, `right`-like hits, `slip`, `glow`, `finish`, `done` with `passed: true`; `nudge` is a gentle
"not here" with a reason.

## File map

Create:
- `src/game/world/town/{config,terrain,sites,layout,scenery,index}.ts` and tests `terrain.test.ts`,
  `layout.test.ts`, `reach.test.ts`, `scenery.test.ts`.
- `src/game/logic/{vehicles,townSite,diggerDig,craneStack,bridgeBuilder,weighbridge,rampRoll,pipeTunnels}.ts`,
  each with a `.test.ts`.
- `src/components/canvas/worlds/town/`: `index.tsx`, `look.ts`, `palette.ts`, `roads.ts`, `Roadway.tsx`,
  `models.ts`, `placing.ts`, `Decor.tsx`, `landmarks.ts`, `solids.ts`, `Props.tsx`, `digger.ts`,
  `pieces.ts`, `playKit.ts`, `BuildingGames.tsx`, `GamePieces.tsx`, `DigPieces.tsx`, `CranePieces.tsx`,
  `BridgePieces.tsx`, `ScalePieces.tsx`, `RampPieces.tsx`, `PipePieces.tsx`, `townView.ts`; tests for every
  `.ts` except `townView.ts`.

Modify (each named again in its task): `src/game/world/{types,worlds,clearance}.ts`, `src/test/places.ts`,
`src/game/logic/{activities,minigames,actionWords,actionInput,dialogs,narration,celebrations,progression,
freeDrive}.ts`, `src/game/world/canyon/circuit.ts`, `src/game/state/gameStore.ts`,
`src/game/config/about.ts`, `src/game/audio/{audio,director}.ts`, `scripts/generate-sounds.mjs`,
`src/components/canvas/{characters/friendParts.ts,lib/palette.ts,world/chimeModels.ts,world/jobModels.ts,
world/Jobs.tsx,worlds/index.ts,worlds/canyon/palette.ts,worlds/canyon/field.ts,worlds/canyon/RaceKarts.tsx}`,
`src/components/ui/{play/actionPad.ts,play/ActivityOverlay.tsx,play/Steering.tsx,play/Toasts.tsx,
play/playButton.ts,play/MinigameOverlay.tsx,art/Faces.tsx,art/Stickers.tsx,screens/StickerBook.tsx,
kit/Icon.tsx}`, `src/styles/{hud,sheets}.css`, `README.md`, and the tests that pin counts (listed in Tasks 2,
10, 12 and 13).

**Type-check gate.** Adding the new unions makes TypeScript ask for entries in records filled by later tasks.
Run `pnpm test` (vitest, no type check) at every checkpoint; run `tsc` at the end of each phase, when it must
be clean: Phase A leaves exactly the records of Phases B–D missing (`builders`, `littleBuilders`, `FRIENDS`
lookups, `FRIEND_SIGNS`, `MUSIC_BOX_COLOURS`, `KART_TEAMS`, `JOB_SOLIDS`, `BUILDERS` (jobs), `JOB_LOOKS`,
`WORLD_VIEWS`, `FACES`, sticker tables, `JOB_MAP`, `JOB_COUNTS`, `JOB_BUTTONS`, `WAY_BACK`, `padKind`,
`keyHints`, `GREETINGS`, `PEEPS`, `JOB_SOUNDS`, `TUNES`, `answersCall`, `SFX_LEVELS`, `MUSIC_LOOPS`);
Phase B clears the canvas ones, Phase C the interface ones, Phase D the rest.

Commands used below:
- One test file: `cd /home/user/wonder-island && npx vitest run <path>`
- Lint: `cd /home/user/wonder-island && pnpm lint`
- Types: `cd /home/user/wonder-island && npx tsc --noEmit -p .`
- Whole suite: `cd /home/user/wonder-island && npx vitest run --maxWorkers=3`

---

## Phase A — Rules and data (`src/game`)

### Task 1: The town's types, measurements, ground and sites

**Files:**
- Modify: `src/game/world/types.ts`
- Create: `src/game/world/town/config.ts`, `terrain.ts`, `sites.ts`, `terrain.test.ts`

**Interfaces:**
- Produces in `types.ts`: `WorldId` gains `"town"` (and `WORLD_IDS` ends `…, "canyon", "town"`); `NpcId` gains
  `bea | digby | nell | hazel | mabel | sprout | wilf`; `Species` gains `beaver | badger | pelican | woodpecker
  | pig | hamster | mole`; `LittleKind` gains `"beaverkit"`; `JobKind`/`JOB_KINDS` gain `"paint"`; the
  `chimeWord` union gains `"pipes"`; new
  `export type BuildingGameId = "digging" | "stacking" | "bridging" | "weighing" | "rolling" | "piping";`,
  `export const BUILDING_GAMES: readonly BuildingGameId[]` (that order),
  `export const DIGGER_GAMES: readonly BuildingGameId[] = ["digging", "bridging"];`,
  `export function isBuildingGame(id: PuzzleId): id is BuildingGameId`,
  `export function isDiggerGame(id: PuzzleId): boolean`; `ActionGameId = PeaksGameId | DrivingGameId |
  BuildingGameId`; `ACTION_GAMES` ends `...DRIVING_GAMES, ...BUILDING_GAMES`.
- Produces in `town/config.ts`: `WORLD = { size: 220, segments: 192, seaLevel: 0, islandRadius: 84,
  deepWaterLimit: -0.75, seed: 20261219 } as const satisfies WorldConfig`.
- Produces in `town/terrain.ts`: `BASE_HEIGHT = 1.6`, `terrainHeight(x, z)`, `pathDistance(x, z)`,
  `coastRadius(angle)`, `terrainSlopeDegrees(x, z, eps = 0.5)`,
  `drivingSurface(x, z): DriveSurface` ("road" on streets, squares and game grounds; "water" in the pond,
  stream and sea; "sand" elsewhere).
- Produces in `town/sites.ts` (plain data, no terrain): `SPAWN = { x: 0, z: 60, yaw: Math.PI }`,
  `DIGGER_BAY {x,z,yaw}`, `STREETS` (polylines `readonly Point2[][]` with `halfWidth`), `SQUARE`, `QUARRY`
  (`pile`, `truck`, `hill {x,z,radius,height}`), `CRANE_PLOT` (`base`, `yard` and `pad` lines), `NEW_ROAD`
  (`{ x, z, yaw, length, halfWidth, ditches: readonly number[] }`, three ditch positions along it, at least
  14 apart), `SCALE_YARD`, `RAMP_RUN` (`{ x, z, yaw, foot }`), `PIPE_YARD` (`{ x, z, cell: 1.6 }`), `POND`,
  `STREAM` (polyline to the sea), `LODGE`, `HOUSE_PLOTS` (six), `PAVED`, `LEVEL_DISCS`, `FRIEND_SPOTS`.

- [ ] **Step 1: Write the failing terrain tests** in `town/terrain.test.ts`, mirroring
  `canyon/terrain.test.ts`: "is the same height at a point however often it is asked"; "is level under the
  streets, the square and every game's ground" (`terrainHeight ≈ BASE_HEIGHT` at sampled points of each
  site); "heaps up the sand hill at the quarry" (top between 6 and 10, steepest under 36°); "carves Bea's
  pond and the stream down to the sea" (below `deepWaterLimit` in the middle, dry 2 units past each bank);
  "is an island: dry at the start and under the sea all round its edge" (coast between R−6 and R+18);
  "is road on the streets and every game's ground, water in the pond, the stream and the sea, and sand
  elsewhere"; "measures how far a spot is from the nearest street".
- [ ] **Step 2: Run** `npx vitest run src/game/world/town/terrain.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Write `types.ts` additions, `config.ts`, `sites.ts`, `terrain.ts`** following
  `canyon/terrain.ts` (one-point memo, level discs and rects blended to `BASE_HEIGHT`, gentle ripple
  0.03–0.25 elsewhere).
- [ ] **Step 4: Run the test** — expect PASS.
- [ ] **Step 5: Checkpoint:** `pnpm lint` clean on the new files.

### Task 2: The town's layout, scenery and registration, with every shared world test

**Files:**
- Create: `src/game/world/town/layout.ts`, `scenery.ts`, `index.ts`, `layout.test.ts`, `reach.test.ts`,
  `scenery.test.ts`
- Modify: `src/game/world/worlds.ts`, `src/game/world/clearance.ts` (`townSolids()`, `townCrowns()` and a
  case in `solids()`/`crowns()`), `src/test/places.ts` (`LAYOUTS`), `src/game/world/worlds.test.ts`,
  `jobs.test.ts`, `music.test.ts`

**Interfaces:**
- Consumes: Task 1's sites and terrain.
- Produces in `layout.ts`: `STARS` (20, ids `town-star-*`), `NPCS` (the seven friends; each game host at its
  site with a level stage), `KITS` (5, `LittleOneSpec`), `KIT_PLACES` (5 beds in the lodge), `LODGE`,
  `GEMS` (8), `DOORS: readonly JobSpotSpec[]` (6, `town-door-1…6`), `CHIMES` (8, `town-pipe-1…8`),
  `PIPE_ARC {x,z,radius}`, `MUSIC_BOX`, `BRIDGES` (the footbridge and the road bridge over the stream),
  `STEPS` (scaffolding, at least 3, each rise under 1.266), `CUSHIONS: readonly BouncerSpec[]` (at least 1),
  `HOME` (site hut), `SIGNPOST`, `BALLOON`, landmark specs `HOUSES`, `DIGGER_SHED`, `CRANE`, `SCALE`,
  `RAMP`, `FOUNTAIN`, `SHEDS`; functions `propHeight`, `supportHeight`, `buildClearZones(): ClearZone[]`.
- Produces in `scenery.ts`: `getScenery(): TownScenery` = `{ trees, bushes, rocks, cones, pallets, bricks,
  pipes, tufts }`, each item `{ x, y, z, yaw, scale }` plus its own fields, seeded from `WORLD.seed`.
- Produces in `index.ts`: `TOWN: WorldDef` with `id: "town"`, `name: "Builder's Town"`, `unlockStars: 135`,
  `ground: "grass"`, `mission: { host: "bea", kind: "beaverkit", littleOnes: KITS, beds: KIT_PLACES }`,
  `puzzles: BUILDING_GAMES`, `hunt: { kind: "gem", items: GEMS }`, `job: { kind: "paint", spots: DOORS }`,
  `chimes: CHIMES`, `chimeWord: "pipes"`, `bouncers: CUSHIONS`, `menuFocus` over the square.

- [ ] **Step 1: Extend the shared tests first.** In `worlds.test.ts`: `SIZES.town = { stars: 20, friends:
  7, littleOnes: 5, gems: 8, highest: 12 }`; the unlock list `toHaveLength(12)` with 135 last; "Builder's
  Town" in the names by index; reword "makes the eleventh world the widest of all…" to "makes the eleventh
  world the widest of all, and gives the eleventh and twelfth six games and seven friends each" (town
  `islandRadius < 96`; every other world fewer than 6 puzzles and 7 friends); reword the action-games test
  to "plays the games of the last three worlds out in the world, and every other world's on play mats"
  (town: action games, no `courses`, no `drive`). `jobs.test.ts`: `JOBS.town = { kind: "paint", prefix:
  "town-door-" }`. `music.test.ts`: `STONES.town = { count: 8, prefix: "town-pipe-" }`, and add `PIPE_ARC`
  and the star in its middle to the `own`/`middleStars` lists.
- [ ] **Step 2: Write the town's own failing tests**, in the canyon's style:
  - `layout.test.ts`: "stands each game's friend at the back of its ground, looking at where Milo walks up";
    "builds six half-built houses along the streets, each with a door to paint facing the street";
    "keeps the streets, the square, the new road and every game's ground clear, verges and all"; "parks the
    digger in its bay beside the shed, opening onto a street"; "crosses the stream with a footbridge and a
    road bridge wide enough for the digger"; "lays a bouncy cushion with a star above it"; "hides the five
    kits far apart" (more than 20 apart); "builds Bea's lodge by the pond with a bed for each kit"; "stands
    the pipe tops on an arc open to the south"; "keeps every star clear of anything hard" (1.2); "tucks each
    gem behind the thing its hint names"; "keeps the start, every find and every building clear".
  - `reach.test.ts` (with `walkableFromStart`): "knows what cannot be walked to: the sea, the pond and the
    inside of a house"; "reaches every star, gem, kit and door on foot" (within 1.5); "reaches every friend,
    the digger, the music box and the cushion"; "reaches the ground of every game"; "crosses the stream by
    both bridges".
  - `scenery.test.ts`: "grows the same town from the same seed, and another from another"; "is a building
    site with plenty to look at" (pin each kind's count range as written); "stands everything on the
    ground where it is"; "keeps everything off the streets, the square, the games' ground and the paths";
    "leaves every clear zone clear"; "gives every tree and rock room" (more than 2.2 apart).
- [ ] **Step 3: Run** the six test files — expect FAIL (town missing).
- [ ] **Step 4: Write `layout.ts`, `scenery.ts`, `index.ts`; register `town: createWorld(TOWN)` in
  `worlds.ts`; add the `clearance.ts` cases and the `places.ts` entry.** Star hints are short, capitalised,
  name a landmark and end with "." or "!"; one star needs the cushion; two stars with z < −12, three with
  z > 5; the first star 3–10 straight ahead of the spawn.
- [ ] **Step 5: Run** the six files, then `src/game/world` whole — expect PASS.
- [ ] **Step 6: Checkpoint.**

### Task 3: The digger as the town's vehicle, and free driving in it

**Files:**
- Create: `src/game/logic/vehicles.ts`, `vehicles.test.ts`, `src/game/logic/townSite.ts`
- Modify: `src/game/logic/freeDrive.ts`, `freeDrive.test.ts`, `src/game/state/gameStore.ts`,
  `gameStore.test.ts`

**Interfaces:**
- Consumes: `kart.ts` (`KartWorld`, `Round`, `KART`), `freeDrive.ts`, Task 2's layout.
- Produces:
  - `townSite.ts`: `TOWN_ROADS: KartWorld` (support, ground, surface from Task 1, `deepWater`, obstacles
    built like `canyonDriving.ts`'s `standing()` from `solids("town")`, the home, balloon, signpost, music
    box, lodge, friends, steps, cushions, doors), `DIGGER_HOME = { x, z, yaw }` (the bay).
  - `vehicles.ts`: `export type VehicleKind = "kart" | "digger";`
    `export interface Vehicle { kind: VehicleKind; roads: KartWorld; home: { x: number; z: number; yaw:
    number }; gear: number }`, `export const DIGGER = { gear: 0.6 } as const;`,
    `export function vehicleIn(world: WorldId): Vehicle | null` (canyon → kart, gear 1; town → digger).
  - `freeDrive.ts`: `tickDrive(state, now, input, world, gear = 1)` — throttle is multiplied by `gear`.
  - `gameStore.ts`: `KART_WORLD`, and the canyon imports in `tickDrive`, `hopKart`, `takeOff`, are replaced by
    `vehicleIn(activeWorld().id)`; behaviour in the canyon is unchanged.

- [ ] **Step 1: Write failing tests.** `freeDrive.test.ts`: "drives no faster than its gear allows"
  (after 10 s of full throttle on a flat road at `gear: 0.6`, speed ≤ `0.6 * KART.top + 0.01`; at the
  default gear, unchanged). `vehicles.test.ts`: "gives the canyon its kart and the town its digger, and no
  other world a vehicle"; "parks the digger in its bay on level road" (support ≈ `BASE_HEIGHT`, surface
  "road"); "stops the digger at the pond's deep water and sets Milo down on the bank" (drive from the bank
  at the pond for 6 s: the digger never enters water deeper than `deepWater`; `hopOut` gives a spot whose
  ground is above 0.8). `gameStore.test.ts`: "hops into the digger in Builder's Town and drives it at the
  digger's gear"; "hands the kart back in the canyon exactly as before" (an existing canyon drive test run
  unchanged); "leaves the digger standing where it stopped when Milo flies away, and in its bay when he
  comes back".
- [ ] **Step 2: Run** the three files — expect FAIL.
- [ ] **Step 3: Implement** `townSite.ts` (roads and home only), `vehicles.ts`, the `gear` parameter, and the
  store change.
- [ ] **Step 4: Run** the three files plus `src/game/logic/kart.test.ts` — expect PASS.
- [ ] **Step 5: Checkpoint.**

### Task 4: Digger Dig rules

**Files:**
- Create: `src/game/logic/diggerDig.ts`, `diggerDig.test.ts`

**Interfaces:**
- Consumes: `stepKart`, `KartInput`, `KartEvent`, `halting` from `kart.ts`; `createRng` from
  `src/game/core/rng.ts`.
- Produces:
```ts
export interface DigCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  pile: { x: number; z: number; reach: number };
  truck: { x: number; z: number; yaw: number; reach: number };
}
export const DIGGING = {
  trucks: 3,
  rounds: [{ need: [1, 3] }, { need: [4, 6] }, { fill: 10, already: [2, 6] }],
  gear: 0.6, scoopTime: 0.8, tipTime: 0.8, leave: 2.2, glowTime: 25, cheer: 2.4,
} as const;
export type DigPhase = "dig" | "finish" | "done";
export type Bucket = "empty" | "scooping" | "full" | "tipping";
export interface DigTruck { boxes: number; already: number; load: number; leaving: number | null }
export interface DigState {
  phase: DigPhase; round: number; seed: number; time: number; played: number; since: number;
  kart: Kart; bucket: Bucket; busy: number; truck: DigTruck; right: number; need: number;
  said: boolean; asked: number; lit: boolean;
}
export type DigEvent =
  | { type: "ask"; boxes: number; already: number; first: boolean }
  | { type: "scoop" }
  | { type: "tip"; load: number; boxes: number }
  | { type: "full"; right: number; need: number }
  | { type: "nudge"; why: "far" | "bucketFull" | "bucketEmpty" }
  | { type: "glow" }
  | { type: "kart"; event: KartEvent }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function startDig(round: number, seed: number, now: number, course: DigCourse): DigState
export function tickDig(state: DigState, now: number, input: KartInput, course: DigCourse): { state: DigState; events: DigEvent[] }
export function scoopDig(state: DigState, course: DigCourse): { state: DigState; events: DigEvent[] }
export function digResult(state: DigState): { right: number; need: number; passed: boolean }
export function digGlow(state: DigState): "pile" | "truck" | null
```
  `boxes` is the truck's size (= need in rounds 1–2, 10 in round 3); `load` counts up from `already`.

- [ ] **Step 1: Write failing tests** on a stub flat course (as `freeDrive.test.ts` does), each event list
  compared exactly: "asks for one to three scoops in the first round, four to six in the second, and fills a
  ten-box truck that already holds two to six in the third" (over seeds 1–40); "fills the bucket only at the
  sand pile, and only when it is empty"; "tips one scoop into the truck and counts it on from what was there
  already"; "sends a full truck away and brings the next, three trucks a round"; "never takes more than the
  truck needs: it leaves the moment it is full"; "nudges, never scolds, when Scoop is pressed far from the
  pile and the truck, or with the bucket full at the pile, or empty at the truck"; "ignores Scoop while the
  bucket is still moving"; "lights the way to the pile or the truck after 25 seconds without a scoop, and
  again after two nudges"; "keeps the digger at its gear" (top speed ≤ `0.6 * KART.top + 0.01`); "finishes
  after the last truck, cheers, and is done, passed"; "deals the same trucks from the same seed".
- [ ] **Step 2: Run** `npx vitest run src/game/logic/diggerDig.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** following `parkIt.ts`: first tick sends `ask` with `first: true`; `dt` clamped to
  0.1; `stepKart` with throttle × `DIGGING.gear`, `halting` while the bucket moves; the truck's numbers from
  `createRng(seed + asked * 7919)`.
- [ ] **Step 4: Run** — expect PASS. Then break it on purpose (let a seventh scoop into a six-box truck; let
  Scoop work 4 units from the pile) and see the tests fail; restore.
- [ ] **Step 5: Checkpoint.**

### Task 5: Crane Stack rules

**Files:**
- Create: `src/game/logic/craneStack.ts`, `craneStack.test.ts`

**Interfaces:**
- Produces:
```ts
export type BlockShape = "cube" | "brick" | "drum" | "arch" | "roof";
export type BlockColour = "red" | "yellow" | "blue" | "green" | "orange";
export interface Block { shape: BlockShape; colour: BlockColour }
export const STACKING = {
  rounds: [{ heights: [3], spare: 1 }, { heights: [2, 3], spare: 1 }, { heights: [2, 3, 2], spare: 2 }],
  swing: 0.4, drop: 1.1, back: 1.4, glowAfter: 2, glowTime: 30, cheer: 2.4,
} as const;
export type StackPhase = "build" | "finish" | "done";
export interface Hook { stop: number; holding: Block | null; from: number | null; busy: number }
export interface StackState {
  phase: StackPhase; round: number; seed: number; time: number; played: number; since: number;
  plan: readonly (readonly Block[])[]; yard: readonly (Block | null)[]; pad: readonly (readonly Block[])[];
  hook: Hook; slips: number; right: number; need: number; said: boolean; lit: boolean;
}
export type StackPress = "left" | "right" | "down";
export type StackEvent =
  | { type: "ask"; first: true }
  | { type: "swing"; stop: number }
  | { type: "lift"; block: Block; from: number }
  | { type: "placed"; block: Block; place: number; height: number; right: number; need: number }
  | { type: "slip"; block: Block; place: number; wanted: Block; slips: number }
  | { type: "back"; block: Block; to: number }
  | { type: "nudge"; why: "empty" | "finished" | "taken" }
  | { type: "glow" }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function startStack(round: number, seed: number, now: number): StackState
export function tickStack(state: StackState, now: number): { state: StackState; events: StackEvent[] }
export function pressStack(state: StackState, press: StackPress): { state: StackState; events: StackEvent[] }
export function stackResult(state: StackState): { right: number; need: number; passed: boolean }
export function nextNeeded(state: StackState): { block: Block; from: number; place: number; height: number } | null
export function stopCount(state: StackState): number
```
  Stops `0 … yard.length − 1` are over the yard, then one stop per pad place. `need` = blocks in the plan.
  A roof appears only at the top of a tower; an arch only at the bottom.

- [ ] **Step 1: Write failing tests:** "swings the hook one stop for each press, never past either end";
  "picks up the block under the hook, and puts it down on the place under the hook"; "places a block that
  matches the picture and says where it went"; "carries a block that is not the one in the picture back to
  the yard, nothing lost, and says what the picture wanted"; "puts a held block back on an empty yard spot";
  "nudges when Lower finds nothing to lift, or a tower already finished"; "ignores presses while the hook is
  moving"; "asks for one tower of three, then towers of two and three, then a little house of seven with
  its roof on top"; "always holds every block the picture needs in the yard, plus the spares"; "lights the
  next block and its place after two slips or thirty seconds"; "finishes when the pad matches the picture,
  and keeps what is built"; "deals the same picture and yard from the same seed".
- [ ] **Step 2: Run** — expect FAIL. **Step 3: Implement.** **Step 4: Run** — expect PASS; break on purpose
  (accept any block; let the hook pass the end) and restore. **Step 5: Checkpoint.**

### Task 6: Bridge Builder rules

**Files:**
- Create: `src/game/logic/bridgeBuilder.ts`, `bridgeBuilder.test.ts`

**Interfaces:**
- Produces:
```ts
export interface BridgeCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  road: { x: number; z: number; yaw: number; halfWidth: number };
  ditches: readonly number[];
}
export const BRIDGING = {
  rounds: [{ widths: [2, 4], planks: 1, numbers: true }, { widths: [4, 7], planks: 1, numbers: false },
    { widths: [6, 9], planks: 2, numbers: false }],
  choices: 3, gear: 0.6, edge: 1.4, settle: 0.6, slow: 1, measure: 2.2, lay: 1.6,
  glowAfter: 2, glowTime: 40, cheer: 2.4,
} as const;
export type BridgePhase = "drive" | "measure" | "choose" | "lay" | "finish" | "done";
export interface Ditch { along: number; width: number; laid: readonly number[] }
export interface BridgeState {
  phase: BridgePhase; round: number; seed: number; time: number; played: number; since: number;
  kart: Kart; ditches: readonly Ditch[]; at: number; choices: readonly number[]; tried: readonly number[];
  slips: number; still: number; right: number; need: number; said: boolean; lit: boolean;
}
export type BridgeEvent =
  | { type: "ask"; ditch: number; first: boolean }
  | { type: "measure"; ditch: number; width: number; gap: number }
  | { type: "choose"; ditch: number; gap: number; choices: readonly number[] }
  | { type: "laid"; ditch: number; length: number; gap: number }
  | { type: "slip"; chosen: number; gap: number; short: boolean; slips: number }
  | { type: "across"; ditch: number; right: number; need: number }
  | { type: "glow" }
  | { type: "kart"; event: KartEvent }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function startBridge(round: number, seed: number, now: number, course: BridgeCourse): BridgeState
export function tickBridge(state: BridgeState, now: number, input: KartInput, course: BridgeCourse): { state: BridgeState; events: BridgeEvent[] }
export function chooseBridge(state: BridgeState, length: number): { state: BridgeState; events: BridgeEvent[] }
export function bridgeResult(state: BridgeState): { right: number; need: number; passed: boolean }
export function ditchRounds(state: BridgeState, course: BridgeCourse): readonly Round[]
export function plankLook(state: BridgeState, length: number): "plain" | "glow" | "tried"
export function along(course: BridgeCourse, x: number, z: number): number
```
  `gap` is the part of the ditch still open. In round 3 the first plank offered is always shorter than the
  ditch, and every offered first plank leaves a gap one of the next choices fits exactly.

- [ ] **Step 1: Write failing tests:** "stops the digger at the edge of a ditch with no plank yet: it cannot
  drive in" (full throttle for 8 s; `along` never passes the ditch's near edge); "measures a ditch once the
  digger has stopped at its edge, then offers three planks"; "lays a plank just as long as the gap";
  "keeps a plank that is too short or too long off the ditch, says which, and keeps the same ditch"; "needs
  two planks for each ditch in the third round, and measures what is left after the first"; "lets the
  digger drive across a bridged ditch and on to the next"; "digs ditches two to four wide, then four to
  seven, then six to nine" (seeds 1–40); "always offers the plank that fits" (seeds 1–40); "ignores a plank
  tapped while one is being laid"; "lights the plank that fits after two slips or forty seconds"; "finishes
  once the digger is across the third ditch".
- [ ] **Step 2–5:** run red, implement (ditches as rows of `Round`s across the road at the near edge until
  bridged, as `GATE_MAST_ROUNDS` are made), run green, break on purpose (offer no fitting plank; let a
  short plank lay), checkpoint.

### Task 7: Weighbridge rules

**Files:**
- Create: `src/game/logic/weighbridge.ts`, `weighbridge.test.ts`

**Interfaces:**
- Produces:
```ts
export const WEIGHING = {
  rounds: [{ weight: [1, 5], show: "bricks" }, { weight: [4, 8], show: "sack" }, { blocks: [2, 4], show: "blocks" }],
  loads: 3, most: 12, swing: 0.6, rest: 1.6, glowAfter: 6, cheer: 2.4,
} as const;
export type WeighPhase = "load" | "level" | "finish" | "done";
export type Side = "left" | "right" | "level";
export type LoadShow = "bricks" | "sack" | "blocks";
export interface WeighState {
  phase: WeighPhase; round: number; seed: number; time: number; played: number; since: number;
  weight: number; show: LoadShow; count: number; bricks: number; presses: number; busy: number;
  asked: readonly number[]; right: number; need: number; said: boolean; lit: boolean;
}
export type WeighPress = "up" | "down";
export type WeighEvent =
  | { type: "ask"; weight: number; show: LoadShow; count: number; first: boolean }
  | { type: "add"; bricks: number }
  | { type: "take"; bricks: number }
  | { type: "tip"; side: Side; bricks: number; weight: number }
  | { type: "balanced"; weight: number; right: number; need: number }
  | { type: "nudge"; why: "empty" | "full" }
  | { type: "glow"; press: WeighPress }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function startWeigh(round: number, seed: number, now: number): WeighState
export function tickWeigh(state: WeighState, now: number): { state: WeighState; events: WeighEvent[] }
export function pressWeigh(state: WeighState, press: WeighPress): { state: WeighState; events: WeighEvent[] }
export function heavier(state: Pick<WeighState, "weight" | "bricks">): Side
export function weighResult(state: WeighState): { right: number; need: number; passed: boolean }
```
  `side` names the side that went down; "left" is Mabel's load, "right" the truck the child loads (the spec's
  "load the truck until the scale balances").

- [ ] **Step 1: Write failing tests:** "puts one to five bricks on Mabel's side in the first round, a sack of
  four to eight in the second, and two to four big blocks in the third"; "counts a big block as two small
  bricks"; "adds a brick for Up and takes one off for Down, never below none or above twelve, with a gentle
  nudge at either end"; "tips the heavier side down after each press, and says which"; "balances when both
  sides weigh the same, rests, then brings the next load"; "never asks the same load twice in a round";
  "ignores presses while the beam is still swinging"; "lights the button that brings the scale level after
  six presses without balancing"; "finishes after three loads".
- [ ] **Step 2–5:** red, implement, green, break on purpose (count a block as one brick), checkpoint.

### Task 8: Ramp Roll rules

**Files:**
- Create: `src/game/logic/rampRoll.ts`, `rampRoll.test.ts`

**Interfaces:**
- Produces:
```ts
export const ROLLING = {
  rounds: [{ notches: 3, marks: true }, { notches: 5, marks: true }, { notches: 5, marks: false }],
  targets: 3, first: 4, step: 3, ramp: 2.4, speed: 5, back: 1.6, rest: 1.2, glowAfter: 3, cheer: 2.4,
} as const;
export type RollPhase = "set" | "roll" | "back" | "finish" | "done";
export interface RollState {
  phase: RollPhase; round: number; seed: number; time: number; played: number; since: number;
  notch: number; target: number; asked: readonly number[]; rolled: number; misses: number;
  right: number; need: number; said: boolean; lit: boolean;
}
export type RollPress = "up" | "down" | "go";
export type RollEvent =
  | { type: "ask"; target: number; first: boolean }
  | { type: "set"; notch: number }
  | { type: "roll"; notch: number }
  | { type: "stop"; hit: boolean; short: boolean; by: number }
  | { type: "hit"; right: number; need: number }
  | { type: "nudge"; why: "top" | "bottom" }
  | { type: "glow"; press: "up" | "down" }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function rollDistance(notch: number): number   // first + step * (notch - 1)
export function startRoll(round: number, seed: number, now: number): RollState
export function tickRoll(state: RollState, now: number): { state: RollState; events: RollEvent[] }
export function pressRoll(state: RollState, press: RollPress): { state: RollState; events: RollEvent[] }
export function barrelAt(state: RollState): { along: number; turn: number }
export function rollResult(state: RollState): { right: number; need: number; passed: boolean }
```
  The roll is scripted (no physics): down the ramp, then along the ground at a slowing pace to
  `rollDistance(notch)`. `by` is how many notches off the barrel stopped.

- [ ] **Step 1: Write failing tests:** "rolls the barrel one step further for every notch higher"; "stops the
  barrel in the cart when the notch matches the target"; "says short or long by how many notches, and brings
  the barrel back to the top"; "keeps the notch the child chose when the barrel comes back"; "moves the ramp
  one notch a press, from one to the round's top notch, with a gentle nudge at either end"; "ignores
  presses while the barrel is rolling or coming back"; "asks three different targets a round, with three
  notches in the first round and five after"; "lights Up or Down after three misses on one target";
  "finishes after the third target".
- [ ] **Step 2–5:** red, implement, green, break on purpose (roll the same distance from every notch),
  checkpoint.

### Task 9: Pipe Tunnels rules

**Files:**
- Create: `src/game/logic/pipeTunnels.ts`, `pipeTunnels.test.ts`

**Interfaces:**
- Produces:
```ts
export type Side4 = 0 | 1 | 2 | 3;               // north, east, south, west
export type PipeKind = "straight" | "corner" | "tee" | "blank";
export interface PipeTile { kind: PipeKind; turn: 0 | 1 | 2 | 3 }
export interface PipeBoard {
  across: number; down: number; tiles: readonly PipeTile[];
  from: { cell: number; side: Side4 }; to: { cell: number; side: Side4 }; path: readonly number[];
}
export const PIPING = {
  rounds: [{ across: 3, down: 2, boards: 3 }, { across: 3, down: 3, boards: 3 }, { across: 4, down: 4, boards: 2 }],
  turn: 0.25, flow: 0.3, rest: 1.8, glowTime: 40, cheer: 2.4,
} as const;
export function openings(tile: PipeTile): readonly Side4[]
export function makeBoard(across: number, down: number, rng: Rng): PipeBoard
export function wetCells(board: PipeBoard): readonly number[]
export function joined(board: PipeBoard): boolean
export type PipePhase = "turn" | "flow" | "finish" | "done";
export interface PipeState {
  phase: PipePhase; round: number; seed: number; time: number; played: number; since: number;
  board: PipeBoard; cursor: number; busy: number; boards: number; right: number; need: number;
  said: boolean; lit: boolean;
}
export type PipePress = "left" | "right" | "up" | "down" | "go";
export type PipeEvent =
  | { type: "ask"; across: number; down: number; first: boolean }
  | { type: "move"; cursor: number }
  | { type: "turn"; cell: number; wet: number }
  | { type: "joined"; right: number; need: number }
  | { type: "glow"; cell: number }
  | { type: "finish" }
  | { type: "done"; passed: true };
export function startPipes(round: number, seed: number, now: number): PipeState
export function tickPipes(state: PipeState, now: number): { state: PipeState; events: PipeEvent[] }
export function pressPipes(state: PipeState, press: PipePress): { state: PipeState; events: PipeEvent[] }
export function tapPipes(state: PipeState, cell: number): { state: PipeState; events: PipeEvent[] }
export function pipesResult(state: PipeState): { right: number; need: number; passed: boolean }
```
  `makeBoard` walks a path from the tap's edge cell to the fountain's edge cell, gives each path cell the
  straight or corner that carries water along it, fills the rest with blanks, corners and tees, then turns
  path tiles away so the board is never joined when dealt.

- [ ] **Step 1: Write failing tests:** "makes a board with one path of pipes from the tap to the fountain,
  every path tile able to carry water along it once turned right" (seeds 1–60, all three sizes); "never
  deals a board that is already joined"; "turns a pipe a quarter turn clockwise for each tap"; "lets water
  run as far as the pipes are joined, and counts the wet tiles"; "fills the fountain when the path is
  joined, rests, then deals the next board"; "moves the cursor with the arrows, never off the board, and
  turns the pipe under it with Go"; "ignores taps while water is flowing"; "deals 3×2 boards, then 3×3,
  then 4×4"; "lights a path pipe that is turned the wrong way after forty seconds"; "finishes after the
  round's last board".
- [ ] **Step 2–5:** red, implement, green, break on purpose (deal a joined board; turn anticlockwise),
  checkpoint.

### Task 10: Join the six games to the hub, the store and the keys

**Files:**
- Modify: `src/game/logic/townSite.ts` (courses), `activities.ts`, `activities.test.ts`, `minigames.ts`,
  `minigames.test.ts`, `actionInput.ts`, `actionInput.test.ts` (create if missing), `src/game/state/
  gameStore.ts`, `gameStore.test.ts`

**Interfaces:**
- Consumes: Tasks 3–9.
- Produces:
  - `townSite.ts`: `TOWN_DIG: DigCourse`, `TOWN_BRIDGE: BridgeCourse`, `CONTROL_SPOTS: Record<"stacking" |
    "weighing" | "rolling" | "piping", { x: number; z: number; yaw: number }>` (where Milo stands at each
    machine's controls).
  - `activities.ts`: `ActivityGame`/`ActivityEvent` gain the six members (`{ id: "digging"; state: DigState
    }` …); `startActivity`, `tickActivity` (digger games get `KartInput`; the others only `now`),
    `activityKart` (digging, bridging → `state.kart`), `DROP_OFF` (digging, bridging → `null`; the four
    machine games → in front of their host, as `inFrontOf` does for the peaks); `answerActivity` also routes
    `"bridging"` to `chooseBridge`; new
    `export type ActivityPress = "left" | "right" | "up" | "down" | "go" | "scoop";`
    `export function pressActivity(game: ActivityGame, press: ActivityPress): ActivityStep` (stacking:
    left/right/down; weighing: up/down; rolling: up/down/go; piping: all but scoop; digging: scoop; every
    other press and game: no change),
    `export function tapActivity(game: ActivityGame, cell: number): ActivityStep` (piping only).
  - `minigames.ts`: six `MINIGAMES` entries, hosts as in the friends table; titles "Digger Dig", "Crane
    Stack", "Bridge Builder", "Weighbridge", "Ramp Roll", "Pipe Tunnels"; instructions: "Scoop sand with the
    digger and fill the truck. Count the scoops!", "Swing the crane and lower the hook. Build what is in the
    picture!", "Drive to the ditch. Which plank fits across?", "Add bricks until the scale is level. Just the
    same!", "Set the ramp, then let the barrel go. Roll it into the cart!", "Tap the pipes to turn them.
    Join the tap to the fountain!"; `skill`/`practice` words chosen to fit `about.ts`'s sentence.
  - `actionInput.ts`: `export interface PressKeys { left: boolean; right: boolean; up: boolean; down: boolean;
    jump: boolean }`, `export function pressesFor(id: ActionGameId, keys: PressKeys, before: PressKeys):
    ActivityPress[]` (a press on the frame a key goes down; Space is `down` for stacking, `go` for rolling
    and piping, `scoop` for digging); `driveFor`'s brake ignores Space during `digging`.
  - `gameStore.ts`: actions `pressActivity: (press: ActivityPress) => void` and `tapActivity: (cell: number)
    => void`, routed like `answerActivity`.

- [ ] **Step 1: Write failing tests.** `activities.test.ts`: extend `first: Record<ActionGameId>` with the
  first event of each town game; the action-game count `toHaveLength(16)`; "sets Milo down in front of the
  host after a machine game, and leaves him in the digger after a digger game"; "routes each press to the
  game that uses it and leaves every other game as it was"; "routes a tapped pipe only to Pipe Tunnels";
  "routes a tapped plank to Bridge Builder as well as numbers to Kart Skittles". `minigames.test.ts`: game
  count 38 → 44; "hosts each town game by its own friend". `actionInput.test.ts`: "makes one press of a key
  held down"; "presses Lower with Space at the crane, Let go at the ramp, Turn at the pipes and Scoop at the
  digger"; "leaves Space off the digger's brake in Digger Dig". `gameStore.test.ts`: "starts a town game
  from its friend's invitation and plays it to its round's end"; "starts a town game again from the
  beginning of the same round after leaving" (round progress kept, game state fresh); "keeps Milo at the
  wheel of the digger after Digger Dig".
- [ ] **Step 2: Run** those files — expect FAIL. **Step 3: Implement.** **Step 4: Run** — expect PASS; break on
  purpose (route `down` to the weighbridge as `up`; keep repeating a held key) and restore.
- [ ] **Step 5: Checkpoint.**

### Task 11: What the town's friends say

**Files:**
- Modify: `src/game/logic/actionWords.ts`, `actionWords.test.ts`, `dialogs.ts`, `dialogs.test.ts`,
  `narration.ts`, `narration.test.ts`, `celebrations.ts`, `celebrations.test.ts`

**Interfaces:**
- Consumes: the six event unions (Tasks 4–9).
- Produces: `AGAIN` lines for the six games; an `activityWords` case per game covering every event type
  (`kart`, `swing`, `move`, `add`/`take` and the like return `null`); ask-line helpers
  `digAskLine(boxes, already)`, `plankAskLine(gap, numbers: boolean)`, `weighAskLine(show, count)`;
  `MISSIONS.bea`, five `HIDING_HINTS` (each names the landmark the kit hides by), six `PUZZLES` entries;
  `FIRST_WELCOME.town` ("Welcome to Builder's Town! Hop in the digger and help build. Find the stars, the
  gems and Bea's kits!"); `JOB_WORDS.paint` (`ask: "This new door is still bare wood. Can you paint it?"`,
  `action: "Paint the door"`); `WORLD_ICONS.town = "🏗️"`.
- Wording rules (pinned by tests): no line contains "wrong", "no!" or "oops"; a slip names what happened
  and what to try ("That plank is a bit short. Try a longer one!", "Your side is lighter, so it went up.
  Add a brick!", "The picture has the blue drum there. Let's find it!"); the truck counts out loud
  ("Four!") as each scoop lands; every line is 60 characters or fewer, or has a shorter `line` with the full
  `say`.

- [ ] **Step 1: Write failing tests:** "has words for every event of every town game" (walk each game with a
  scripted child for seeds 1–10, call `activityWords` on every event, expect a line or a deliberate null);
  "never tells a child they are wrong, in any town game"; "counts each scoop out loud as it lands in the
  truck"; "says how many notches short or long a barrel stopped"; "asks Bea's kits home and thanks Milo by
  name"; "gives every kit a hiding hint that names a place in the town"; "invites Milo to each town game and
  asks again after"; "welcomes Milo to Builder's Town"; "asks for each door to be painted"; and update the
  counts (`celebrations` 12 world icons; `dialogs` friends 49 → 56).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. **Step 5: Checkpoint.**

### Task 12: Progress, stickers, levels, saving and the page's words

**Files:**
- Modify: `src/game/logic/progression.ts`, `progression.test.ts`, `src/game/state/save.test.ts`,
  `src/game/config/about.ts`, `about.test.ts`, `src/game/logic/minigames.test.ts` (if a count remains)

**Interfaces:**
- Produces in `progression.ts`:
  - `BadgeId` gains, in this order: `"town-star"` (Town Star), `"lodge-helper"` (Lodge Helper),
    `"digger-driver"` (Digger Driver), `"crane-captain"` (Crane Captain), `"bridge-builder"` (Bridge
    Builder), `"just-the-same"` (Just the Same), `"barrel-roller"` (Barrel Roller), `"pipe-fitter"` (Pipe
    Fitter), `"town-gems"` (Town Gem Finder), `"town-champion"` (Builder's Town Champion), `"town-doors"`
    (Door Painter), `"town-tunes"` (Town Music Maker), each in `BADGES` and awarded in `earnedBadges` like
    the canyon's twelve.
  - `LITTLE_ONES.beaverkit = "beaver kits"`; `MISSION_GOALS.beaverkit = { label: "Bring the kits home to
    the lodge", icon: "🦫" }`; `JOB_GOALS.paint = { label: "Paint the new doors", icon: "🎨" }`;
    `PUZZLE_GOALS`: digging "Fill Digby's trucks" 🚜, stacking "Build Nell's towers" 🏗️, bridging "Bridge
    Hazel's ditches" 🌉, weighing "Balance Mabel's scale" ⚖️, rolling "Roll Sprout's barrels" 🛢️, piping
    "Join Wilf's pipes" 🚰.
  - `LEVELS` rows 57–62: "Hard Hat" 4860, "Brick Layer" 4960, "Crane Spotter" 5065, "Plank Measurer" 5165,
    "Site Boss" 5270, "Hero of Builder's Town" 5375; the doc comment's sums say a town is worth 625 and the
    island 5380.
- `about.ts`: the `search` words gain "drives a digger" and "builds with a crane"; everything else derives.

- [ ] **Step 1: Write failing tests / update counts:** `progression.test.ts` — the town worth 625 and the
  island 5380; `LEVELS` `toHaveLength(62)` ending `[5375, 62]`; badges 106 → 118 with `BADGE_ORDER.slice(106)`
  the twelve above in order; job kinds 12 and job spots 72; each town badge earned by exactly what it says
  (one test per badge, as for the canyon); fresh-progress fixture gains the town page. `save.test.ts` —
  town ids, a town page in the "keeps a valid save exactly" fixture, the sorted world keys, `describe("saves
  from before Builder's Town")` with an `elevenWorlds` fixture (town page equals `createProgress().town`,
  all six games at 0), `describe("the Builder's Town page")` mirroring the canyon's five tests, and
  `sanitizeWorld("town")`. `about.test.ts` — 44 practice lines; the unlock sentence names "Builder's Town"
  after "Turbo Canyon" at 135 stars.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. **Step 5: Checkpoint.**

### Task 13: The Canyon Cup grows to 63 karts

**Files:**
- Modify: `src/game/world/canyon/circuit.ts`, `circuit.test.ts`, `src/game/logic/cupField.test.ts`,
  `lapRace.test.ts`

**Interfaces:**
- Produces: `GRID` of 64 slots (16 rows of four, `GRID_ROW` kept at 3.2 unless the circuit test shows the
  last rows leaving the road, in which case shorten it to no less than 2.9).
- Consumes: the town's friends, which join `CUP_FIELD` through `ALL_WORLDS` with no change to `cupField.ts`.

- [ ] **Step 1: Update the counts first:** `cupField.test.ts` 49 → 56 friends, 55 → 62 racers, 11 → 12
  families, 47 → 52 little ones, and "seats Bea's five kits in her kart once they are home";
  `lapRace.test.ts` 55 → 62 rivals and a grid of 64; `circuit.test.ts` 56 → 64 slots, every slot on the
  road and clear of the next by more than a kart's length.
- [ ] **Step 2: Run** — FAIL. **Step 3: Change `GRID`.** **Step 4: Run** the three files and the whole of
  `src/game` — PASS.
- [ ] **Step 5: Phase A gate:** `npx tsc --noEmit -p .` reports only the records listed under "Type-check
  gate" for Phases B–D; `pnpm lint` clean; `npx vitest run --maxWorkers=3` all green.

---

## Phase B — Drawing (`src/components/canvas`)

Every model is merged vertex-coloured geometry on the shared materials (`solidMaterial`, `propMaterial`),
built once and cached; anything repeated is instanced; per-frame work writes refs in `useFrame` and never
re-renders React. Budgets: on each graphics quality, the town's draw calls and triangles stay within 10% of
the canyon's figures in the README's performance table, measured in Task 31.

### Task 14: The town's colours, sky, light and painted ground

**Files:**
- Create: `src/components/canvas/worlds/town/look.ts`, `look.test.ts`, `palette.ts`, `palette.test.ts`,
  `index.tsx`
- Modify: `src/components/canvas/worlds/index.ts`

**Interfaces:**
- Produces: `TOWN_LOOK: WorldLook` (soft blue sky, warm sun, grass painted greener away from the site,
  packed-dirt brown on the quarry and yards, pale paving on the square, shade under trees and houses);
  `palette.ts` with the site colours: safety yellow `#f2b705`, orange `#f07c1e`, brick red `#b4432f`,
  plus concrete, timber, steel blue and grass greens; `TOWN_VIEW` registered in `WORLD_VIEWS`.
- [ ] **Step 1: Failing tests,** as `canyon/look.test.ts` and `palette.test.ts` do: "paints the streets and
  squares pale, the quarry and yards dirt-brown and the rest grass"; "darkens the ground under trees and
  houses"; "keeps the three site colours apart from each other and from the grass" (colour distance >
  0.12); "keeps Milo's red apart from the brick red".
- [ ] **Steps 2–5:** red, implement, green, checkpoint.

### Task 15: Streets, squares and scattered scenery

**Files:**
- Create: `roads.ts`, `roads.test.ts`, `Roadway.tsx`, `models.ts`, `models.test.ts`, `placing.ts`,
  `placing.test.ts`, `Decor.tsx` (all in `worlds/town/`)

**Interfaces:**
- Produces: `buildRoads(): THREE.BufferGeometry` (streets with kerbs and white edge lines, the square's
  paving, the game grounds' painted outlines, the digger bay's yellow box); `models.ts` geometries for
  trees (two kinds), bushes, rocks, traffic cones, pallets, brick stacks, spare pipes, tufts;
  `groupScenery()` and `place*` callbacks for `Instanced`.
- [ ] **Step 1: Failing tests:** "lays paint only on level ground, a hair above it"; "outlines every game's
  ground"; "builds each scenery model under its triangle budget" (tree 220, bush 120, cone 60, pallet 80,
  brick stack 100, pipe 90, rock 80); "places every item where the scenery says, turned and scaled".
- [ ] **Steps 2–5:** red, implement, green, look at it (Task 23 shoots the pictures), checkpoint.

### Task 16: Landmarks, solid things and what stops Milo

**Files:**
- Create: `landmarks.ts`, `landmarks.test.ts`, `solids.ts`, `solids.test.ts`, `Props.tsx` (in
  `worlds/town/`)

**Interfaces:**
- Produces: models for the six half-built houses (brick walls, scaffolding with the climbable steps, a door
  hole where the job's door hangs), the site hut (home), the digger shed, Bea's lodge and dam, the
  footbridge and road bridge, the fountain, the tower crane's mast and cab (its jib and hook move in Task
  21), the weighbridge's frame, the ramp's frame and run, the pipe yard's trench edge, the quarry's sand
  hill heap, the bouncy cushion, the signpost and fences; `buildSolids()` and `buildScenerySolids()` as in
  the canyon.
- [ ] **Step 1: Failing tests:** "builds every landmark under its triangle budget"; "stands every landmark
  on the ground"; "matches every solid to a landmark's footprint, and leaves every street, square, game
  ground and door clear"; "lets Milo walk onto every scaffolding step without passing through anything".
- [ ] **Steps 2–5:** red, implement, green, break on purpose (a solid across a street), checkpoint.

### Task 17: The town's pieces in the shared models

**Files:**
- Modify: `src/components/canvas/world/chimeModels.ts` (+ test), `jobModels.ts` (+ test), `Jobs.tsx`,
  `src/components/canvas/lib/palette.ts` (`MUSIC_BOX_COLOURS.town`), `worlds/canyon/palette.ts`
  (`KART_TEAMS.town = { color: "#f2b705", dark: "#c98f00" }` or the nearest yellow the kart-colour test
  accepts)

**Interfaces:**
- Produces: `buildPipeTop()` chosen by `buildChime` for `"pipes"` (a round pipe end sunk level with the
  ground, white top that takes the note's colour); `JOB_SOLIDS.paint`, `BUILDERS.paint` (`door` before: bare
  wood with a paint pot beside it; after: painted in one of six bright colours by spot index); `JOB_LOOKS`.
- [ ] **Step 1: Failing tests:** "sinks each pipe top level with the ground and leaves its top white"; "hangs
  a bare door before and a painted one after, each a colour of its own"; the existing kart-team test with
  the town added (colours apart by more than 0.09, and from Milo's red by more than 0.14).
- [ ] **Steps 2–5:** red, implement, green, checkpoint.

### Task 18: Bea, her kits and the six friends

**Files:**
- Modify: `src/components/canvas/characters/friendParts.ts`, `friendParts.test.ts`,
  `src/components/canvas/lib/palette.ts` (`FRIENDS.beaver`, `.badger`, `.pelican`, `.woodpecker`, `.pig`,
  `.hamster`, `.mole`, `.beaverkit`; `FRIEND_SIGNS` for the seven)

**Interfaces:**
- Produces: `buildBeaver`, `buildBadger`, `buildPelican`, `buildWoodpecker`, `buildPig`, `buildHamster`,
  `buildMole` returning `FriendModel` like `buildFennec` (eyes painted `MILO.eye`); `buildBeaverKit():
  THREE.BufferGeometry`; entries in `builders` and `littleBuilders`. Bea wears a yellow hard hat; Digby
  orange ear defenders; Nell a crane-driver's cap; Hazel a pencil behind her crest; Mabel a high-vis vest;
  Sprout a tool belt; Wilf round glasses and a head torch.
- [ ] **Step 1: Failing tests:** the generic friend checks in `friendParts.test.ts` now cover the seven
  (every part painted, eyes on the eye line, height and radius in range, under the triangle budget);
  "draws the pelican's beak folded down its chest, so it fits in a kart like everyone else"; the kart
  seating checks in `worlds/canyon/karts.test.ts` pass for the seven (eyes above the tub by 0.3, inside
  `KART.radius − 0.03`, narrower than 0.52, under 6,500 triangles); "fits five beaver kits in Bea's
  baskets".
- [ ] **Steps 2–5:** red, implement, green, look at the seven in the running game, checkpoint.

### Task 19: The digger, Milo in its seat, and its camera

**Files:**
- Create: `worlds/town/digger.ts`, `digger.test.ts`, `worlds/town/townView.ts`, `worlds/town/BuildingGames.tsx`
- Modify: `worlds/town/index.tsx` (a `Digger` drawn in Scenery, a frame driver for free driving in
  `BuildingGames.tsx`, created here with free driving only)

**Interfaces:**
- Consumes: `kartPlace`, `carryInKart`, `chaseShot`, `followHeading` from `worlds/canyon/drive.ts`;
  `dampShot` from `worlds/peaks/shots.ts`; the store's `tickDrive`/`hopKart` (Task 3).
- Produces: `buildDigger(): { body: THREE.BufferGeometry; arm: THREE.BufferGeometry; bucket:
  THREE.BufferGeometry; tracks: THREE.BufferGeometry }` (safety yellow, inside a 0.95 radius footprint with
  the arm folded); `DIGGER_SEAT`, `DIGGER_HANDS`; `armPose(bucket: Bucket, busy: number): { lift: number;
  tip: number }`; `carryInDigger(place, kart, out)`; `diggerShot` (a chase shot set higher and further back
  than the kart's).
- [ ] **Step 1: Failing tests:** "keeps the digger inside the kart's bump circle with its arm folded";
  "seats Milo in the cab with his hands on the levers"; "lifts the arm to scoop and tips the bucket over
  the truck, and folds it again"; "frames the digger from behind and above, never inside a house".
- [ ] **Steps 2–5:** red, implement, green, drive it about in the running game (hop in at the bay, drive,
  hop out), checkpoint.

### Task 20: The pieces of the six games

**Files:**
- Create: `worlds/town/pieces.ts`, `pieces.test.ts`

**Interfaces:**
- Produces geometries (each under a stated triangle budget, built once): sand pile, truck with N boxes and a
  number board (`boardKit` from the canyon for numbers), crane jib + trolley + hook + cable, the five block
  shapes in five colours, the plan board, ditch with water and edge boards, plank of length L (with notches,
  with or without a number), ruler marks, balance beam + two pans + small brick + big block + sack, ramp
  with notches + barrel + cart + ground marks, pipe tiles (straight, corner, tee, blank) + water run +
  fountain spray, halo and sparkle reuse from `inPlay.ts`.
- [ ] **Step 1: Failing tests:** "builds a plank exactly as long as asked, with one notch per step";
  "builds each block shape with its base on the ground and its top level to stack on"; "builds the four
  pipe tiles with openings exactly where `openings()` says"; "builds a truck's boxes in rows of five";
  "keeps every piece under its triangle budget".
- [ ] **Steps 2–5:** red, implement, green, checkpoint.

### Task 21: Play the six games in the scene, with their cameras

**Files:**
- Create: `worlds/town/playKit.ts`, `playKit.test.ts`, `GamePieces.tsx`, `DigPieces.tsx`,
  `CranePieces.tsx`, `BridgePieces.tsx`, `ScalePieces.tsx`, `RampPieces.tsx`, `PipePieces.tsx`
- Modify: `worlds/town/BuildingGames.tsx`, `index.tsx`

**Interfaces:**
- Consumes: Tasks 4–10 (states, `pressActivity`, `tapActivity`), Task 19, Task 20.
- Produces in `playKit.ts` (plain maths, tested): `hookAt(stop, course)` and its eased swing,
  `blockWobble(sincePlaced): number` (dies away within 1.2 s, never tips past 6°), `beamTilt(weight, bricks,
  since)` (eases to ±12° and level), `barrelPose(state)`, `waterReach(board, wet, since)`, `ditchFrame`
  (where a ditch and its planks sit on the new road), `machineShot(id)` for the four machine games (a
  fixed, framed view of each machine from where Milo stands). `BuildingGames.tsx` runs every frame at
  priority −60: ticks the running town game (digger games with `driveFor`, the others with `now`), turns
  keys into presses with `pressesFor`, places Milo (in the digger or at `CONTROL_SPOTS`), and sets the
  camera. `PipePieces` turns a tapped tile through `onClick` on its mesh (a pointer that moves more than
  8 px is a drag of the view, not a tap).
- [ ] **Step 1: Failing tests:** "swings the hook smoothly from stop to stop and never past the jib";
  "wobbles a placed block a little and then holds it still"; "tilts the beam towards the heavier side and
  levels it when the sides weigh the same"; "rolls the barrel down the ramp and along to where the rules
  stop it"; "runs the water tile by tile along the wet pipes"; "frames each machine with the friend and
  the whole machine in view".
- [ ] **Steps 2–5:** red, implement, green, play each game once in the running game, checkpoint.

### Task 22: Draw the bigger Cup field

**Files:**
- Modify: `src/components/canvas/worlds/canyon/field.ts`, `field.test.ts`, `RaceKarts.tsx` (capacity
  constants from 56 to 64)

- [ ] **Step 1: Failing test:** "makes room in the batch for 64 karts, their wheels, riders and shadows".
- [ ] **Steps 2–5:** red, change the capacity, green, race the Cup once in the running game and look at the
  grid of 63, checkpoint.

### Task 23: Look at the town in the running game

**Files:** none in `src` unless the pictures show something to fix (each fix test-first in its own file).

- [ ] **Step 1:** Run the dev server and take Playwright screenshots at 1280×720 and 844×390 of: the
  arrival view, the square and fountain, the quarry, the crane plot, the new road, the weighbridge, the
  ramp, the lodge, the music corner, a door before and after painting, Milo in the digger.
- [ ] **Step 2:** Look at every picture; list what reads badly (scale, colour, clutter, anything floating or
  sunk); fix each with a test where a helper decides it.
- [ ] **Step 3: Phase B gate:** `tsc` reports only the Phase C–D records; lint clean; the whole suite green.

---

## Phase C — Interface (`src/components/ui`, `src/styles`)

### Task 24: What the town games show on screen (rules first)

**Files:**
- Modify: `src/components/ui/play/actionPad.ts`, `actionPad.test.ts`

**Interfaces:**
- Produces: `PadKind` gains `"dig" | "crane" | "scale" | "ramp" | "pipes"`; `padKind` (digging → "dig",
  bridging → "drive", stacking → "crane", weighing → "scale", rolling → "ramp", piping → "pipes");
  `pedalsFor("dig") = ["brake", "go"]`; `keyHints` per game (e.g. crane: `← →` "Swing", `↓ Space`
  "Lower"); `export interface LeverButton { press: ActivityPress; label: string; icon: "left" | "right" |
  "up" | "down" | "go" | "scoop"; glow: boolean; ready: boolean }` and `export function leverButtons(game:
  ActivityGame): LeverButton[] | null`; `export interface PlankButton { length: number; numbered: boolean;
  look: "plain" | "glow" | "tried"; ready: boolean }` and `export function plankButtons(bridge: BridgeState):
  PlankButton[] | null`; `ActivityView` gains `levers` and `planks`; `taskCard` and `tally` cases for the
  six (dig: "Fill the truck!" with `sum` "3 scoops" or "4 + ? = 10"; bridge: "4 steps wide" in rounds 1–2,
  "3 more steps" for the rest; weigh: the load in words; roll: "Roll it into the yellow cart!"; pipes:
  "Join the tap to the fountain!"); `padNow` gives null while planks show.
- [ ] **Step 1: Failing tests:** "gives each town game its own pad and the digger games their pedals";
  "labels the crane's buttons Swing and Lower, the scale's Add a brick and Take one off, the ramp's Higher,
  Lower and Let go"; "lights the lever the rules light"; "shows the planks with numbers in the first round
  and only notches after"; "keeps every town game's view word-for-word the same between frames" (the JSON
  comparison test extended to the six); "tallies trucks, towers, ditches, loads, targets and boards".
- [ ] **Steps 2–5:** red, implement, green, checkpoint.

### Task 25: Show the town games: levers, planks and the digger's Scoop

**Files:**
- Modify: `src/components/ui/play/ActivityOverlay.tsx`, `Steering.tsx`, `src/styles/hud.css`,
  `src/components/ui/kit/Icon.tsx` (icons `scoop`, `brick`, `turn` if missing)

**Interfaces:**
- Consumes: Task 24's view; store `pressActivity`, `answerActivity`.
- Produces: `LeverPad` (big round buttons at least 64 px, laid out like the drive pad: swing/arrows on the
  left, the action on the right), `PlankButtons` (three xl buttons each drawing its plank to scale with
  notches), a Scoop button beside the go pedal in Digger Dig; keyboard-clicked buttons hold for
  `KEY_HOLD_MS` like the others.
- [ ] **Step 1:** Run the game and play each town game by touch emulation (Playwright `hasTouch`) at
  360×640, 640×360, 844×390 and 1280×720; screenshot each pad.
- [ ] **Step 2:** Check, from the pictures and `getBoundingClientRect`, that every button is at least
  44 px, nothing overlaps the instruction card, the said line or the Leave/Pause buttons, and the planks are
  readable; fix and re-shoot.
- [ ] **Step 3: Checkpoint:** lint clean; `actionPad.test.ts` and `ActivityOverlay`-related tests green.

### Task 26: Faces, stickers, sticker book, toasts and the play button

**Files:**
- Modify: `src/components/ui/art/Faces.tsx`, `Stickers.tsx`, `screens/StickerBook.tsx`, `play/Toasts.tsx`,
  `play/playButton.ts` (+ its test), `kit/Icon.tsx`, `play/MinigameOverlay.tsx`

**Interfaces:**
- Produces: seven `FACES`; `PUZZLE_ART` for the six games; `WORLD_ART.town` (`tone` a pale yellow, art: a
  crane over a little house); `LITTLE_ART.beaverkit`; `JOB_ART.paint` (a brush and pot); twelve
  `BADGE_ART` (the tunes sticker uses a pipe-top motif); `JOB_MAP.paint = { heading: "Where the new doors
  are bare" … }`; `JOB_COUNTS.paint = "Doors painted: "`; `JOB_BUTTONS.paint = { icon: "brush", tone: …
  }` with `brush` added to `IconName`/`ICONS`; `WAY_BACK.town = "Back to the building site"`; the play
  button says "Hop in the digger" / "Hop out" in the town (label from `vehicleIn`).
- [ ] **Step 1: Failing tests:** `playButton.test.ts` "gives every job kind an icon of its own" (now 12) and
  "says digger in Builder's Town and kart in Turbo Canyon".
- [ ] **Steps 2–4:** red, implement, green; then look at the sticker book, a reward card and the plate of
  each game in the running game.
- [ ] **Step 5: Checkpoint.**

### Task 27: Twelve tickets on the balloon's card

**Files:**
- Modify: `src/styles/sheets.css` (the "eleven tickets" breakpoints and nth-child centring),
  `src/components/ui/screens/WorldPicker.tsx` only if markup must change

- [ ] **Step 1:** Write a Playwright sweep script in the scratchpad (as for eleven tickets) that opens the
  card with every world open and with some locked, at the README's sizes (1,250 sizes from 280×460 to
  1920×1100, plus 280 and 296 px wide), and records: does the list scroll, is any ticket cut off, does any
  star count wrap, are buttons at least 44 px.
- [ ] **Step 2:** Run it before changing anything; list every failing size.
- [ ] **Step 3:** Change the CSS: on upright phones, two tickets side by side where the width allows; twelve
  divides into rows of 6, 4, 3 and 2 with no centred leftovers; re-run the sweep until it passes
  everywhere it passed for eleven.
- [ ] **Step 4: Phase C gate:** `tsc` reports only the Phase D records; lint clean; suite green.

---

## Phase D — Sound

### Task 28: The town's sounds and tune

**Files:**
- Modify: `scripts/generate-sounds.mjs`, `src/game/audio/audio.ts`, `audio.test.ts` (if a count is pinned)
- Generated: `public/audio/*.mp3` (new files only)

**Interfaces:**
- Produces `SfxId`s with `SFX_LEVELS` (all at or below the canyon's loudest, 0.75): `scoop` (soft crunch),
  `pour` (sand pouring), `whirr` (crane motor, gentle), `clonk` (wooden block set down), `clack` (plank
  laid), `creak` (beam swinging), `rumble` (barrel rolling), `gurgle` (water running), `click` (pipe
  turned), `splosh` (fountain), `tock` (truck counting box), and greetings `tailslap` (beaver), `huff`
  (badger), `beakclap` (pelican), `drum` (woodpecker), `oink` (pig), `squeak` (hamster), `sniff` (mole);
  `MusicId` `"music-town"` with `MUSIC_LOOPS["music-town"] = [1000, <loop ms>, true]`; a `townMusic()` tune
  (cheerful, 16 bars, plucked and marimba-like, no drums louder than the canyon's).
- [ ] **Step 1:** Write the generators and the tune; run `pnpm generate:sounds`; confirm every new name has
  an MP3 (`audio.test.ts` "have a file each" passes).
- [ ] **Step 2:** Listen-check by measuring: peak and loudness of each new file no higher than the canyon's
  loudest effect (script in the scratchpad using `ffmpeg -af ebur128`).
- [ ] **Step 3: Checkpoint.**

### Task 29: The director: greetings, game sounds, the digger's hum and the words

**Files:**
- Modify: `src/game/audio/director.ts`, `director.test.ts`

**Interfaces:**
- Produces: `GREETINGS` for the seven species; `PEEPS.beaverkit`; `JOB_SOUNDS.paint = "pour"` (or a
  brush sound if generated); `TUNES.town = "music-town"`; `activitySounds` cases for the six (e.g. digging
  `tip` → `pour` then `tock`; stacking `placed` → `clonk` + `correct`; weighing `tip` → `creak`; rolling
  `roll` → `rumble`; piping `turn` → `click`, `joined` → `gurgle` then `splosh`); `answersCall` and
  `settlesCall` cases; the engine hum in the digger at rate 0.6–1.1 and volume 0.35–0.8 (lower than the
  kart's).
- [ ] **Step 1: Failing tests:** the friends table gains the seven greetings; the music test gains the town;
  "plays every town game's sounds for its events and never a loud one twice in a frame"; "hums lower in the
  digger than in the kart"; "says each town game's words through the voice queue".
- [ ] **Steps 2–5:** red, implement, green, then play each game in the running game with sound captured
  (the scratchpad sound-log hook used for the canyon) and check what plays; **Phase D gate:** `tsc` clean,
  lint clean, suite green.

---

## Phase E — Finish

### Task 30: Play Builder's Town from start to finish in the production build

**Files:** a pilot script in the scratchpad (`town-run.js`, modelled on `canyon-run.js`); fixes in `src`
test-first.

- [ ] **Step 1:** Build (`pnpm build`) and run the pilot at 960×540: fly in from the canyon with 135 stars,
  find all 20 stars, 8 gems and 5 kits, paint the six doors, copy the three tunes, play all three rounds of
  each game (making one wrong move on purpose in each first round), drive the digger about, and race the Cup
  once with the town's friends on the grid.
- [ ] **Step 2:** Record what the pilot saw (events, words, places, time per game, any stuck moment) and
  fix whatever it shows, each fix test-first.
- [ ] **Step 3:** Run it again until clean.

### Task 31: Measure, check and build

- [ ] **Step 1:** Measure the town's draw calls and triangles on every quality and the download of a first
  visit (scratchpad scripts as before); compare with the canyon; reduce anything over budget.
- [ ] **Step 2:** `pnpm lint`, `npx tsc --noEmit -p .`, `npx vitest run --maxWorkers=3`, `pnpm build`,
  `pnpm build:standalone` — all exit 0.
- [ ] **Step 3:** Smoke-test the plain-files build in the stand-in viewer (as for the canyon): land, walk,
  hop into the digger, start Digger Dig, leave; screenshot.

### Task 32: README, playable page, source zip and report

- [ ] **Step 1:** README: Builder's Town section (friends, games, what each teaches, the digger), pictures
  (arrival, each game, the twelve-ticket card), counts (tests, files, sizes, download), the Cup's 63 karts,
  "Adding a world" notes updated; lines under about 100 characters (checked with Python).
- [ ] **Step 2:** Republish the playable page in patch mode to the user's own artifact (list files first),
  check the files' sha256, refresh the source zip.
- [ ] **Step 3:** Report to the user: what was built, the checks run with their results, what was not
  measured (real phones), the link, and the zip path.
