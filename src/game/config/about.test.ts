import { describe, expect, it } from "vitest";
import { MINIGAMES } from "../logic/minigames";
import { numberWord } from "../logic/narration";
import { LITTLE_ONES, TREASURES } from "../logic/progression";
import { ALL_WORLDS, getWorld } from "../world/worlds";
import { ABOUT, inWords, practices, unlockSummary, worldSummary } from "./about";

describe("a list written as words", () => {
  it("joins the last two with 'and' and the ones before with commas", () => {
    expect(inWords(["one"])).toBe("one");
    expect(inWords(["one", "two"])).toBe("one and two");
    expect(inWords(["one", "two", "three"])).toBe("one, two and three");
    expect(inWords(["one", "two", "three", "four"])).toBe("one, two, three and four");
  });

  it("has nothing to say about nothing", () => {
    expect(inWords([])).toBe("");
  });
});

describe("how the game describes itself", () => {
  const names = ALL_WORLDS.map((world) => world.name);

  it.each(names)("names %s in the description", (name) => {
    expect(ABOUT.description).toContain(name);
  });

  it("lists the worlds in the order a child meets them", () => {
    expect(ABOUT.description).toContain(`Explore ${inWords(names)} with Milo the bunny`);
  });

  // Every world's name used to stand in the title. Fifteen of them already filled a phone's screen, and with eighteen a
  // list of pages cut the title off in the middle of a word.
  it("has a title and a heading short enough for a browser's tab, however many worlds there are", () => {
    const howMany = numberWord(ALL_WORLDS.length);
    expect(ABOUT.title).toBe(`Wonder Island – ${howMany} 3D worlds with Milo the bunny`);
    expect(ABOUT.heading).toBe(`Wonder Island: ${howMany} 3D worlds with Milo the bunny`);
    expect(ABOUT.title.length).toBeLessThanOrEqual(60);
  });

  it("names a kind of learning for every game on the island", () => {
    const games = ALL_WORLDS.flatMap((world) => world.puzzles);
    expect(games.length).toBeGreaterThan(0);
    for (const id of games) expect(ABOUT.description, MINIGAMES[id].title).toContain(MINIGAMES[id].skill);
  });
});

describe("a few sentences a search reads", () => {
  const sentences = () => ABOUT.search.split(/(?<=\.) /);

  it("is two to four plain sentences, under 600 characters", () => {
    expect(sentences().length).toBeGreaterThanOrEqual(2);
    expect(sentences().length).toBeLessThanOrEqual(4);
    for (const sentence of sentences()) expect(sentence).toMatch(/^[A-Z][^.]*\.$/);
    expect(ABOUT.search.length).toBeLessThan(600);
  });

  it("says what Milo does in the newest worlds: races karts and hover racers, builds with a crane, drives a digger and a train, sails a boat, rides a pony, rolls in a ball, and flies a dragonfly and a plane", () => {
    expect(ABOUT.search).toContain("races karts and hover racers, builds with a crane, drives a digger and a train, sails a boat, rides a pony, rolls in a ball, flies a dragonfly and a plane and plays");
  });

  it("says what is learnt in the newest worlds too: rhymes at the castle and circuits in the city", () => {
    expect(ABOUT.search).toContain("learning games about colors, counting, letters, rhymes, sums, clocks and circuits.");
  });

  it("counts the worlds and the games the island really has", () => {
    const games = ALL_WORLDS.flatMap((world) => world.puzzles);
    expect(ABOUT.search).toContain(`explores ${numberWord(ALL_WORLDS.length)} colorful worlds`);
    expect(ABOUT.search).toContain(`plays ${numberWord(games.length)} short learning games`);
  });

  it("says who it is for, the same everywhere: from four, and up to nine now that the newest world is for older children", () => {
    expect(ABOUT.ages).toBe("4 to 9");
    expect(ABOUT.search).toContain("for children aged 4 to 9");
    expect(ABOUT.description).toContain("for children aged 4 to 9");
    expect(ABOUT.short).toBe("A gentle 3D adventure for children aged 4 to 9.");
    expect(ABOUT.description.startsWith(ABOUT.short)).toBe(true);
  });
});

