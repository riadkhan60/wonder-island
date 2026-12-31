import { afterEach, describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { CUP_FIELD, racerName } from "@/game/logic/cupField";
import { BOAT_NAMES } from "@/game/logic/harbourWords";
import { bounceHeightIn, jumpHeightIn, tuningIn } from "@/game/logic/locomotion";
import { RACE } from "@/game/logic/loopRace";
import { STAGE_FRIEND, STAGE_MILO, minigameOfHost } from "@/game/logic/minigames";
import { RIVAL_NAMES } from "@/game/logic/pondLaps";
import { slopeDegrees } from "./heights";
import { nearestOnTrack, poseAt, skyLoop } from "./track";
import { BUILDING_GAMES, DRIVING_GAMES, RAILWAY_GAMES, HARBOUR_GAMES, GARDEN_GAMES, CITY_GAMES, CASTLE_GAMES, FUNFAIR_GAMES, AIRFIELD_GAMES, WORLD_IDS, isActionGame, type WorldId } from "./types";
import { ALL_WORLDS, activeWorld, getWorld, isWorldId, setActiveWorld, worldOfNpc } from "./worlds";

afterEach(() => setActiveWorld("forest"));

/**
 * How much there is in each world. The first four are small islands; Dino
 * Valley is about twice as big, with twice the stars and a real mountain;
 * Sunny Savanna is bigger again, and Jungle Falls bigger still. The Stardust
 * Moon is as wide as Jungle Falls, and so is Sparkle Reef, whose highest
 * ground is kept lower so that there is deep water over all of it. Breezy
 * Peaks is as wide again, with one big mountain filling its north: the
 * highest ground of any world, with a gentle way up it on every side. Turbo
 * Canyon is the widest of all and nearly flat, because it is a place for
 * driving: it has more friends than any other world, and more games.
 * Builder's Town is a little smaller than the canyon, with as many friends
 * and games: a green island with a town being built on it. Whistle Junction
 * is as big as the town, and nearly as level, because rails do not like hills.
 * Puffin Harbour is as big again, a ring of land round a bay to sail on.
 * Dewdrop Garden is as wide as the town, and has as much to do. Cogwheel City
 * is the widest but for the canyon, with one small hill: it is a place for
 * hovering about. Storybook Castle is as big as the harbour, with a park to
 * gallop in round its moat. Lantern Fair is as wide as the garden, with room
 * for a marble run right round it. Skylark Airfield is a little wider than
 * even the canyon, because a plane needs room.
 */
const SIZES: Record<WorldId, { stars: number; friends: number; littleOnes: number; gems: number; highest: number }> = {
  forest: { stars: 10, friends: 3, littleOnes: 3, gems: 5, highest: 9 },
  snow: { stars: 10, friends: 3, littleOnes: 3, gems: 5, highest: 9 },
  beach: { stars: 10, friends: 3, littleOnes: 3, gems: 5, highest: 9 },
  meadow: { stars: 10, friends: 3, littleOnes: 3, gems: 5, highest: 9 },
  valley: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 12 },
  savanna: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 12 },
  jungle: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 12 },
  moon: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 12 },
  reef: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 9 },
  peaks: { stars: 20, friends: 5, littleOnes: 5, gems: 8, highest: 24 },
  canyon: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  town: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  railway: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  harbour: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  garden: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  city: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  castle: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  funfair: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
  airfield: { stars: 20, friends: 7, littleOnes: 5, gems: 8, highest: 12 },
};

