import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { celebrationFromRewards, furtherStickers, withoutOpening } from "./celebrations";
import { LEVELS } from "./progression";

describe("celebrationFromRewards", () => {
  it("shows nothing for experience points alone", () => {
    expect(celebrationFromRewards([{ type: "xp", amount: 10 }])).toBeNull();
  });

  it("shows a badge with its own words", () => {
    const card = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "badge", badge: "first-star" }]);
    expect(card).toMatchObject({ kind: "badge", title: "First Star", badges: ["first-star"] });
  });

  it("puts a level up before a badge, and keeps the badge as a sticker on the card", () => {
    const card = celebrationFromRewards([
      { type: "level-up", level: 2, title: "Star Seeker" },
      { type: "badge", badge: "duck-hero" },
    ]);
    expect(card).toMatchObject({ kind: "level-up", title: "Level 2!", badges: ["duck-hero"] });
  });

  it("says 'an' before a title that starts with a vowel sound", () => {
    const ice = celebrationFromRewards([{ type: "level-up", level: 7, title: "Ice Explorer" }])!;
    expect(ice.subtitle).toBe("You are now an Ice Explorer!");
    const star = celebrationFromRewards([{ type: "level-up", level: 2, title: "Star Seeker" }])!;
    expect(star.subtitle).toBe("You are now a Star Seeker!");
  });

  it("announces that the balloon can fly to a newly opened world", () => {
    const card = celebrationFromRewards([
      { type: "xp", amount: 10 },
      { type: "badge", badge: "star-collector" },
      { type: "world-open", world: "snow" },
    ])!;
    expect(card.kind).toBe("world-open");
    expect(card.world).toBe("snow");
    expect(card.title).toMatch(/Snowflake Hills/);
    expect(card.subtitle).toMatch(/balloon/i);
    expect(card.badges).toEqual(["star-collector"]);
  });

  it("names the world a child has finished", () => {
    const forest = celebrationFromRewards([{ type: "world-complete", world: "forest" }])!;
    expect(forest).toMatchObject({ kind: "world-complete", world: "forest", title: "Rainbow Forest Champion!" });
    const snow = celebrationFromRewards([
      { type: "badge", badge: "snow-champion" },
      { type: "world-complete", world: "snow" },
    ])!;
    expect(snow).toMatchObject({ kind: "world-complete", world: "snow", title: "Snowflake Hills Champion!" });
    expect(snow.badges).toEqual(["snow-champion"]);
    const beach = celebrationFromRewards([
      { type: "badge", badge: "beach-champion" },
      { type: "world-complete", world: "beach" },
    ])!;
    expect(beach).toMatchObject({ kind: "world-complete", world: "beach", title: "Seashell Bay Champion!" });
    expect(beach.icon.length).toBeGreaterThan(0);
  });

  it("announces Seashell Bay when the twelfth star opens it", () => {
    const card = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "beach" }])!;
    expect(card).toMatchObject({ kind: "world-open", world: "beach", title: "Seashell Bay is open!" });
  });

  it("announces Maple Meadow when the twentieth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "meadow" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "meadow", title: "Maple Meadow is open!" });
    const done = celebrationFromRewards([
      { type: "badge", badge: "meadow-champion" },
      { type: "world-complete", world: "meadow" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "meadow", title: "Maple Meadow Champion!" });
    expect(done.icon.length).toBeGreaterThan(0);
    expect(done.badges).toEqual(["meadow-champion"]);
  });

  it("announces Dino Valley when the thirtieth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "valley" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "valley", title: "Dino Valley is open!" });
    const done = celebrationFromRewards([
      { type: "xp", amount: 35 },
      { type: "badge", badge: "gem-hunter" },
      { type: "badge", badge: "valley-champion" },
      { type: "world-complete", world: "valley" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "valley", title: "Dino Valley Champion!" });
    expect(done.icon).toBe("🦕");
    expect(done.badges).toEqual(["gem-hunter", "valley-champion"]);
  });

  it("announces Sunny Savanna when the forty-fifth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "savanna" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "savanna", title: "Sunny Savanna is open!" });
    const done = celebrationFromRewards([
      { type: "xp", amount: 50 },
      { type: "badge", badge: "shape-hunter" },
      { type: "badge", badge: "savanna-champion" },
      { type: "world-complete", world: "savanna" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "savanna", title: "Sunny Savanna Champion!" });
    expect(done.icon).toBe("🦒");
    expect(done.badges).toEqual(["shape-hunter", "savanna-champion"]);
  });

  it("announces Stardust Moon when the seventy-fifth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "moon" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "moon", title: "Stardust Moon is open!" });
    const done = celebrationFromRewards([
      { type: "xp", amount: 50 },
      { type: "badge", badge: "letter-matcher" },
      { type: "badge", badge: "moon-champion" },
      { type: "world-complete", world: "moon" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "moon", title: "Stardust Moon Champion!" });
    expect(done.icon).toBe("🚀");
    expect(done.badges).toEqual(["letter-matcher", "moon-champion"]);
  });

  it("announces Sparkle Reef when the ninetieth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "reef" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "reef", title: "Sparkle Reef is open!" });
    const done = celebrationFromRewards([
      { type: "xp", amount: 50 },
      { type: "badge", badge: "more-spotter" },
      { type: "badge", badge: "reef-champion" },
      { type: "world-complete", world: "reef" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "reef", title: "Sparkle Reef Champion!" });
    expect(done.icon).toBe("🐠");
    expect(done.badges).toEqual(["more-spotter", "reef-champion"]);
  });

  it("announces Breezy Peaks when the hundred-and-fifth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "peaks" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "peaks", title: "Breezy Peaks is open!" });
    const done = celebrationFromRewards([{ type: "xp", amount: 50 }, { type: "badge", badge: "peaks-champion" }, { type: "world-complete", world: "peaks" }])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "peaks", title: "Breezy Peaks Champion!" });
    expect(done.icon).toBe("🏔️");
    expect(done.badges).toEqual(["peaks-champion"]);
  });

  it("announces Turbo Canyon when the hundred-and-twentieth star opens it, and names it when it is finished", () => {
    const open = celebrationFromRewards([{ type: "xp", amount: 10 }, { type: "world-open", world: "canyon" }])!;
    expect(open).toMatchObject({ kind: "world-open", world: "canyon", title: "Turbo Canyon is open!" });
    const done = celebrationFromRewards([
      { type: "xp", amount: 50 },
      { type: "badge", badge: "skittle-striker" },
      { type: "badge", badge: "canyon-champion" },
      { type: "world-complete", world: "canyon" },
    ])!;
    expect(done).toMatchObject({ kind: "world-complete", world: "canyon", title: "Turbo Canyon Champion!" });
    expect(done.icon).toBe("🏜️");
    expect(done.badges).toEqual(["skittle-striker", "canyon-champion"]);
  });

  it("says 'a' before every one of Turbo Canyon's level names", () => {
    const canyon = LEVELS.slice(50, 56);
    expect(canyon.map((level) => level.title)).toEqual(["Kart Driver", "Canyon Cruiser", "Ramp Jumper", "Sum Speedster", "Cup Racer", "Legend of the Canyon"]);
    for (const level of canyon) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Builder's Town's level names", () => {
    const town = LEVELS.slice(56, 62);
    expect(town.map((level) => level.title)).toEqual(["Hard Hat", "Brick Layer", "Crane Spotter", "Plank Measurer", "Site Boss", "Hero of Builder's Town"]);
    for (const level of town) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Puffin Harbour's level names", () => {
    const harbour = LEVELS.slice(68, 74);
    expect(harbour.map((level) => level.title)).toEqual(["Deck Hand", "Rope Coiler", "Buoy Spotter", "Chart Reader", "Harbor Pilot", "Hero of Puffin Harbour"]);
    for (const level of harbour) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Dewdrop Garden's level names", () => {
    const garden = LEVELS.slice(74, 80);
    expect(garden.map((level) => level.title)).toEqual(["Dew Catcher", "Leaf Lander", "Dragonfly Flyer", "Row Counter", "Drum Dancer", "Hero of Dewdrop Garden"]);
    for (const level of garden) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Cogwheel City's level names", () => {
    const city = LEVELS.slice(80, 86);
    expect(city.map((level) => level.title)).toEqual(["Cog Turner", "Spark Finder", "Order Giver", "Beam Bender", "Hover Racer", "Hero of Cogwheel City"]);
    for (const level of city) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now ${level.title === "Order Giver" ? "an" : "a"} ${level.title}!`);
    }
  });

  it("says 'a' before every one of Storybook Castle's level names", () => {
    const castle = LEVELS.slice(86, 92);
    expect(castle.map((level) => level.title)).toEqual(["Pony Rider", "Maze Walker", "Bubble Rider", "Story Teller", "Royal Guest", "Hero of Storybook Castle"]);
    for (const level of castle) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Lantern Fair's level names", () => {
    const fair = LEVELS.slice(92, 98);
    expect(fair.map((level) => level.title)).toEqual(["Lantern Gazer", "Slide Whizzer", "Ball Runner", "Coaster Rider", "Wheel Watcher", "Hero of Lantern Fair"]);
    for (const level of fair) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("says 'a' before every one of Skylark Airfield's level names", () => {
    const airfield = LEVELS.slice(98, 104);
    expect(airfield.map((level) => level.title)).toEqual(["Runway Roller", "Wing Waver", "Cloud Hopper", "Loop Flyer", "Sky Captain", "Hero of Skylark Airfield"]);
    for (const level of airfield) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle, level.title).toBe(`You are now a ${level.title}!`);
    }
  });

  it("gives every world a picture of its own on its card", () => {
    const icons = WORLD_IDS.map((world) => celebrationFromRewards([{ type: "world-complete", world }])!.icon);
    for (const icon of icons) expect(icon).toBeTruthy();
    expect(icons).toHaveLength(19);
    expect(new Set(icons).size).toBe(19);
    expect(celebrationFromRewards([{ type: "world-complete", world: "town" }])!.icon).toBe("🏗️");
  });

  it("says 'a' before the level names of Seashell Bay and every world after it, and 'an' before the two with a vowel", () => {
    expect(LEVELS.slice(8)).toHaveLength(97);
    for (const level of LEVELS.slice(8)) {
      const card = celebrationFromRewards([{ type: "level-up", level: level.level, title: level.title }])!;
      expect(card.subtitle).toBe(["Eagle Flyer", "Order Giver"].includes(level.title) ? `You are now an ${level.title}!` : `You are now a ${level.title}!`);
    }
  });

  it("makes finishing a world the headline over everything else earned with it", () => {
    const card = celebrationFromRewards([
      { type: "level-up", level: 5, title: "Wonder Hero" },
      { type: "world-complete", world: "forest" },
    ])!;
    expect(card.kind).toBe("world-complete");
    expect(card.level).toEqual({ level: 5, title: "Wonder Hero" });
  });
});

describe("the stickers a card brings besides what it is called after", () => {
  it("are all but the first on a card for a sticker, and all of them on a card for a level", () => {
    const stickers = [{ type: "badge", badge: "first-star" }, { type: "badge", badge: "duck-hero" }] as const;
    expect(furtherStickers(celebrationFromRewards([...stickers])!)).toEqual(["duck-hero"]);
    expect(furtherStickers(celebrationFromRewards([{ type: "level-up", level: 2, title: "Star Seeker" }, ...stickers])!)).toEqual(["first-star", "duck-hero"]);
  });

  it("do not name the champion a second time on the card that is called after it", () => {
    const card = celebrationFromRewards([{ type: "badge", badge: "gem-hunter" }, { type: "badge", badge: "valley-champion" }, { type: "world-complete", world: "valley" }])!;
    expect(card.title).toContain("Champion");
    expect(furtherStickers(card)).toEqual(["gem-hunter"]);
  });
});

describe("a card whose news is old", () => {
  it("keeps the stickers and the level it brings as well", () => {
    const card = celebrationFromRewards([{ type: "badge", badge: "star-collector" }, { type: "level-up", level: 2, title: "Star Seeker" }, { type: "world-open", world: "snow" }])!;
    expect(withoutOpening(card, "snow")).toMatchObject({ kind: "level-up", title: "Level 2!", badges: ["star-collector"] });
    const sticker = celebrationFromRewards([{ type: "badge", badge: "star-collector" }, { type: "world-open", world: "snow" }])!;
    expect(withoutOpening(sticker, "snow")).toMatchObject({ kind: "badge", badges: ["star-collector"] });
  });

  it("goes altogether when the news was all of it, and stays as it is when the news is of another island", () => {
    const card = celebrationFromRewards([{ type: "world-open", world: "snow" }])!;
    expect(withoutOpening(card, "snow")).toBeNull();
    expect(withoutOpening(card, "beach")).toBe(card);
  });
});