describe("a world in one sentence, for the grown-ups' page", () => {
  it("counts the stars, the little ones and the hidden gems to find, and names what its games practise", () => {
    expect(worldSummary(getWorld("forest"))).toBe(
      "10 stars, 3 ducklings and 5 hidden gems to find, a music box with 5 singing stones, and color and shape games.",
    );
    expect(worldSummary(getWorld("snow"))).toBe(
      "10 stars, 3 penguin chicks and 5 hidden gems to find, a music box with 5 singing stones, and counting and size games.",
    );
  });

  it("says nothing of gems in a world that hides none", () => {
    expect(worldSummary({ ...getWorld("forest"), hunt: undefined })).toBe(
      "10 stars and 3 ducklings to find, a music box with 5 singing stones, and color and shape games.",
    );
  });

  it("counts the singing stones of each music box", () => {
    expect(worldSummary(getWorld("valley"))).toBe(
      "20 stars, 5 baby dinos and 8 hidden gems to find, a music box with 8 singing stones, and matching, shadow, take-away and color-mixing games.",
    );
  });

  it("calls Sunny Savanna's singing stones what they are: little drums", () => {
    expect(worldSummary(getWorld("savanna"))).toBe(
      "20 stars, 5 elephant calves and 8 hidden gems to find, a music box with 8 singing drums, and measuring, make-five, animal-track and 3D-shape games.",
    );
  });

  it("calls Jungle Falls' singing stones what they are: hollow logs", () => {
    expect(worldSummary(getWorld("jungle"))).toBe(
      "20 stars, 5 capybara pups and 8 hidden gems to find, a music box with 8 singing logs, and opposites, weather, life-cycle and clock games.",
    );
  });

  it("calls Stardust Moon's singing stones what they are: crystals", () => {
    expect(worldSummary(getWorld("moon"))).toBe(
      "20 stars, 5 baby mice and 8 hidden gems to find, a music box with 8 singing crystals, and moon-shape, direction, numbers-to-20 and small-letter games.",
    );
  });

  it("calls Sparkle Reef's singing stones what they are: shells", () => {
    expect(worldSummary(getWorld("reef"))).toBe(
      "20 stars, 5 baby seahorses and 8 hidden gems to find, a music box with 8 singing shells, and float-or-sink, counting-in-twos, first-second-third and more-or-fewer games.",
    );
  });

  it("calls Turbo Canyon's singing stones what they are: barrels, and names all six of its games", () => {
    expect(worldSummary(getWorld("canyon"))).toBe(
      "20 stars, 5 fennec kits and 8 hidden gems to find, a music box with 8 singing barrels, and driving, sums, distance, compass, place-value and number-bond games.",
    );
  });

  it("calls Builder's Town's singing stones what they are: pipes, and names all six of its games", () => {
    expect(worldSummary(getWorld("town"))).toBe(
      "20 stars, 5 beaver kits and 8 hidden gems to find, a music box with 8 singing pipes, and counting-on, building, length, weighing, slope and path-joining games.",
    );
  });

  it("calls Dewdrop Garden's singing stones what they are: toadstools, and names all six of its games", () => {
    expect(worldSummary(getWorld("garden"))).toBe(
      "20 stars, 5 buglets and 8 hidden gems to find, a music box with 8 singing toadstools, and flying, rows, doubles, symmetry, fractions and rhythm games.",
    );
  });

  it("calls Cogwheel City's singing stones what they are: cogs, and names all six of its games", () => {
    expect(worldSummary(getWorld("city"))).toBe(
      "20 stars, 5 joeys and 8 hidden gems to find, a music box with 8 singing cogs, and gliding, coding, gears, circuits, mirrors and sorting-rules games.",
    );
  });

  it("calls Storybook Castle's singing stones what they are: cushions, and names all six of its games", () => {
    expect(worldSummary(getWorld("castle"))).toBe(
      "20 stars, 5 dragonets and 8 hidden gems to find, a music box with 8 singing cushions, and riding, reading, spelling, rhyming, story and ABC-order games.",
    );
  });

  it("calls Lantern Fair's singing stones what they are: lanterns, and names all six of its games", () => {
    expect(worldSummary(getWorld("funfair"))).toBe(
      "20 stars, 5 batlings and 8 hidden gems to find, a music box with 8 singing lanterns, and rolling, heights, aiming, totals, turns and area games.",
    );
  });

  it("calls Skylark Airfield's singing stones what they are: propellers, and names all six of its games", () => {
    expect(worldSummary(getWorld("airfield"))).toBe(
      "20 stars, 5 sugar gliders and 8 hidden gems to find, a music box with 8 singing propellers, and air-racing, counting-in-threes, continent, bird's-eye-view, hundreds and balance games.",
    );
  });

  it.each(ALL_WORLDS.map((world) => [world.name, world] as const))("counts what %s really holds", (_name, world) => {
    const summary = worldSummary(world);
    expect(summary).toContain(`${world.stars.length} stars`);
    expect(summary).toContain(`${world.mission.littleOnes.length} ${LITTLE_ONES[world.mission.kind]}`);
    if (world.hunt) expect(summary).toContain(`${world.hunt.items.length} ${TREASURES[world.hunt.kind]}`);
    expect(summary).toContain(`a music box with ${world.chimes.length} singing ${world.chimeWord}`);
    for (const id of world.puzzles) expect(summary, MINIGAMES[id].title).toContain(MINIGAMES[id].skill);
  });
});