describe("the worlds", () => {
  it("lists every world once, Rainbow Forest first", () => {
    expect(ALL_WORLDS.map((w) => w.id)).toEqual([...WORLD_IDS]);
    expect(ALL_WORLDS[0].name).toBe("Rainbow Forest");
    expect(ALL_WORLDS[1].name).toBe("Snowflake Hills");
    expect(ALL_WORLDS[2].name).toBe("Seashell Bay");
    expect(ALL_WORLDS[3].name).toBe("Maple Meadow");
    expect(ALL_WORLDS[4].name).toBe("Dino Valley");
    expect(ALL_WORLDS[5].name).toBe("Sunny Savanna");
    expect(ALL_WORLDS[6].name).toBe("Jungle Falls");
    expect(ALL_WORLDS[7].name).toBe("Stardust Moon");
    expect(ALL_WORLDS[8].name).toBe("Sparkle Reef");
    expect(ALL_WORLDS[9].name).toBe("Breezy Peaks");
    expect(ALL_WORLDS[10].name).toBe("Turbo Canyon");
    expect(ALL_WORLDS[11].name).toBe("Builder's Town");
    expect(ALL_WORLDS[12].name).toBe("Whistle Junction");
    expect(ALL_WORLDS[13].name).toBe("Puffin Harbour");
    expect(ALL_WORLDS[14].name).toBe("Dewdrop Garden");
    expect(ALL_WORLDS[15].name).toBe("Cogwheel City");
    expect(ALL_WORLDS[16].name).toBe("Storybook Castle");
    expect(ALL_WORLDS[17].name).toBe("Lantern Fair");
    expect(ALL_WORLDS[18].name).toBe("Skylark Airfield");
  });

  it("makes the fifth world about twice as big as the ones before it", () => {
    const [, , , meadow, valley] = ALL_WORLDS;
    const area = (radius: number) => Math.PI * radius * radius;
    expect(area(valley.config.islandRadius) / area(meadow.config.islandRadius)).toBeGreaterThan(1.9);
    expect(valley.stars.length).toBe(meadow.stars.length * 2);
    expect(valley.puzzles.length).toBe(meadow.puzzles.length * 2);
    expect(valley.npcs.length).toBeGreaterThan(meadow.npcs.length);
    expect(valley.mission.littleOnes.length).toBeGreaterThan(meadow.mission.littleOnes.length);
  });

  it("makes the sixth world the biggest yet, with as much to do as Dino Valley", () => {
    const valley = getWorld("valley");
    const savanna = getWorld("savanna");
    expect(savanna.config.islandRadius).toBeGreaterThan(valley.config.islandRadius);
    expect(savanna.config.size).toBeGreaterThan(valley.config.size);
    // The ground grid is as fine as Dino Valley's, give or take a little.
    expect(savanna.config.size / savanna.config.segments).toBeLessThan((valley.config.size / valley.config.segments) * 1.02);
    expect(savanna.stars.length).toBe(valley.stars.length);
    expect(savanna.puzzles.length).toBe(valley.puzzles.length);
    expect(savanna.npcs.length).toBe(valley.npcs.length);
    expect(savanna.mission.littleOnes.length).toBe(valley.mission.littleOnes.length);
    expect(savanna.hunt?.items.length).toBe(valley.hunt?.items.length);
    expect(savanna.job.spots.length).toBe(valley.job.spots.length);
    expect(savanna.chimes.length).toBe(valley.chimes.length);
  });

  it("makes the seventh world bigger again, with as much to do as Sunny Savanna", () => {
    const savanna = getWorld("savanna");
    const jungle = getWorld("jungle");
    expect(jungle.config.islandRadius).toBeGreaterThan(savanna.config.islandRadius);
    expect(jungle.config.size).toBeGreaterThan(savanna.config.size);
    // The ground grid is as fine as the savanna's, give or take a little.
    expect(jungle.config.size / jungle.config.segments).toBeLessThan((savanna.config.size / savanna.config.segments) * 1.02);
    expect(jungle.stars.length).toBe(savanna.stars.length);
    expect(jungle.puzzles.length).toBe(savanna.puzzles.length);
    expect(jungle.npcs.length).toBe(savanna.npcs.length);
    expect(jungle.mission.littleOnes.length).toBe(savanna.mission.littleOnes.length);
    expect(jungle.hunt?.items.length).toBe(savanna.hunt?.items.length);
    expect(jungle.job.spots.length).toBe(savanna.job.spots.length);
    expect(jungle.chimes.length).toBe(savanna.chimes.length);
  });

  it("makes the eighth world as wide as Jungle Falls, with as much to do", () => {
    const jungle = getWorld("jungle");
    const moon = getWorld("moon");
    expect(moon.config.islandRadius).toBe(jungle.config.islandRadius);
    expect(moon.config.size).toBe(jungle.config.size);
    expect(moon.config.segments).toBe(jungle.config.segments);
    expect(moon.stars.length).toBe(jungle.stars.length);
    expect(moon.puzzles.length).toBe(jungle.puzzles.length);
    expect(moon.npcs.length).toBe(jungle.npcs.length);
    expect(moon.mission.littleOnes.length).toBe(jungle.mission.littleOnes.length);
    expect(moon.hunt?.items.length).toBe(jungle.hunt?.items.length);
    expect(moon.job.spots.length).toBe(jungle.job.spots.length);
    expect(moon.chimes.length).toBe(jungle.chimes.length);
  });

  it("makes the ninth world as wide as the moon, with as much to do", () => {
    const moon = getWorld("moon");
    const reef = getWorld("reef");
    expect(reef.config.islandRadius).toBe(moon.config.islandRadius);
    expect(reef.config.size).toBe(moon.config.size);
    expect(reef.config.segments).toBe(moon.config.segments);
    expect(reef.stars.length).toBe(moon.stars.length);
    expect(reef.puzzles.length).toBe(moon.puzzles.length);
    expect(reef.npcs.length).toBe(moon.npcs.length);
    expect(reef.mission.littleOnes.length).toBe(moon.mission.littleOnes.length);
    expect(reef.hunt?.items.length).toBe(moon.hunt?.items.length);
    expect(reef.job.spots.length).toBe(moon.job.spots.length);
    expect(reef.chimes.length).toBe(moon.chimes.length);
  });

  it("makes the tenth world as wide as the reef, with as much to do", () => {
    const reef = getWorld("reef");
    const peaks = getWorld("peaks");
    expect(peaks.config.islandRadius).toBe(reef.config.islandRadius);
    expect(peaks.config.size).toBe(reef.config.size);
    expect(peaks.config.segments).toBe(reef.config.segments);
    expect(peaks.stars.length).toBe(reef.stars.length);
    expect(peaks.puzzles.length).toBe(reef.puzzles.length);
    expect(peaks.npcs.length).toBe(reef.npcs.length);
    expect(peaks.mission.littleOnes.length).toBe(reef.mission.littleOnes.length);
    expect(peaks.hunt?.items.length).toBe(reef.hunt?.items.length);
    expect(peaks.job.spots.length).toBe(reef.job.spots.length);
    expect(peaks.chimes.length).toBe(reef.chimes.length);
  });

  it("makes the eleventh world wider than all but the airfield, and gives every world from it on six games and seven friends", () => {
    const canyon = getWorld("canyon");
    const town = getWorld("town");
    const railway = getWorld("railway");
    const harbour = getWorld("harbour");
    const garden = getWorld("garden");
    const city = getWorld("city");
    const castle = getWorld("castle");
    const funfair = getWorld("funfair");
    const airfield = getWorld("airfield");
    // A plane needs still more room than a kart, but not a lot of it: the rest is sky.
    expect(airfield.config.islandRadius).toBeGreaterThan(canyon.config.islandRadius);
    expect(airfield.config.islandRadius).toBeLessThan(canyon.config.islandRadius * 1.05);
    for (const world of ALL_WORLDS) {
      if (world === canyon || world === airfield) continue;
      expect(canyon.config.islandRadius, world.id).toBeGreaterThan(world.config.islandRadius);
      if (world === town || world === railway || world === harbour || world === garden || world === city || world === castle || world === funfair) continue;
      expect(world.puzzles.length, world.id).toBeLessThan(6);
      expect(world.npcs.length, world.id).toBeLessThan(7);
    }
    const peaks = getWorld("peaks");
    for (const big of [canyon, town, railway, harbour, garden, city, castle, funfair, airfield]) {
      expect(big.puzzles, big.id).toHaveLength(6);
      expect(big.npcs, big.id).toHaveLength(7);
      // As much else to do as in the big worlds before them.
      expect(big.stars.length, big.id).toBe(peaks.stars.length);
      expect(big.mission.littleOnes.length, big.id).toBe(peaks.mission.littleOnes.length);
      expect(big.hunt?.items.length, big.id).toBe(peaks.hunt?.items.length);
      expect(big.job.spots.length, big.id).toBe(peaks.job.spots.length);
      expect(big.chimes.length, big.id).toBe(peaks.chimes.length);
    }
    // The town is still a big island, as wide as the mountain's.
    expect(town.config.islandRadius).toBeGreaterThanOrEqual(peaks.config.islandRadius);
    expect(railway.config.islandRadius).toBeGreaterThanOrEqual(town.config.islandRadius);
  });

  it("plays the games of the worlds from the mountain on out in the world, and every other world's on play mats", () => {
    for (const world of ALL_WORLDS) {
      const out = world.puzzles.filter(isActionGame);
      if (world.id === "peaks") {
        expect(out).toEqual(["racing", "flying", "climbing", "herding"]);
        expect(world.courses, world.id).toBeDefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "canyon") {
        // Every one of them is a game for the kart.
        expect(out).toEqual([...DRIVING_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.drive, world.id).toBeDefined();
        expect(world.courses, world.id).toBeUndefined();
      } else if (world.id === "town") {
        // Every one of them is a building game, played on its own ground in the town.
        expect(out).toEqual([...BUILDING_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "railway") {
        // Every one of them is played on the rails or beside them.
        expect(out).toEqual([...RAILWAY_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "harbour") {
        // Two are sailed in the boat, and four played on the quay.
        expect(out).toEqual([...HARBOUR_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "garden") {
        // One is flown on a dragonfly, and the others are played at places of their own in the garden.
        expect(out).toEqual([...GARDEN_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "city") {
        // One is a race in the hover racer, round a road of the city's own, and the others are played at places in the streets.
        expect(out).toEqual([...CITY_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeDefined();
      } else if (world.id === "castle") {
        // Two are ridden on the pony, and four played on foot about the castle.
        expect(out).toEqual([...CASTLE_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "funfair") {
        // One is rolled in a ball round the marble run, and the others are played at the fair's own stands.
        expect(out).toEqual([...FUNFAIR_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else if (world.id === "airfield") {
        // Four are flown in the plane, and two played on the ground beside the tower and the cargo plane.
        expect(out).toEqual([...AIRFIELD_GAMES]);
        expect(world.puzzles).toEqual(out);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      } else {
        expect(out, world.id).toEqual([]);
        expect(world.courses, world.id).toBeUndefined();
        expect(world.drive, world.id).toBeUndefined();
      }
    }
  });

  it("parks the kart on dry, level ground beside its circuit, pointing along the pit lane", () => {
    const canyon = getWorld("canyon");
    const { bay, circuit } = canyon.drive!;
    expect(bay.y).toBeCloseTo(canyon.terrainHeight(bay.x, bay.z), 5);
    expect(bay.y).toBeGreaterThan(0.8);
    expect(slopeDegrees(canyon.terrainHeight, bay.x, bay.z)).toBeLessThan(3);
    // A short walk from where Milo starts, so the kart is the first thing a child finds.
    expect(Math.hypot(bay.x - canyon.spawn.x, bay.z - canyon.spawn.z)).toBeLessThan(26);
    expect(circuit.corners.length).toBeGreaterThanOrEqual(8);
    expect(circuit.halfWidth).toBeGreaterThanOrEqual(4.5);
  });

  it("pulls half as hard on the moon and under the sea, and as hard as ever everywhere else", () => {
    for (const world of ALL_WORLDS) {
      if (world.id === "moon" || world.id === "reef") continue;
      expect(world.gravity, world.id).toBeUndefined();
      // In the garden the camera looks up a little more too, at the heads of the giant flowers.
      if (world.id !== "garden") expect(world.cameraPitch, world.id).toBeUndefined();
      expect(jumpHeightIn(world), world.id).toBeCloseTo((PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity), 9);
    }
    const moon = getWorld("moon");
    expect(moon.gravity).toBe(0.5);
    expect(jumpHeightIn(moon)).toBeCloseTo(2 * jumpHeightIn(getWorld("forest")), 9);
    // The camera looks up a little more there, at the stars and the Earth, but still down at Milo.
    expect(moon.cameraPitch).toBeGreaterThan(0.2);
    expect(moon.cameraPitch).toBeLessThan(0.4);
    const garden = getWorld("garden");
    expect(garden.cameraPitch).toBeGreaterThan(CAMERA.minPitch);
    expect(garden.cameraPitch).toBeLessThan(0.3);
    // Water holds Milo up as the moon's weak pull does: the same slow, floaty jump.
    const reef = getWorld("reef");
    expect(reef.gravity).toBe(0.5);
    expect(jumpHeightIn(reef)).toBeCloseTo(jumpHeightIn(moon), 9);
    expect(reef.cameraPitch).toBeUndefined();
  });

  it("lets Milo swim under the sea, and nowhere else", () => {
    for (const world of ALL_WORLDS) {
      if (world.id === "reef") continue;
      expect(world.swim, world.id).toBeUndefined();
      expect(tuningIn(world).swimCeiling, world.id).toBeUndefined();
    }
    const reef = getWorld("reef");
    expect(reef.swim).toBeDefined();
    expect(tuningIn(reef).swimCeiling).toBe(reef.swim!.ceiling);
    // He sinks far more slowly than he falls, so letting go of the button is never a fright.
    expect(tuningIn(reef).maxFallSpeed).toBeLessThan(tuningIn(getWorld("moon")).maxFallSpeed / 4);
  });

  it("opens the first world at once and each later world after more stars", () => {
    expect(ALL_WORLDS).toHaveLength(19);
    expect(ALL_WORLDS[0].unlockStars).toBe(0);
    for (let i = 1; i < ALL_WORLDS.length; i++) {
      expect(ALL_WORLDS[i].unlockStars).toBeGreaterThan(ALL_WORLDS[i - 1].unlockStars);
      // A world can always be opened with the stars of the worlds before it.
      const starsBefore = ALL_WORLDS.slice(0, i).reduce((sum, w) => sum + w.stars.length, 0);
      expect(ALL_WORLDS[i].unlockStars).toBeLessThanOrEqual(starsBefore);
    }
  });

  it("hides gems in every world: a bonus hunt in the four small ones, and as part of the world in the big ones", () => {
    for (const id of ["forest", "snow", "beach", "meadow"] as const) {
      const hunt = getWorld(id).hunt;
      expect(hunt?.kind, id).toBe("gem");
      // Added in a later update, when these worlds could already be finished: finishing one never depends on them.
      expect(hunt?.bonus, id).toBe(true);
    }
    for (const id of ["valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"] as const) {
      expect(getWorld(id).hunt?.kind, id).toBe("gem");
      expect(getWorld(id).hunt?.bonus, id).toBeUndefined();
    }
  });

  it("starts in Rainbow Forest and follows Milo when he travels", () => {
    expect(activeWorld().id).toBe("forest");
    setActiveWorld("snow");
    expect(activeWorld()).toBe(getWorld("snow"));
  });

  it("tells a world id from anything else", () => {
    expect(isWorldId("snow")).toBe(true);
    expect(isWorldId("beach")).toBe(true);
    expect(isWorldId("meadow")).toBe(true);
    expect(isWorldId("valley")).toBe(true);
    expect(isWorldId("savanna")).toBe(true);
    expect(isWorldId("jungle")).toBe(true);
    expect(isWorldId("moon")).toBe(true);
    expect(isWorldId("reef")).toBe(true);
    expect(isWorldId("peaks")).toBe(true);
    expect(isWorldId("canyon")).toBe(true);
    expect(isWorldId("town")).toBe(true);
    expect(isWorldId("railway")).toBe(true);
    expect(isWorldId("harbour")).toBe(true);
    expect(isWorldId("city")).toBe(true);
    expect(isWorldId("castle")).toBe(true);
    expect(isWorldId("funfair")).toBe(true);
    expect(isWorldId("airfield")).toBe(true);
    expect(isWorldId("mars")).toBe(false);
    expect(isWorldId(7)).toBe(false);
  });

  it("gives every star, friend, little one and treasure a name used in no other world", () => {
    const ids = ALL_WORLDS.flatMap((w) => [
      ...w.stars.map((s) => s.id),
      ...w.npcs.map((n) => n.id),
      ...w.mission.littleOnes.map((l) => l.id),
      ...w.puzzles,
      ...(w.hunt?.items ?? []).map((t) => t.id),
      ...w.chimes.map((c) => c.id),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("calls no two of the friends, little ones, racers, boats and engines by the same name", () => {
    const names = [
      ...CUP_FIELD.map(racerName),
      ...ALL_WORLDS.flatMap((w) => w.mission.littleOnes.map((little) => little.name)),
      ...Object.values(BOAT_NAMES),
      ...Object.values(RIVAL_NAMES),
      ...RACE.rivals.map((engine) => engine.id),
      // The friends who have no kart of their own in the Cup yet, Milo's pony and his plane.
      ...ALL_WORLDS.flatMap((w) => w.npcs.map((npc) => npc.name.split(" ")[0])).filter((name) => !CUP_FIELD.map(racerName).includes(name)),
      "Domino",
      "Buttercup",
    ].map((name) => name.toLowerCase());
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it("knows what Milo walks on in each world", () => {
    expect(getWorld("forest").ground).toBe("grass");
    expect(getWorld("snow").ground).toBe("snow");
    expect(getWorld("beach").ground).toBe("sand");
    expect(getWorld("meadow").ground).toBe("leaves");
    expect(getWorld("valley").ground).toBe("grass");
    expect(getWorld("savanna").ground).toBe("grass");
    expect(getWorld("jungle").ground).toBe("grass");
    expect(getWorld("moon").ground).toBe("dust");
    expect(getWorld("reef").ground).toBe("sand");
    expect(getWorld("peaks").ground).toBe("grass");
    expect(getWorld("canyon").ground).toBe("sand");
    expect(getWorld("town").ground).toBe("grass");
    expect(getWorld("railway").ground).toBe("grass");
    expect(getWorld("harbour").ground).toBe("grass");
    expect(getWorld("garden").ground).toBe("grass");
    expect(getWorld("city").ground).toBe("grass");
    expect(getWorld("castle").ground).toBe("grass");
    expect(getWorld("funfair").ground).toBe("grass");
    expect(getWorld("airfield").ground).toBe("grass");
  });

  it("knows where the ground changes underfoot, in the one world where it does", () => {
    for (const world of ALL_WORLDS) if (world.id !== "peaks") expect(world.groundAt, world.id).toBeUndefined();
    const peaks = getWorld("peaks");
    // Grass in the village, snow on the summit.
    expect(peaks.groundAt!(peaks.spawn.x, peaks.spawn.z)).toBe("grass");
    expect(peaks.groundAt!(0, -26)).toBe("snow");
    // The sled run is snowy all the way down, even where the meadow round it is green.
    const run = peaks.courses!.sledRun;
    const end = run.line[run.line.length - 1];
    expect(peaks.groundAt!(end.x, end.z)).toBe("snow");
    expect(peaks.groundAt!(end.x + 12, end.z)).toBe("grass");
  });

  it("finds the world a friend lives in", () => {
    expect(worldOfNpc("bruno").id).toBe("forest");
    expect(worldOfNpc("penny").id).toBe("snow");
    expect(worldOfNpc("tilly").id).toBe("beach");
    expect(worldOfNpc("hattie").id).toBe("meadow");
    expect(worldOfNpc("tessa").id).toBe("valley");
    expect(worldOfNpc("rory").id).toBe("valley");
    expect(worldOfNpc("ellie").id).toBe("savanna");
    expect(worldOfNpc("mika").id).toBe("savanna");
    expect(worldOfNpc("lulu").id).toBe("jungle");
    expect(worldOfNpc("sasha").id).toBe("jungle");
    expect(worldOfNpc("mimi").id).toBe("moon");
    expect(worldOfNpc("dusty").id).toBe("moon");
    expect(worldOfNpc("simon").id).toBe("reef");
    expect(worldOfNpc("polly").id).toBe("reef");
    expect(worldOfNpc("ruby").id).toBe("peaks");
    expect(worldOfNpc("lola").id).toBe("peaks");
    expect(worldOfNpc("juno").id).toBe("canyon");
    expect(worldOfNpc("arlo").id).toBe("canyon");
    expect(worldOfNpc("bea").id).toBe("town");
    expect(worldOfNpc("wilf").id).toBe("town");
    expect(worldOfNpc("daphne").id).toBe("railway");
    expect(worldOfNpc("freddie").id).toBe("railway");
    expect(worldOfNpc("marnie").id).toBe("harbour");
    expect(worldOfNpc("winnie").id).toBe("harbour");
    expect(worldOfNpc("lacey").id).toBe("garden");
    expect(worldOfNpc("ember").id).toBe("garden");
    expect(worldOfNpc("kora").id).toBe("city");
    expect(worldOfNpc("iris").id).toBe("city");
    expect(worldOfNpc("esme").id).toBe("castle");
    expect(worldOfNpc("pandora").id).toBe("castle");
    expect(worldOfNpc("vera").id).toBe("funfair");
    expect(worldOfNpc("nina").id).toBe("funfair");
    expect(worldOfNpc("suki").id).toBe("airfield");
    expect(worldOfNpc("rufus").id).toBe("airfield");
    expect(() => getWorld("forest").npc("penny")).toThrow();
  });
});

describe.each(ALL_WORLDS.map((world) => [world.name, world] as const))("%s", (_name, world) => {
  const h = world.terrainHeight;
  const { spawn, stars, npcs, mission, steps, bouncers } = world;
  const size = SIZES[world.id];
  /** How far from the middle the land goes, roughly. */
  const land = world.config.islandRadius;
  /** How high a jump carries Milo here: twice as high on the moon and under the sea as anywhere else. */
  const jumpHeight = jumpHeightIn(world);
  /** Highest point the centre of Milo's body reaches with a plain jump from `floorY`. */
  const jumpApex = (floorY: number) => floorY + PLAYER.centerHeight + jumpHeight;

  describe("island", () => {
    it("keeps the spawn point on dry land", () => {
      expect(h(spawn.x, spawn.z)).toBeGreaterThan(0.8);
    });

    it("drops below sea level outside the island on every side", () => {
      const far = world.config.size / 2 - 2;
      for (const [x, z] of [[far, 0], [-far, 0], [0, far], [0, -far], [far, far], [-far, -far]]) {
        expect(h(x, z)).toBeLessThan(-1);
      }
    });

    it("has hills, but never rises above a child-friendly height", () => {
      let max = -Infinity;
      const reach = Math.max(60, land + 8);
      for (let x = -reach; x <= reach; x += 1.5) {
        for (let z = -reach; z <= reach; z += 1.5) max = Math.max(max, h(x, z));
      }
      expect(max).toBeGreaterThan(4);
      expect(max).toBeLessThan(size.highest);
    });

    it("keeps every slope on dry inland ground gentle enough to climb", () => {
      let steepest = 0;
      let where = "";
      const reach = Math.max(50, land + 6);
      for (let x = -reach; x <= reach; x += 1) {
        for (let z = -reach; z <= reach; z += 1) {
          if (h(x, z) < 0.3) continue;
          const slope = slopeDegrees(h, x, z);
          if (slope > steepest) {
            steepest = slope;
            where = `${x},${z}`;
          }
        }
      }
      expect(steepest, `steepest slope at ${where}`).toBeLessThan(40);
    });

    it("looks up the ground quickly and close to the true surface", () => {
      const reach = Math.max(40, Math.floor(land * 0.9));
      for (let i = 0; i < 200; i++) {
        const x = -reach + ((i * 37) % (reach * 2)) + 0.37;
        const z = -reach + ((i * 53) % (reach * 2)) + 0.61;
        expect(Math.abs(world.groundHeight(x, z) - h(x, z)), `${x},${z}`).toBeLessThan(0.25);
      }
    });

    it("only calls flat ground slippery", () => {
      for (let x = -land; x <= land; x += 1.5) {
        for (let z = -land; z <= land; z += 1.5) {
          if (world.slippery(x, z)) expect(slopeDegrees(h, x, z), `${x},${z}`).toBeLessThan(3);
        }
      }
    });
  });

  describe("stars", () => {
    it("places exactly as many stars as the world is meant to have, with unique ids", () => {
      expect(stars).toHaveLength(size.stars);
      expect(new Set(stars.map((s) => s.id)).size).toBe(size.stars);
    });

    it("puts the first star straight ahead of the spawn point, within a short walk", () => {
      const [dx, dz] = [stars[0].x - spawn.x, stars[0].z - spawn.z];
      // Ahead is where he looks as he lands: firstStar.test.ts walks there.
      const [forwards, aside] = [dx * Math.sin(spawn.yaw) + dz * Math.cos(spawn.yaw), dx * Math.cos(spawn.yaw) - dz * Math.sin(spawn.yaw)];
      expect(Math.abs(aside)).toBeLessThan(0.1);
      expect(forwards).toBeGreaterThan(3);
      expect(forwards).toBeLessThan(10);
    });

    it("keeps every star above walkable ground, never out at sea", () => {
      // A star that is caught from a boat hangs over the water: the sailing test below looks after those. So do some of the plane's. A jetty over deep water is as good as ground.
      const overWater = (star: (typeof stars)[number]) => star.ride === "sailing" || (world.id === "airfield" && star.ride === "flying");
      for (const star of stars) if (!overWater(star)) expect(world.supportHeight(star.x, star.z), star.id).toBeGreaterThan(world.config.deepWaterLimit);
    });

    it("hangs stars over the water only in the harbour, where there is a boat to catch them from", () => {
      const sailed = stars.filter((star) => star.ride === "sailing");
      expect(sailed).toHaveLength(world.id === "harbour" ? 3 : 0);
      for (const star of sailed) expect(h(star.x, star.z), star.id).toBeLessThan(world.config.deepWaterLimit - 0.5);
    });

    it("hangs stars over hedges only in the castle's park, where there is a pony to leap them on", () => {
      const ridden = stars.filter((star) => star.ride === "riding");
      expect(ridden).toHaveLength(world.id === "castle" ? 3 : 0);
      // Out of reach of a jump from the ground beneath it, so a child knows it is a star for the pony.
      for (const star of ridden) expect(star.y - jumpApex(world.supportHeight(star.x, star.z)), star.id).toBeGreaterThan(PLAYER.collectRadius);
    });

    it("floats every star above whatever Milo stands on there", () => {
      for (const star of stars) expect(star.y - (star.ride === "sailing" ? 0 : world.supportHeight(star.x, star.z)), star.id).toBeGreaterThan(0.9);
    });

    it("makes every star reachable by standing, jumping or bouncing, or, under the sea, by swimming", () => {
      for (const star of stars) {
        if (star.ride) continue;
        const floor = world.supportHeight(star.x, star.z);
        const bouncer = bouncers.find((b) => Math.hypot(b.x - star.x, b.z - star.z) < b.capRadius);
        const apex = bouncer
          ? bouncer.y + bouncer.capHeight + PLAYER.centerHeight + bounceHeightIn(world, bouncer.bounceSpeed)
          : jumpApex(floor);
        // Where Milo swims, the middle of his body gets as high as the water lets his feet go, wherever he is.
        const reach = world.swim ? Math.max(apex, world.swim.ceiling + PLAYER.centerHeight) : apex;
        expect(star.y - reach, `${star.id} is too high`).toBeLessThan(PLAYER.collectRadius * 0.8);
      }
    });

    it("keeps every star well under the top of the water, in a world where Milo swims", () => {
      if (!world.swim) return;
      for (const star of stars) expect(star.y, star.id).toBeLessThan(world.swim.ceiling - 1.5);
      // And there is water to swim in over all of the ground: more than two jumps' worth.
      for (const star of stars) expect(world.swim.ceiling - h(star.x, star.z), star.id).toBeGreaterThan(jumpHeight * 2);
    });

    it("puts the stars that are out of reach on foot on the eagle's loop, in a world with an eagle", () => {
      const sky = stars.filter((star) => star.ride === "flying");
      if (world.id === "garden") {
        // The garden's are on its tall pots, and flown up to by a child who steers.
        const pots = steps.filter((step) => step.ride === "flying");
        expect(sky).toHaveLength(pots.length);
        for (const star of sky) expect(pots.some((pot) => pot.x === star.x && pot.z === star.z), star.id).toBe(true);
        return;
      }
      if (world.id === "airfield") {
        // The airfield's are for a child in a plane of their own, who steers wherever they like: high over land and sea, and out of reach of any jump.
        expect(sky).toHaveLength(5);
        for (const star of sky) expect(star.y - jumpApex(Math.max(0, world.supportHeight(star.x, star.z))), star.id).toBeGreaterThan(PLAYER.collectRadius + 0.9);
        return;
      }
      if (!world.courses) {
        expect(sky).toEqual([]);
        return;
      }
      expect(sky.length).toBeGreaterThanOrEqual(2);
      const loop = skyLoop(world.courses.skyRoute.loop);
      for (const star of sky) {
        const near = nearestOnTrack(loop, star.x, star.z)!;
        expect(near.distance, star.id).toBeLessThan(0.5);
        expect(Math.abs(poseAt(loop, near.along).y - star.y), star.id).toBeLessThan(0.5);
        // Far out of reach from the ground, so a child knows it is a star for flying to.
        expect(star.y - jumpApex(world.supportHeight(star.x, star.z)), star.id).toBeGreaterThan(5);
      }
    });

    it("hangs a star in the air past a ramp only in a world with a kart to fly off it", () => {
      const flown = stars.filter((star) => star.ride === "driving");
      if (!world.drive) {
        expect(flown).toEqual([]);
        return;
      }
      expect(flown.length).toBeGreaterThanOrEqual(1);
      // Out of reach of a jump from the ground beneath it, so a child knows it is a star for the kart.
      for (const star of flown) expect(star.y - jumpApex(world.supportHeight(star.x, star.z)), star.id).toBeGreaterThan(PLAYER.collectRadius);
    });

    it("hangs a star on a cloud only in a world with a fan to blow Milo up to it", () => {
      const blown = stars.filter((star) => star.ride === "fan");
      expect(blown).toHaveLength(world.fans ? 1 : 0);
      for (const star of blown) expect(world.clouds!.some((cloud) => Math.hypot(cloud.x - star.x, cloud.z - star.z) < cloud.radius && Math.abs(star.y - cloud.y - 1.2) < 1e-6), star.id).toBe(true);
    });

    it("has one star that really needs a bounce or a swim", () => {
      const needsBounce = stars.filter((star) => !star.ride && star.y - jumpApex(h(star.x, star.z)) > PLAYER.collectRadius);
      expect(needsBounce.length).toBeGreaterThanOrEqual(1);
    });

    it("spreads the stars out so there is something to find all over the island", () => {
      for (let i = 0; i < stars.length; i++) {
        for (let j = i + 1; j < stars.length; j++) {
          const d = Math.hypot(stars[i].x - stars[j].x, stars[i].z - stars[j].z);
          expect(d, `${stars[i].id} vs ${stars[j].id}`).toBeGreaterThan(8);
        }
      }
      expect(stars.filter((s) => s.z < -12).length).toBeGreaterThanOrEqual(2);
      expect(stars.filter((s) => s.z > 5).length).toBeGreaterThanOrEqual(3);
    });

    it("gives every star a short hint to read aloud", () => {
      for (const star of stars) {
        expect(star.hint.length, star.id).toBeGreaterThan(10);
        expect(star.hint.length, star.id).toBeLessThanOrEqual(60);
      }
    });
  });

  describe("friends", () => {
    it("has its animal friends standing on the ground", () => {
      expect(npcs).toHaveLength(size.friends);
      for (const npc of npcs) {
        expect(npc.y).toBeCloseTo(h(npc.x, npc.z), 5);
        expect(npc.y, npc.id).toBeGreaterThan(0.8);
        expect(world.npc(npc.id)).toBe(npc);
      }
    });

    it("gives the mission friend no play mat, and each other friend a flat one unless their game is played out in the world", () => {
      const host = world.npc(mission.host);
      expect(host.stage).toBeUndefined();
      const hosts = npcs.filter((n) => n.id !== mission.host);
      expect(hosts).toHaveLength(world.puzzles.length);
      for (const npc of hosts) {
        const game = minigameOfHost(npc.id);
        expect(game && world.puzzles.includes(game), npc.id).toBe(true);
        if (isActionGame(game!)) {
          expect(npc.stage, npc.id).toBeUndefined();
          continue;
        }
        const stage = npc.stage!;
        expect(stage.y).toBeCloseTo(h(stage.x, stage.z), 5);
        for (let a = 0; a < 8; a++) {
          const x = stage.x + Math.cos((a * Math.PI) / 4) * 3.6;
          const z = stage.z + Math.sin((a * Math.PI) / 4) * 3.6;
          expect(slopeDegrees(h, x, z), `${npc.id} mat`).toBeLessThan(6);
          expect(Math.abs(h(x, z) - stage.y), `${npc.id} mat`).toBeLessThan(0.3);
        }
      }
    });

    it("stands each game's friend at the back of the play mat, where the games leave room for them", () => {
      for (const npc of npcs.filter((n) => n.stage)) {
        expect(npc.x - npc.stage!.x, npc.id).toBeCloseTo(STAGE_FRIEND.x, 5);
        expect(npc.z - npc.stage!.z, npc.id).toBeCloseTo(STAGE_FRIEND.z, 5);
      }
    });

    it("has level ground beside each of those friends, where Milo stands to watch", () => {
      for (const npc of npcs.filter((n) => n.stage)) {
        const stage = npc.stage!;
        const x = stage.x + STAGE_MILO.x;
        const z = stage.z + STAGE_MILO.z;
        expect(Math.abs(h(x, z) - stage.y), npc.id).toBeLessThan(0.3);
        expect(slopeDegrees(h, x, z), npc.id).toBeLessThan(8);
      }
    });

    it("hides its little ones on dry, gentle ground", () => {
      expect(mission.littleOnes).toHaveLength(size.littleOnes);
      expect(new Set(mission.littleOnes.map((l) => l.id)).size).toBe(size.littleOnes);
      for (const little of mission.littleOnes) {
        expect(h(little.x, little.z), little.id).toBeGreaterThan(0.5);
        expect(slopeDegrees(h, little.x, little.z), little.id).toBeLessThan(20);
        expect(world.slippery(little.x, little.z), little.id).toBe(false);
      }
    });

    it("keeps the little ones away from their grown-up and the start, so finding them is a real search", () => {
      const host = world.npc(mission.host);
      for (const little of mission.littleOnes) {
        expect(Math.hypot(little.x - host.x, little.z - host.z), little.id).toBeGreaterThan(12);
        expect(Math.hypot(little.x - spawn.x, little.z - spawn.z), little.id).toBeGreaterThan(10);
      }
    });
  });

  describe("treasures and musical stones", () => {
    const treasures = world.hunt?.items ?? [];
    const chimes = world.chimes;

    it("hides every treasure on ground Milo can walk to, within a plain jump", () => {
      expect(treasures).toHaveLength(size.gems);
      expect(new Set(treasures.map((t) => t.id)).size).toBe(treasures.length);
      for (const treasure of treasures) {
        expect(h(treasure.x, treasure.z), treasure.id).toBeGreaterThan(world.config.deepWaterLimit);
        const floor = world.supportHeight(treasure.x, treasure.z);
        expect(treasure.y - floor, treasure.id).toBeGreaterThan(0.5);
        expect(treasure.y - jumpApex(floor), `${treasure.id} is too high`).toBeLessThan(PLAYER.collectRadius * 0.8);
      }
    });

    it("keeps every treasure away from the stars and from the other treasures, so each is a find of its own", () => {
      for (const [i, treasure] of treasures.entries()) {
        for (const star of stars) {
          expect(Math.hypot(treasure.x - star.x, treasure.z - star.z), `${treasure.id} vs ${star.id}`).toBeGreaterThan(4);
        }
        for (const other of treasures.slice(i + 1)) {
          expect(Math.hypot(treasure.x - other.x, treasure.z - other.z), `${treasure.id} vs ${other.id}`).toBeGreaterThan(10);
        }
      }
    });

    it("hides no treasure in the house, on the balloon's landing place, on a play mat or on something bouncy", () => {
      for (const treasure of treasures) {
        const from = (place: { x: number; z: number }) => Math.hypot(treasure.x - place.x, treasure.z - place.z);
        expect(from(world.home) - world.home.radius, `${treasure.id} vs the house`).toBeGreaterThan(1);
        expect(from(world.balloon) - world.balloon.radius, `${treasure.id} vs the balloon`).toBeGreaterThan(1);
        expect(from(spawn), `${treasure.id} vs the start`).toBeGreaterThan(8);
        for (const npc of npcs) {
          expect(from(npc), `${treasure.id} vs ${npc.id}`).toBeGreaterThan(4);
          // A game is played with nothing else to look at: no gem glitters on a mat or beside one.
          if (npc.stage) expect(from(npc.stage), `${treasure.id} vs ${npc.id}'s play mat`).toBeGreaterThan(8);
        }
        for (const little of mission.littleOnes) expect(from(little), `${treasure.id} vs ${little.id}`).toBeGreaterThan(4);
        // Beside a bouncer is a fine hiding place; on top of one Milo would be thrown past it.
        for (const bouncer of bouncers) expect(from(bouncer) - bouncer.capRadius, `${treasure.id} vs ${bouncer.id}`).toBeGreaterThan(0.8);
      }
    });

    it("hides every treasure on ground gentle enough to stand on, and off the trails", () => {
      for (const treasure of treasures) {
        expect(slopeDegrees(h, treasure.x, treasure.z), treasure.id).toBeLessThan(25);
        // A gem on a trail would be found just by walking to a friend.
        expect(world.pathDistance(treasure.x, treasure.z), treasure.id).toBeGreaterThan(3);
      }
    });

    it("gives every treasure a short hint to read aloud", () => {
      for (const treasure of treasures) {
        expect(treasure.hint.length, treasure.id).toBeGreaterThan(10);
        expect(treasure.hint.length, treasure.id).toBeLessThanOrEqual(60);
      }
    });

    it("lays every musical stone on dry, level ground, a step apart from the next", () => {
      for (const [i, chime] of chimes.entries()) {
        expect(chime.y, chime.id).toBeCloseTo(h(chime.x, chime.z), 5);
        expect(chime.y, chime.id).toBeGreaterThan(0.8);
        expect(slopeDegrees(h, chime.x, chime.z), chime.id).toBeLessThan(5);
        for (const other of chimes.slice(i + 1)) {
          expect(Math.hypot(chime.x - other.x, chime.z - other.z), `${chime.id} vs ${other.id}`).toBeGreaterThan(chime.radius + other.radius);
        }
      }
    });
  });

  describe("things to climb and ride", () => {
    it("builds steps no taller than Milo can jump", () => {
      expect(steps.length).toBeGreaterThanOrEqual(3);
      let previousTop = h(steps[0].x, steps[0].z);
      for (const step of steps) {
        const top = step.y + step.height;
        // One that is only for landing on is far too high to climb, on purpose.
        if (step.ride) continue;
        expect(top - previousTop, step.id).toBeLessThan(jumpHeight * 0.75);
        previousTop = top;
      }
    });

    it("reports the top of a step as the support height, and the ground everywhere else", () => {
      const step = steps[steps.length - 1];
      expect(world.supportHeight(step.x, step.z)).toBeCloseTo(step.y + step.height, 5);
      expect(world.propHeight(spawn.x, spawn.z)).toBe(-Infinity);
      expect(world.supportHeight(spawn.x, spawn.z)).toBeCloseTo(h(spawn.x, spawn.z), 5);
    });

    it("stands every bouncer on dry, fairly level ground", () => {
      expect(bouncers.length).toBeGreaterThanOrEqual(1);
      for (const bouncer of bouncers) {
        expect(bouncer.y, bouncer.id).toBeGreaterThan(0.8);
        expect(slopeDegrees(h, bouncer.x, bouncer.z), bouncer.id).toBeLessThan(12);
      }
    });

    it("parks the balloon on level ground, ahead of the start where Milo sees it", () => {
      const { balloon } = world;
      expect(balloon.y).toBeCloseTo(h(balloon.x, balloon.z), 5);
      expect(slopeDegrees(h, balloon.x, balloon.z)).toBeLessThan(8);
      expect(spawn.z - balloon.z).toBeGreaterThan(4);
      expect(Math.hypot(balloon.x - spawn.x, balloon.z - spawn.z)).toBeLessThan(14);
      // Clear of the first star and of every friend's clearing.
      expect(Math.hypot(balloon.x - stars[0].x, balloon.z - stars[0].z)).toBeGreaterThan(4);
      for (const npc of npcs) expect(Math.hypot(balloon.x - npc.x, balloon.z - npc.z)).toBeGreaterThan(8);
    });

    it("builds the house and the signpost on dry land near the start", () => {
      for (const place of [world.home, world.signpost]) {
        expect(place.y).toBeGreaterThan(0.8);
        expect(Math.hypot(place.x - spawn.x, place.z - spawn.z)).toBeLessThan(9);
      }
    });
  });
});
