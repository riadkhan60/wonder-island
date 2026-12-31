import { describe, expect, it } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { getWorld } from "@/game/world/worlds";
import { invitedProgress } from "@/test/invited";
import { bringHome, collectStar, collectTreasure, createProgress, doJob, startMission, type Progress } from "./progression";
import {
  balloonLine,
  readyLine,
  jobAction,
  jobAsk,
  jobLine,
  jumpAction,
  jumpHint,
  littleOneLine,
  lockedLine,
  stickersLine,
  lockedNote,
  musicAction,
  musicAsk,
  numberWord,
  starLine,
  TUNE_OOPS,
  tuneTurnLine,
  treasureLine,
  tuneCopiedLine,
  tuneStartLine,
  welcomeLine,
} from "./narration";
import { TUNE_ROUNDS } from "./tunes";

const WORLDS = ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"] as const;
const JOBS = ["water", "light", "build", "plant", "dig", "fill", "hang", "launch", "wake", "fly", "raise", "paint", "polish", "mend", "prop", "wind", "open", "pump", "spin"] as const;

describe("numberWord", () => {
  it("writes the numbers a child can count to as words", () => {
    expect(numberWord(0)).toBe("zero");
    expect(numberWord(5)).toBe("five");
    expect(numberWord(20)).toBe("twenty");
  });

  it("leaves bigger numbers as figures", () => {
    expect(numberWord(21)).toBe("21");
  });
});