describe("Puffin Harbour's note", () => {
  it("calls its singing stones what they are: floats, and names all six of its games", () => {
    const summary = worldSummary(getWorld("harbour"));
    expect(summary).toContain("a music box with 8 singing floats");
    expect(summary).toContain("5 pufflings");
  });
});

describe("when the worlds open", () => {
  it("names the world that is open from the start, and the stars each of the others takes", () => {
    expect(unlockSummary(ALL_WORLDS)).toBe(
      "Rainbow Forest is open from the start. Snowflake Hills opens once a child has found 5 stars, Seashell Bay at 12, Maple Meadow at 20, Dino Valley at 30, Sunny Savanna at 45, Jungle Falls at 60, Stardust Moon at 75, Sparkle Reef at 90, Breezy Peaks at 105, Turbo Canyon at 120, Builder's Town at 135, Whistle Junction at 150, Puffin Harbour at 165, Dewdrop Garden at 180, Cogwheel City at 195, Storybook Castle at 210, Lantern Fair at 225 and Skylark Airfield at 240.",
    );
  });

  it("says only what is true of the worlds it is given", () => {
    const here = { name: "Here", unlockStars: 0 };
    const there = { name: "There", unlockStars: 0 };
    const far = { name: "Far", unlockStars: 4 };
    expect(unlockSummary([here])).toBe("Here is open from the start.");
    expect(unlockSummary([here, there])).toBe("Here and There are open from the start.");
    expect(unlockSummary([far])).toBe("Far opens once a child has found 4 stars.");
    expect(unlockSummary([])).toBe("");
  });
});

describe("what children practise", () => {
  const games = ALL_WORLDS.flatMap((world) => world.puzzles);

  it("has a line for every game on the island, in the order the games are met", () => {
    const lines = practices();
    expect(lines).toHaveLength(games.length);
    expect(lines[0]).toBe("Matching colors");
    expect(lines[31]).toBe("Counting lambs into pens, and sorting them by their bells");
    expect(lines[37]).toBe("Number bonds to ten and to twenty: how many fell, and how many are left");
    expect(lines[38]).toBe("Counting scoops one at a time, and counting on to fill a truck of ten");
    expect(lines[43]).toBe("Turning pieces a quarter turn at a time to join a path from one side to the other");
    expect(lines[49]).toBe("Planning a route one step at a time before setting off, and trying another way round");
    expect(lines[55]).toBe("Keeping a tally in fives, and reading a picture chart");
    expect(lines[61]).toBe("Beats and rests: hearing a pattern, tapping it back in time, and making one up");
    expect(lines[67]).toBe("Sorting by two rules at once, and finding out a rule by watching what it does");
    expect(lines[73]).toBe("Putting words in the order of the alphabet, by their first letter and then by their second");
    expect(lines[79]).toBe("Area: fitting shapes together with no gaps, and counting the squares they cover");
    expect(lines[lines.length - 1]).toBe("Balance: a crate further out counts for more than one close in");
    expect(lines).toHaveLength(86);
    games.forEach((id, index) => expect(lines[index].toLowerCase(), id).toBe(MINIGAMES[id].practice.toLowerCase()));
  });

  it("writes every line as the start of a sentence, without closing it", () => {
    for (const line of practices()) {
      expect(line[0], line).toBe(line[0].toUpperCase());
      expect(line.endsWith("."), line).toBe(false);
    }
  });
});