describe("welcomeLine", () => {
  it("explains what to do the first time in each world", () => {
    const fresh = createProgress();
    expect(welcomeLine("forest", fresh)).toBe(
      "Welcome to Rainbow Forest! Find the shining stars, and help your animal friends.",
    );
    expect(welcomeLine("snow", fresh)).toContain("Welcome to Snowflake Hills!");
    expect(welcomeLine("snow", fresh)).toContain("stars");
    expect(welcomeLine("beach", fresh)).toContain("Welcome to Seashell Bay!");
    expect(welcomeLine("beach", fresh)).toContain("stars");
    expect(welcomeLine("meadow", fresh)).toContain("Welcome to Maple Meadow!");
    expect(welcomeLine("meadow", fresh)).toContain("stars");
    expect(welcomeLine("meadow", fresh)).toContain("friends");
  });

  it("tells a child about the hidden gems as well, the first time in Dino Valley", () => {
    const line = welcomeLine("valley", createProgress());
    expect(line).toContain("Welcome to Dino Valley!");
    expect(line).toContain("stars");
    expect(line).toContain("hidden gems");
    expect(line).toMatch(/dinosaur/i);
    // One breath, like the other welcomes.
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child about the hidden gems and the animals, the first time in Sunny Savanna", () => {
    const line = welcomeLine("savanna", createProgress());
    expect(line).toBe("Welcome to Sunny Savanna! Find the stars and the hidden gems, and help the animals.");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child about the hidden gems and the jungle animals, the first time in Jungle Falls", () => {
    const line = welcomeLine("jungle", createProgress());
    expect(line).toBe("Welcome to Jungle Falls! Find the stars and the hidden gems, and help the jungle animals.");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child about the high jumps, the first time on Stardust Moon", () => {
    const line = welcomeLine("moon", createProgress());
    expect(line).toBe("Welcome to Stardust Moon! Here you can jump twice as high. Find the stars and the gems!");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child how to swim, the first time on Sparkle Reef", () => {
    const line = welcomeLine("reef", createProgress());
    expect(line).toBe("Welcome to Sparkle Reef! Hold the bubble button to swim up. Find the stars and the gems!");
    // With keys there is no such button.
    expect(welcomeLine("reef", createProgress(), false)).toBe("Welcome to Sparkle Reef! Hold Space to swim up. Find the stars and the gems!");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child about the friends' games out on the mountain, the first time on Breezy Peaks", () => {
    const line = welcomeLine("peaks", createProgress());
    expect(line).toBe("Welcome to Breezy Peaks! Race, fly and climb with new friends. Find the stars and gems!");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("tells a child the kart is theirs to drive, the first time in Turbo Canyon", () => {
    const line = welcomeLine("canyon", createProgress());
    expect(line).toBe("Welcome to Turbo Canyon! Hop in the kart and drive. Find the stars and gems, and race!");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("welcomes Milo to Builder's Town", () => {
    // The digger is the town's to drive, and Bea's kits are the town's to find.
    const line = welcomeLine("town", createProgress());
    expect(line).toBe("Welcome to Builder's Town! Hop in the digger and help build. Find stars, gems and Bea's kits!");
    expect(line.length).toBeLessThanOrEqual(95);
  });

  it("has a first welcome of its own for every world, each one breath long", () => {
    const lines = WORLDS.map((world) => welcomeLine(world, createProgress()));
    expect(new Set(lines).size).toBe(WORLDS.length);
    for (const [index, world] of WORLDS.entries()) {
      expect(lines[index], world).toMatch(new RegExp(`^Welcome to ${getWorld(world).name}! `));
      expect(lines[index].length, world).toBeLessThanOrEqual(95);
    }
  });

  it("counts a gem as having been there", () => {
    const gem = getWorld("valley").hunt!.items[0].id;
    expect(welcomeLine("valley", collectTreasure(createProgress(), gem))).toMatch(/^Welcome back to Dino Valley!/);
    expect(welcomeLine("valley", withAJob(collectTreasure(createProgress(), gem)))).toBe("Welcome back to Dino Valley!");
  });

  it("starts with a short, warm hello once a child has been there before", () => {
    const seen = collectStar(createProgress(), getWorld("snow").stars[0].id);
    expect(welcomeLine("snow", seen)).toMatch(/^Welcome back to Snowflake Hills!/);
    // Rainbow Forest is still new in this save.
    expect(welcomeLine("forest", seen)).toContain("Find the shining stars");
    expect(welcomeLine("forest", startMission(seen, "forest"))).toMatch(/^Welcome back to Rainbow Forest!/);
    expect(welcomeLine("beach", startMission(seen, "beach"))).toMatch(/^Welcome back to Seashell Bay!/);
    expect(welcomeLine("meadow", startMission(seen, "meadow"))).toMatch(/^Welcome back to Maple Meadow!/);
  });

  it("tells a child who comes back how many gems are hidden there, while none of them is found", () => {
    // Children who finished a world before its gems were hidden learn of them this way, once they know of its job.
    const seen = withAJob(collectStar(createProgress(), getWorld("snow").stars[0].id));
    expect(welcomeLine("snow", seen)).toBe("Welcome back to Snowflake Hills! Five gems are hidden here. Can you find them?");
    expect(welcomeLine("forest", startMission(seen, "forest"))).toBe(
      "Welcome back to Rainbow Forest! Five gems are hidden here. Can you find them?",
    );
    const valley = withAJob(collectStar(createProgress(), getWorld("valley").stars[0].id));
    expect(welcomeLine("valley", valley)).toBe("Welcome back to Dino Valley! Eight gems are hidden here. Can you find them?");
    const savanna = withAJob(collectStar(createProgress(), getWorld("savanna").stars[0].id));
    expect(welcomeLine("savanna", savanna)).toBe("Welcome back to Sunny Savanna! Eight gems are hidden here. Can you find them?");
    const jungle = withAJob(collectStar(createProgress(), getWorld("jungle").stars[0].id));
    expect(welcomeLine("jungle", jungle)).toBe("Welcome back to Jungle Falls! Eight gems are hidden here. Can you find them?");
    const moon = withAJob(collectStar(createProgress(), getWorld("moon").stars[0].id));
    expect(welcomeLine("moon", moon)).toBe("Welcome back to Stardust Moon! Eight gems are hidden here. Can you find them?");
    const reef = withAJob(collectStar(createProgress(), getWorld("reef").stars[0].id));
    expect(welcomeLine("reef", reef)).toBe("Welcome back to Sparkle Reef! Eight gems are hidden here. Can you find them?");
    const peaks = withAJob(collectStar(createProgress(), getWorld("peaks").stars[0].id));
    expect(welcomeLine("peaks", peaks)).toBe("Welcome back to Breezy Peaks! Eight gems are hidden here. Can you find them?");
    const canyon = withAJob(collectStar(createProgress(), getWorld("canyon").stars[0].id));
    expect(welcomeLine("canyon", canyon)).toBe("Welcome back to Turbo Canyon! Eight gems are hidden here. Can you find them?");
    const town = withAJob(collectStar(createProgress(), getWorld("town").stars[0].id));
    expect(welcomeLine("town", town)).toBe("Welcome back to Builder's Town! Eight gems are hidden here. Can you find them?");
    for (const world of WORLDS) {
      // One breath, like the other welcomes.
      expect(welcomeLine(world, withAJob(startMission(createProgress(), world))).length).toBeLessThanOrEqual(95);
    }
  });

  it("says no more than hello once a gem of that world is found", () => {
    const gem = getWorld("forest").hunt!.items[2].id;
    const found = withAJob(collectTreasure(startMission(createProgress(), "forest"), gem));
    expect(welcomeLine("forest", found)).toBe("Welcome back to Rainbow Forest!");
    // A gem found in one world does not quieten another.
    expect(welcomeLine("meadow", startMission(found, "meadow"))).toContain("Five gems are hidden here.");
  });

  it("tells a child who comes back about the world's job first, while it is not done anywhere", () => {
    // Every child who played before the jobs were added hears of them this way, the newest thing first.
    const lines = {
      forest: "Welcome back to Rainbow Forest! Six flower beds are thirsty. Can you water them?",
      snow: "Welcome back to Snowflake Hills! Six ice lanterns have gone dark. Can you light them?",
      beach: "Welcome back to Seashell Bay! Six piles of sand are waiting. Can you build sandcastles?",
      meadow: "Welcome back to Maple Meadow! Six pumpkin seeds are waiting. Can you plant them?",
      valley: "Welcome back to Dino Valley! Six fossils are buried here. Can you dig them up?",
      savanna: "Welcome back to Sunny Savanna! Six drinking pools are dry. Can you fill them?",
      jungle: "Welcome back to Jungle Falls! Six birdhouses have fallen down. Can you hang them up?",
      moon: "Welcome back to Stardust Moon! Six toy rockets are waiting. Can you launch them?",
      reef: "Welcome back to Sparkle Reef! Six clams are fast asleep. Can you wake them?",
      peaks: "Welcome back to Breezy Peaks! Six kites are lying in the grass. Can you fly them?",
      canyon: "Welcome back to Turbo Canyon! Six race flags have slid down. Can you raise them?",
      town: "Welcome back to Builder's Town! Six new doors are still bare wood. Can you paint them?",
      railway: "Welcome back to Whistle Junction! Six brass bells have gone dull. Can you polish them?",
      harbour: "Welcome back to Puffin Harbour! Six fishing nets have holes in them. Can you mend them?",
      garden: "Welcome back to Dewdrop Garden! Six seedlings are drooping. Can you prop them up?",
      city: "Welcome back to Cogwheel City! Six clockwork robots have run down. Can you wind them up?",
      castle: "Welcome back to Storybook Castle! Six windows are still asleep. Can you open them?",
      funfair: "Welcome back to Lantern Fair! Six soft animals are lying flat. Can you pump them up?",
      airfield: "Welcome back to Skylark Airfield! Six big pinwheels are standing still. Can you spin them?",
    };
    for (const world of WORLDS) {
      const back = startMission(createProgress(), world);
      expect(welcomeLine(world, back), world).toBe(lines[world]);
      expect(lines[world].length, world).toBeLessThanOrEqual(95);
      // Gems found already make no difference: the job is still news.
      const gem = getWorld(world).hunt!.items[0].id;
      expect(welcomeLine(world, collectTreasure(back, gem)), world).toBe(lines[world]);
    }
  });

  it("counts a job done as having been there, the first time", () => {
    const spot = getWorld("beach").job.spots[3].id;
    expect(welcomeLine("beach", doJob(createProgress(), spot))).toMatch(/^Welcome back to Seashell Bay!/);
  });
});

/** The same progress with the first job of every world done. */
function withAJob(progress: Progress): Progress {
  let p = progress;
  for (const world of WORLDS) p = doJob(p, getWorld(world).job.spots[0].id);
  return p;
}

describe("jobLine", () => {
  it("cheers for the first job, the half-way one and the last one, in the words of each job", () => {
    expect(jobLine("water", 1, 6)).toBe("The flowers are blooming! Can you water all six beds?");
    expect(jobLine("water", 3, 6)).toBe("Three flower beds watered! Three more to go!");
    expect(jobLine("water", 6, 6)).toBe("All six flower beds are blooming! Thank you for helping!");
    expect(jobLine("light", 1, 6)).toBe("The lantern is glowing! Can you light all six?");
    expect(jobLine("light", 3, 6)).toBe("Three lanterns lit! Three more to go!");
    expect(jobLine("light", 6, 6)).toBe("All six lanterns are glowing! Thank you for helping!");
    expect(jobLine("build", 1, 6)).toBe("What a lovely sandcastle! Can you build all six?");
    expect(jobLine("build", 3, 6)).toBe("Three sandcastles built! Three more to go!");
    expect(jobLine("build", 6, 6)).toBe("All six sandcastles are built! Thank you for helping!");
    expect(jobLine("plant", 1, 6)).toBe("A pumpkin is growing! Can you plant all six seeds?");
    expect(jobLine("plant", 3, 6)).toBe("Three seeds planted! Three more to go!");
    expect(jobLine("plant", 6, 6)).toBe("All six pumpkins are growing! Thank you for helping!");
    expect(jobLine("dig", 1, 6)).toBe("You found a fossil! Can you dig up all six?");
    expect(jobLine("dig", 3, 6)).toBe("Three fossils found! Three more to go!");
    expect(jobLine("dig", 6, 6)).toBe("All six fossils found! You are a real fossil hunter!");
    expect(jobLine("fill", 1, 6)).toBe("A bird came for a drink! Can you fill all six pools?");
    expect(jobLine("fill", 3, 6)).toBe("Three pools filled! Three more to go!");
    expect(jobLine("fill", 6, 6)).toBe("All six pools are full! The animals say thank you!");
    expect(jobLine("hang", 1, 6)).toBe("A bird flew home! Can you hang up all six birdhouses?");
    expect(jobLine("hang", 3, 6)).toBe("Three birdhouses hung up! Three more to go!");
    expect(jobLine("hang", 6, 6)).toBe("All six birdhouses are up! The birds say thank you!");
    expect(jobLine("launch", 1, 6)).toBe("Whoosh, up it goes! Can you launch all six rockets?");
    expect(jobLine("launch", 3, 6)).toBe("Three rockets launched! Three more to go!");
    expect(jobLine("launch", 6, 6)).toBe("All six rockets are up among the stars! Well done!");
    expect(jobLine("wake", 1, 6)).toBe("Look, a shiny pearl! Can you wake all six clams?");
    expect(jobLine("wake", 3, 6)).toBe("Three clams awake! Three more to go!");
    expect(jobLine("wake", 6, 6)).toBe("All six clams are awake! See their pearls shine!");
    expect(jobLine("fly", 1, 6)).toBe("Up it goes, high in the breeze! Can you fly all six kites?");
    expect(jobLine("fly", 3, 6)).toBe("Three kites flying! Three more to go!");
    expect(jobLine("fly", 6, 6)).toBe("All six kites are flying! What a colorful sky!");
    expect(jobLine("raise", 1, 6)).toBe("Up it goes, flapping in the wind! Can you raise all six flags?");
    expect(jobLine("raise", 3, 6)).toBe("Three flags raised! Three more to go!");
    expect(jobLine("raise", 6, 6)).toBe("All six flags are flying! The canyon is ready to race!");
  });

  it("asks for each door to be painted, and cheers the bright new doors", () => {
    expect(jobAsk("paint")).toBe("This new door is still bare wood. Can you paint it?");
    expect(jobAction("paint")).toBe("Paint the door");
    expect(jobLine("paint", 1, 6)).toBe("What a bright new door! Can you paint all six?");
    expect(jobLine("paint", 3, 6)).toBe("Three doors painted! Three more to go!");
    expect(jobLine("paint", 6, 6)).toBe("All six doors are painted! The houses look lovely!");
  });

  it("stays quiet for the others, so the sparkle can speak for itself", () => {
    for (const kind of JOBS) {
      for (const count of [2, 4, 5]) expect(jobLine(kind, count, 6), kind).toBeNull();
    }
  });
});

describe("jobAsk and jobAction", () => {
  it("asks for help when Milo comes up to a place where the job is waiting", () => {
    expect(jobAsk("water")).toBe("These flowers are thirsty. Can you water them?");
    expect(jobAsk("light")).toBe("This lantern has gone dark. Can you light it?");
    expect(jobAsk("build")).toBe("Here is a bucket of sand. Can you build a sandcastle?");
    expect(jobAsk("plant")).toBe("Here is a pumpkin seed. Can you plant it?");
    expect(jobAsk("dig")).toBe("Something is buried here. Can you dig it up?");
    expect(jobAsk("fill")).toBe("This drinking pool is dry. Can you fill it?");
    expect(jobAsk("hang")).toBe("This birdhouse fell down. Can you hang it up?");
    expect(jobAsk("launch")).toBe("This toy rocket is ready. Can you launch it?");
    expect(jobAsk("wake")).toBe("This clam is fast asleep. Can you wake it up?");
    expect(jobAsk("fly")).toBe("This kite is lying in the grass. Can you fly it?");
    expect(jobAsk("raise")).toBe("This flag has slid down its pole. Can you raise it?");
    expect(jobAsk("paint")).toBe("This new door is still bare wood. Can you paint it?");
  });

  it("names the action on the button in two or three short words", () => {
    expect(jobAction("water")).toBe("Water the flowers");
    expect(jobAction("light")).toBe("Light the lantern");
    expect(jobAction("build")).toBe("Build a sandcastle");
    expect(jobAction("plant")).toBe("Plant the seed");
    expect(jobAction("dig")).toBe("Dig it up");
    expect(jobAction("fill")).toBe("Fill the pool");
    expect(jobAction("hang")).toBe("Hang it up");
    expect(jobAction("launch")).toBe("Launch the rocket");
    expect(jobAction("wake")).toBe("Wake the clam");
    expect(jobAction("fly")).toBe("Fly the kite");
    expect(jobAction("raise")).toBe("Raise the flag");
    expect(jobAction("paint")).toBe("Paint the door");
    for (const kind of JOBS) {
      expect(jobAction(kind).length, kind).toBeLessThanOrEqual(18);
    }
  });
});

describe("jumpAction and jumpHint", () => {
  it("calls the jump button Swim up under the sea, where holding it paddles Milo upwards", () => {
    expect(jumpAction("reef")).toBe("Swim up");
    expect(jumpHint("reef")).toBe("Hold to swim up");
  });

  it("calls it Jump in every world on land, and in the menus where no world is in play", () => {
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"] as const) {
      expect(jumpAction(world), world).toBe("Jump");
      expect(jumpHint(world), world).toBe("Tap to jump");
    }
    expect(jumpAction()).toBe("Jump");
    expect(jumpHint()).toBe("Tap to jump");
  });
});

describe("starLine", () => {
  it("cheers for the first star, the half-way star and the last one", () => {
    expect(starLine(1, 10)).toBe("You found a star! Can you find all ten?");
    expect(starLine(5, 10)).toBe("Five stars! Five more to go!");
    expect(starLine(10, 10)).toBe("All ten stars! You are a super star!");
  });

  it("stays quiet for the others, so the chime can speak for itself", () => {
    for (const count of [2, 3, 4, 6, 7, 8, 9]) expect(starLine(count, 10)).toBeNull();
  });

  it("counts whatever a world holds", () => {
    expect(starLine(1, 6)).toBe("You found a star! Can you find all six?");
    expect(starLine(3, 6)).toBe("Three stars! Three more to go!");
    expect(starLine(6, 6)).toBe("All six stars! You are a super star!");
    // No half-way cheer where there is no half.
    expect(starLine(3, 7)).toBeNull();
  });
});

describe("treasureLine", () => {
  it("cheers for the first gem, the half-way gem and the last one", () => {
    expect(treasureLine("gem", 1, 8)).toBe("You found a hidden gem! Can you find all eight?");
    expect(treasureLine("gem", 4, 8)).toBe("Four gems! Four more to go!");
    expect(treasureLine("gem", 8, 8)).toBe("All eight gems! You are a gem hunter!");
  });

  it("stays quiet for the others, so the sparkle can speak for itself", () => {
    for (const count of [2, 3, 5, 6, 7]) expect(treasureLine("gem", count, 8)).toBeNull();
  });
});

describe("starLine in a big world", () => {
  it("counts to twenty in words", () => {
    expect(starLine(1, 20)).toBe("You found a star! Can you find all twenty?");
    expect(starLine(10, 20)).toBe("Ten stars! Ten more to go!");
    expect(starLine(20, 20)).toBe("All twenty stars! You are a super star!");
  });
});

describe("littleOneLine", () => {
  it("says who was found and what happens next", () => {
    expect(littleOneLine("Flip")).toBe("You found Flip! Flip will follow you now.");
  });
});

describe("lockedNote", () => {
  it("says on the ticket of a closed world how many stars are still to find, in few words", () => {
    expect(lockedNote(3)).toBe("Find 3 more stars");
    expect(lockedNote(1)).toBe("Find 1 more star");
  });

  it("is how the line that is read aloud begins", () => {
    expect(lockedLine("meadow", 8)).toBe(`${lockedNote(8)} to fly to Maple Meadow.`);
  });
});

describe("what else a card brings", () => {
  it("is named, one or two by name and more by their number", () => {
    expect(stickersLine([])).toBeNull();
    expect(stickersLine(["Duckling Hero"])).toBe("And a new sticker: Duckling Hero!");
    expect(stickersLine(["Gem Hunter", "All Aboard!"])).toBe("And two new stickers: Gem Hunter and All Aboard!");
    expect(stickersLine(["A", "B", "C"])).toBe("And three new stickers!");
  });
});

describe("lockedLine", () => {
  it("says how many more stars open a world", () => {
    expect(lockedLine("snow", 3)).toBe("Find 3 more stars to fly to Snowflake Hills.");
    expect(lockedLine("snow", 1)).toBe("Find 1 more star to fly to Snowflake Hills.");
    expect(lockedLine("beach", 2)).toBe("Find 2 more stars to fly to Seashell Bay.");
    expect(lockedLine("meadow", 8)).toBe("Find 8 more stars to fly to Maple Meadow.");
    expect(lockedLine("valley", 10)).toBe("Find 10 more stars to fly to Dino Valley.");
    expect(lockedLine("savanna", 15)).toBe("Find 15 more stars to fly to Sunny Savanna.");
    expect(lockedLine("moon", 15)).toBe("Find 15 more stars to fly to Stardust Moon.");
    expect(lockedLine("reef", 15)).toBe("Find 15 more stars to fly to Sparkle Reef.");
    expect(lockedLine("peaks", 15)).toBe("Find 15 more stars to fly to Breezy Peaks.");
    expect(lockedLine("canyon", 15)).toBe("Find 15 more stars to fly to Turbo Canyon.");
    expect(lockedLine("canyon", 1)).toBe("Find 1 more star to fly to Turbo Canyon.");
  });
});

describe("balloonLine", () => {
  /** That many stars: Rainbow Forest's first, then those of each world after it in turn, as far as Sparkle Reef's. */
  const withStars = (count: number) =>
    (["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden"] as const)
      .flatMap((world) => getWorld(world).stars)
      .slice(0, count)
      .reduce((progress, star) => collectStar(progress, star.id), createProgress());

  it("says what is still missing while a world is closed", () => {
    expect(balloonLine(createProgress(), false)).toBe("Find 5 more stars to fly to Snowflake Hills.");
    const two = getWorld("forest")
      .stars.slice(0, 2)
      .reduce((progress, star) => collectStar(progress, star.id), createProgress());
    expect(balloonLine(two, false)).toBe("Find 3 more stars to fly to Snowflake Hills.");
  });

  it("asks where to go as soon as there is somewhere to fly, and says what the next world still needs", () => {
    expect(balloonLine(withStars(5), false)).toBe("Where shall we fly? Find 7 more stars to fly to Seashell Bay.");
    expect(balloonLine(withStars(11), false)).toBe("Where shall we fly? Find 1 more star to fly to Seashell Bay.");
  });

  it("goes on to say what the world after that still needs", () => {
    expect(balloonLine(withStars(12), false)).toBe("Where shall we fly? Find 8 more stars to fly to Maple Meadow.");
    expect(balloonLine(withStars(19), false)).toBe("Where shall we fly? Find 1 more star to fly to Maple Meadow.");
  });

  it("says what Dino Valley still needs once the four small worlds are open", () => {
    expect(balloonLine(withStars(20), false)).toBe("Where shall we fly? Find 10 more stars to fly to Dino Valley.");
    expect(balloonLine(withStars(29), false)).toBe("Where shall we fly? Find 1 more star to fly to Dino Valley.");
  });

  it("says what Sunny Savanna still needs once Dino Valley is open", () => {
    expect(balloonLine(withStars(30), false)).toBe("Where shall we fly? Find 15 more stars to fly to Sunny Savanna.");
    expect(balloonLine(withStars(44), false)).toBe("Where shall we fly? Find 1 more star to fly to Sunny Savanna.");
  });

  it("says what Jungle Falls still needs once Sunny Savanna is open", () => {
    expect(balloonLine(withStars(45), false)).toBe("Where shall we fly? Find 15 more stars to fly to Jungle Falls.");
    expect(balloonLine(withStars(59), false)).toBe("Where shall we fly? Find 1 more star to fly to Jungle Falls.");
  });

  it("says what Stardust Moon still needs once Jungle Falls is open", () => {
    expect(balloonLine(withStars(60), false)).toBe("Where shall we fly? Find 15 more stars to fly to Stardust Moon.");
    expect(balloonLine(withStars(74), false)).toBe("Where shall we fly? Find 1 more star to fly to Stardust Moon.");
  });

  it("says what Sparkle Reef still needs once Stardust Moon is open", () => {
    expect(balloonLine(withStars(75), false)).toBe("Where shall we fly? Find 15 more stars to fly to Sparkle Reef.");
    expect(balloonLine(withStars(89), false)).toBe("Where shall we fly? Find 1 more star to fly to Sparkle Reef.");
  });

  it("says what Breezy Peaks still needs once Sparkle Reef is open", () => {
    expect(balloonLine(withStars(90), false)).toBe("Where shall we fly? Find 15 more stars to fly to Breezy Peaks.");
    expect(balloonLine(withStars(104), false)).toBe("Where shall we fly? Find 1 more star to fly to Breezy Peaks.");
  });

  it("says what Turbo Canyon still needs once Breezy Peaks is open", () => {
    expect(balloonLine(withStars(105), false)).toBe("Where shall we fly? Find 15 more stars to fly to Turbo Canyon.");
    expect(balloonLine(withStars(119), false)).toBe("Where shall we fly? Find 1 more star to fly to Turbo Canyon.");
  });

  it("says what Builder's Town still needs once Turbo Canyon is open", () => {
    expect(balloonLine(withStars(120), false)).toBe("Where shall we fly? Find 15 more stars to fly to Builder's Town.");
    expect(balloonLine(withStars(134), false)).toBe("Where shall we fly? Find 1 more star to fly to Builder's Town.");
  });

  it("says what Whistle Junction still needs once Builder's Town is open", () => {
    expect(balloonLine(withStars(135), false)).toBe("Where shall we fly? Find 15 more stars to fly to Whistle Junction.");
    expect(balloonLine(withStars(149), false)).toBe("Where shall we fly? Find 1 more star to fly to Whistle Junction.");
  });

  it("says what Puffin Harbour still needs once Whistle Junction is open", () => {
    expect(balloonLine(withStars(150), false)).toBe("Where shall we fly? Find 15 more stars to fly to Puffin Harbour.");
    expect(balloonLine(withStars(164), false)).toBe("Where shall we fly? Find 1 more star to fly to Puffin Harbour.");
  });

  it("says what Dewdrop Garden still needs once Puffin Harbour is open", () => {
    expect(balloonLine(withStars(165), false)).toBe("Where shall we fly? Find 15 more stars to fly to Dewdrop Garden.");
    expect(balloonLine(withStars(179), false)).toBe("Where shall we fly? Find 1 more star to fly to Dewdrop Garden.");
  });

  it("says what Cogwheel City still needs once Dewdrop Garden is open", () => {
    expect(balloonLine(withStars(180), false)).toBe("Where shall we fly? Find 15 more stars to fly to Cogwheel City.");
    expect(balloonLine(withStars(194), false)).toBe("Where shall we fly? Find 1 more star to fly to Cogwheel City.");
  });

  it("says what Storybook Castle still needs once Cogwheel City is open", () => {
    expect(balloonLine(withStars(195), false)).toBe("Where shall we fly? Find 15 more stars to fly to Storybook Castle.");
    expect(balloonLine(withStars(209), false)).toBe("Where shall we fly? Find 1 more star to fly to Storybook Castle.");
  });

  it("says what Lantern Fair still needs once Storybook Castle is open", () => {
    expect(balloonLine(withStars(210), false)).toBe("Where shall we fly? Find 15 more stars to fly to Lantern Fair.");
    expect(balloonLine(withStars(224), false)).toBe("Where shall we fly? Find 1 more star to fly to Lantern Fair.");
  });

  it("says what Skylark Airfield still needs once Lantern Fair is open", () => {
    expect(balloonLine(withStars(225), false)).toBe("Where shall we fly? Find 15 more stars to fly to Skylark Airfield.");
    expect(balloonLine(withStars(239), false)).toBe("Where shall we fly? Find 1 more star to fly to Skylark Airfield.");
  });

  it("only asks where to go once every world is open", () => {
    // All but the last chapter, which wants no stars.
    const all = "Where shall we fly? Bring Suki's gliders home, and the Big Rescue opens!";
    expect(balloonLine(withStars(240), false)).toBe(all);
    expect(balloonLine(withStars(255), false)).toBe(all);
    expect(balloonLine(invitedProgress(withStars(240)), false)).toBe("Where shall we fly?");
    // Nor is anything wanted for a party at which everybody is already, however that came about.
    expect(balloonLine(GUEST_WORLDS.reduce(bringHome, withStars(240)), false)).toBe("Where shall we fly?");
  });

  it("asks where to go when a grown-up has opened every world", () => {
    expect(balloonLine(createProgress(), true)).toBe("Where shall we fly?");
  });
});

describe("the music box", () => {
  it("asks Milo to copy its tune as he comes up to it, and offers another once all are copied", () => {
    expect(musicAsk(false)).toBe("A music box! Can you copy its tune?");
    expect(musicAsk(true)).toBe("The music box! Shall we play another tune?");
  });

  it("says what the button does: play the box, or hear the tune again while copying it", () => {
    expect(musicAction(false)).toBe("Play the music box");
    expect(musicAction(true)).toBe("Hear it again");
  });

  it("asks Milo to listen, and says when a tune is longer, or just for fun", () => {
    expect(tuneStartLine(0, false)).toBe("Listen!");
    expect(tuneStartLine(1, false)).toBe("A longer tune. Listen!");
    expect(tuneStartLine(2, false)).toBe("A longer tune. Listen!");
    expect(tuneStartLine(TUNE_ROUNDS, false)).toBe("A tune just for fun. Listen!");
    expect(tuneStartLine(1, true)).toBe("Listen again!");
  });

  it("hands over once the box has played, and is gentle about a wrong stone", () => {
    expect(tuneTurnLine("forest")).toBe("Your turn! Hop on the stones.");
    expect(TUNE_OOPS).toBe("Oops! Listen again.");
  });

  it("names the singing things of each world: drums in Sunny Savanna, logs in Jungle Falls, crystals on Stardust Moon, shells on Sparkle Reef, bells on Breezy Peaks, barrels in Turbo Canyon, stones everywhere else", () => {
    expect(tuneTurnLine("savanna")).toBe("Your turn! Hop on the drums.");
    expect(tuneTurnLine("jungle")).toBe("Your turn! Hop on the logs.");
    expect(tuneTurnLine("moon")).toBe("Your turn! Hop on the crystals.");
    expect(tuneTurnLine("reef")).toBe("Your turn! Hop on the shells.");
    expect(tuneTurnLine("peaks")).toBe("Your turn! Hop on the bells.");
    expect(tuneTurnLine("canyon")).toBe("Your turn! Hop on the barrels.");
    for (const world of ["forest", "snow", "beach", "meadow", "valley"] as const) {
      expect(tuneTurnLine(world), world).toBe("Your turn! Hop on the stones.");
    }
  });

  it("cheers a copied tune, and leaves the third to its sticker", () => {
    expect(tuneCopiedLine(0)).toBe("You played it!");
    expect(tuneCopiedLine(1)).toBe("You played it!");
    expect(tuneCopiedLine(TUNE_ROUNDS - 1)).toBeNull();
    expect(tuneCopiedLine(TUNE_ROUNDS)).toBe("What a lovely tune!");
  });
});

describe("the balloon that can fly somewhere new", () => {
  it("says so in a few words, by the island's name", () => {
    expect(readyLine("snow")).toBe("The balloon is ready! Let's fly to Snowflake Hills!");
  });
});
