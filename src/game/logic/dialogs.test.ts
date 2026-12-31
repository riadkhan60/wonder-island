import { describe, expect, it } from "vitest";
import { HOUSES, OASIS, TYRES } from "@/game/world/canyon/sites";
import { COMPASS } from "@/game/world/compass";
import { BOATYARD, CHART_ROOM, DRAWBRIDGE, MUSIC_BOX, OFFICE, SHOP } from "@/game/world/harbour/layout";
import { DIGGER_SHED, HUT, MUSIC_CORNER, NEW_ROAD, QUARRY, SCALE_YARD, STREAM } from "@/game/world/town/sites";
import { BUILDING_GAMES } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { hidingHint, placeToldOf, npcDialog, npcMood } from "./dialogs";
import {
  BADGES,
  PUZZLE_ROUNDS,
  completeMission,
  completePuzzleRound,
  createProgress,
  findLittleOne,
  startMission,
  type Progress,
} from "./progression";

const [pip, pop, puddle] = getWorld("forest").mission.littleOnes.map((d) => d.id);
const [flip, flap, flop] = getWorld("snow").mission.littleOnes.map((c) => c.id);
const [bubble, pebble, ripple] = getWorld("beach").mission.littleOnes.map((h) => h.id);
const [prickle, tickle, pickle] = getWorld("meadow").mission.littleOnes.map((h) => h.id);
const [zig, zag, zip, zap, zoom] = getWorld("valley").mission.littleOnes.map((t) => t.id);
const [peanut, biscuit, tumble, popcorn, button] = getWorld("savanna").mission.littleOnes.map((c) => c.id);
const [splish, splash, drip, drop, sploosh] = getWorld("jungle").mission.littleOnes.map((p) => p.id);
const [nibble, squeak, whisker, crumb, cheddar] = getWorld("moon").mission.littleOnes.map((m) => m.id);
const [fizz, curly, wiggle, twirl, swish] = getWorld("reef").mission.littleOnes.map((s) => s.id);
const [ginger, nutmeg, toffee, cocoa, fudge] = getWorld("peaks").mission.littleOnes.map((c) => c.id);
const [dash, scoot, rally, bolt, whizz] = getWorld("canyon").mission.littleOnes.map((k) => k.id);
const [birch, willow, rowan, alder, acorn] = getWorld("town").mission.littleOnes.map((k) => k.id);

const ALL_FRIENDS = ALL_WORLDS.flatMap((world) => world.npcs.map((npc) => npc.id));

function allDucklings(): Progress {
  return [pip, pop, puddle].reduce((p, id) => findLittleOne(p, id), createProgress());
}

function allChicks(): Progress {
  return [flip, flap, flop].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Dottie the Duck", () => {
  it("asks for help and starts the rescue the first time", () => {
    const script = npcDialog("dottie", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    expect(script.lines.join(" ")).toMatch(/duckling/i);
  });

  it("tells Milo how many are still missing and where to look", () => {
    const p = findLittleOne(startMission(createProgress(), "forest"), pip);
    const script = npcDialog("dottie", p);
    expect(script.action).toBeUndefined();
    const text = script.lines.join(" ");
    expect(text).toMatch(/\b1\b|one/i);
    expect(text).toMatch(/\b2\b|two/i);
    // The hint is about a duckling that is still lost, never about the found one.
    expect(text).not.toMatch(/Pip /);
    expect(text).toMatch(/Pop|Puddle/);
  });

  it("thanks Milo and completes the rescue when all three are back", () => {
    expect(npcDialog("dottie", allDucklings()).action).toEqual({ type: "complete-rescue" });
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("dottie", completeMission(allDucklings(), "forest"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in Snowflake Hills", () => {
    expect(npcDialog("dottie", allChicks()).action).toEqual({ type: "start-rescue" });
  });
});

describe("Penny the Penguin", () => {
  it("asks Milo to find her hiding chicks", () => {
    const script = npcDialog("penny", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/hide-and-seek/i);
    expect(text).toMatch(/Flip, Flap and Flop/);
  });

  it("tells Milo how many are still hiding and where to look", () => {
    const p = findLittleOne(findLittleOne(startMission(createProgress(), "snow"), flip), flap);
    const script = npcDialog("penny", p);
    expect(script.action).toBeUndefined();
    const text = script.lines.join(" ");
    expect(text).toMatch(/two/i);
    expect(text).toMatch(/one/i);
    expect(text).toMatch(/Flop/);
    expect(text).not.toMatch(/Flip |Flap /);
  });

  it("calls them in for supper once all three follow Milo", () => {
    expect(npcDialog("penny", allChicks()).action).toEqual({ type: "complete-rescue" });
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("penny", completeMission(allChicks(), "snow"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });
});

function allHatchlings(): Progress {
  return [bubble, pebble, ripple].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Tilly the Turtle", () => {
  it("asks Milo to bring her little turtles back, by name", () => {
    const script = npcDialog("tilly", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/turtle/i);
    expect(text).toMatch(/Bubble, Pebble and Ripple/);
  });

  it("tells Milo how many are still out and where to look", () => {
    const p = findLittleOne(startMission(createProgress(), "beach"), bubble);
    const script = npcDialog("tilly", p);
    expect(script.action).toBeUndefined();
    const text = script.lines.join(" ");
    expect(text).toMatch(/one/i);
    expect(text).toMatch(/two/i);
    expect(text).toMatch(/Pebble/);
    expect(text).not.toMatch(/Bubble /);
  });

  it("points at a place a child can find for each little turtle", () => {
    const hintAfter = (found: string[]) =>
      npcDialog("tilly", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "beach"))).lines[1];
    expect(hintAfter([])).toMatch(/Bubble.*sandcastle/i);
    expect(hintAfter([bubble])).toMatch(/Pebble.*boat/i);
    expect(hintAfter([bubble, pebble])).toMatch(/Ripple.*yellow beach umbrella/i);
  });

  it("welcomes them back once all three follow Milo", () => {
    expect(npcDialog("tilly", allHatchlings()).action).toEqual({ type: "complete-rescue" });
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("tilly", completeMission(allHatchlings(), "beach"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("tilly", allChicks()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("penny", allHatchlings()).action).toEqual({ type: "start-rescue" });
  });
});

function allHoglets(): Progress {
  return [prickle, tickle, pickle].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Hattie the Hedgehog", () => {
  it("asks Milo to bring her hoglets home, by name", () => {
    const script = npcDialog("hattie", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/hoglet/i);
    expect(text).toMatch(/Prickle, Tickle and Pickle/);
    expect(script.lines[0]).toMatch(/^Snuffle, snuffle!/);
  });

  it("tells Milo how many are still out and where to look", () => {
    const p = findLittleOne(startMission(createProgress(), "meadow"), prickle);
    const script = npcDialog("hattie", p);
    expect(script.action).toBeUndefined();
    const text = script.lines.join(" ");
    expect(text).toMatch(/one/i);
    expect(text).toMatch(/two/i);
    expect(text).toMatch(/Tickle/);
    expect(text).not.toMatch(/Prickle /);
  });

  it("points at a place a child can find for each hoglet", () => {
    const hintAfter = (found: string[]) =>
      npcDialog("hattie", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "meadow"))).lines[1];
    expect(hintAfter([])).toMatch(/Prickle.*cart.*bridge/i);
    expect(hintAfter([prickle])).toMatch(/Tickle.*hay.*pumpkin house/i);
    expect(hintAfter([prickle, tickle])).toMatch(/Pickle.*apple.*giant pumpkins/i);
  });

  it("welcomes them home once all three follow Milo", () => {
    expect(npcDialog("hattie", allHoglets()).action).toEqual({ type: "complete-rescue" });
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("hattie", completeMission(allHoglets(), "meadow"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("hattie", allHatchlings()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("tilly", allHoglets()).action).toEqual({ type: "start-rescue" });
  });
});

function allTrikes(): Progress {
  return [zig, zag, zip, zap, zoom].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Tessa the Triceratops", () => {
  const after = (found: string[]) =>
    npcDialog("tessa", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "valley")));

  it("asks Milo to bring her five little ones home, by name", () => {
    const script = npcDialog("tessa", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five little ones/i);
    expect(text).toMatch(/Zig, Zag, Zip, Zap and Zoom/);
    expect(script.lines[0]).toMatch(/^Honk, honk!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five/i);
  });

  it("counts in words how many are found and how many are still out, all the way up", () => {
    expect(after([zig]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([zig, zag]).lines[0]).toBe("You found two! Only three more to find.");
    expect(after([zig, zag, zip]).lines[0]).toBe("You found three! Only two more to find.");
    expect(after([zig, zag, zip, zap]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each little one, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Zig.*stone steps.*eggs/i);
    expect(after([zig]).lines[1]).toMatch(/Zag.*singing stones.*Rory/i);
    expect(after([zig, zag]).lines[1]).toMatch(/Zip.*lake.*eggs/i);
    expect(after([zig, zag, zip]).lines[1]).toMatch(/Zap.*giant ferns.*Annie/i);
    expect(after([zig, zag, zip, zap]).lines[1]).toMatch(/Zoom.*sea.*egg house.*Rory/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([zoom, zig]).lines[1]).toMatch(/^Zag/);
  });

  it("welcomes them back to the nest once all five follow Milo, and not before", () => {
    expect(after([zig, zag, zip, zap]).action).toBeUndefined();
    const script = npcDialog("tessa", allTrikes());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/nest/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("tessa", completeMission(allTrikes(), "valley"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("tessa", allHoglets()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("hattie", allTrikes()).action).toEqual({ type: "start-rescue" });
  });
});

function allCalves(): Progress {
  return [peanut, biscuit, tumble, popcorn, button].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Ellie the Elephant", () => {
  const after = (found: string[]) =>
    npcDialog("ellie", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "savanna")));

  it("asks Milo to bring her five calves home, by name", () => {
    const script = npcDialog("ellie", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five calves/i);
    expect(text).toMatch(/Peanut, Biscuit, Tumble, Popcorn and Button/);
    expect(script.lines[0]).toMatch(/^Toot, toot!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five calves/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([peanut]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([peanut, biscuit, tumble, popcorn]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each calf, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Peanut.*top of Table Rock/i);
    expect(after([peanut]).lines[1]).toMatch(/Biscuit.*drums.*baobab/i);
    expect(after([peanut, biscuit]).lines[1]).toMatch(/Tumble.*watering hole/i);
    expect(after([peanut, biscuit, tumble]).lines[1]).toMatch(/Popcorn.*tall grass/i);
    expect(after([peanut, biscuit, tumble, popcorn]).lines[1]).toMatch(/Button.*hut/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([button, peanut]).lines[1]).toMatch(/^Biscuit/);
  });

  it("calls them into the mud pool once all five follow Milo, and not before", () => {
    expect(after([peanut, biscuit, tumble, popcorn]).action).toBeUndefined();
    const script = npcDialog("ellie", allCalves());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/mud/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("ellie", completeMission(allCalves(), "savanna"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("ellie", allTrikes()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("tessa", allCalves()).action).toEqual({ type: "start-rescue" });
  });
});

function allPups(): Progress {
  return [splish, splash, drip, drop, sploosh].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Lulu the Capybara", () => {
  const after = (found: string[]) =>
    npcDialog("lulu", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "jungle")));

  it("asks Milo to bring her five pups home, by name", () => {
    const script = npcDialog("lulu", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five pups/i);
    expect(text).toMatch(/Splish, Splash, Drip, Drop and Sploosh/);
    expect(script.lines[0]).toMatch(/^Squeak, squeak!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five pups/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([drip]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([splish, splash, drip]).lines[0]).toBe("You found three! Only two more to find.");
  });

  it("points at a place a child can find for each pup, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Splish.*top of the waterfall/i);
    expect(after([splish]).lines[1]).toMatch(/Splash.*singing logs.*kapok/i);
    expect(after([splish, splash]).lines[1]).toMatch(/Drip.*pool under the waterfall/i);
    expect(after([splish, splash, drip]).lines[1]).toMatch(/Drop.*giant leaves/i);
    expect(after([splish, splash, drip, drop]).lines[1]).toMatch(/Sploosh.*beach.*hut/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([sploosh, splish]).lines[1]).toMatch(/^Splash/);
  });

  it("calls them into the warm pool once all five follow Milo, and not before", () => {
    expect(after([splish, splash, drip, drop]).action).toBeUndefined();
    const script = npcDialog("lulu", allPups());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/warm pool/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("lulu", completeMission(allPups(), "jungle"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("lulu", allCalves()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("ellie", allPups()).action).toEqual({ type: "start-rescue" });
  });
});

function allMice(): Progress {
  return [nibble, squeak, whisker, crumb, cheddar].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Mimi the Moon Mouse", () => {
  const after = (found: string[]) =>
    npcDialog("mimi", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "moon")));

  it("asks Milo to bring her five baby mice back to the picnic, by name", () => {
    const script = npcDialog("mimi", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five baby mice/i);
    expect(text).toMatch(/Nibble, Squeak, Whisker, Crumb and Cheddar/);
    expect(text).toMatch(/picnic/i);
    expect(script.lines[0]).toMatch(/^Pitter, patter!/);
    expect(script.lines[0]).toMatch(/Welcome to Stardust Moon!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five baby mice/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([whisker]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([nibble, squeak, whisker, crumb]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each baby mouse, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Nibble.*Big Crater.*Cosmo/i);
    expect(after([nibble]).lines[1]).toMatch(/Squeak.*singing crystals.*rocket/i);
    expect(after([nibble, squeak]).lines[1]).toMatch(/Whisker.*Star Pool.*trampoline/i);
    expect(after([nibble, squeak, whisker]).lines[1]).toMatch(/Crumb.*giant crystals.*Nova/i);
    expect(after([nibble, squeak, whisker, crumb]).lines[1]).toMatch(/Cheddar.*rocket/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([cheddar, nibble]).lines[1]).toMatch(/^Squeak/);
  });

  it("calls them to the cheese once all five follow Milo, and not before", () => {
    expect(after([nibble, squeak, whisker, crumb]).action).toBeUndefined();
    const script = npcDialog("mimi", allMice());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/cheese/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("mimi", completeMission(allMice(), "moon"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("mimi", allPups()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("lulu", allMice()).action).toEqual({ type: "start-rescue" });
  });
});

function allSeahorses(): Progress {
  return [fizz, curly, wiggle, twirl, swish].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Simon the Seahorse", () => {
  const after = (found: string[]) =>
    npcDialog("simon", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "reef")));

  it("asks Milo to bring his five babies home to the nursery, by name", () => {
    const script = npcDialog("simon", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five babies/i);
    expect(text).toMatch(/Fizz, Curly, Wiggle, Twirl and Swish/);
    expect(text).toMatch(/home/i);
    expect(script.lines[0]).toMatch(/^Blub, blub!/);
    expect(script.lines[0]).toMatch(/Welcome to Sparkle Reef!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that he is their dad: seahorse dads are the ones who carry the babies", () => {
    expect(npcDialog("simon", createProgress()).lines.join(" ")).toMatch(/seahorse dad/i);
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five babies/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([wiggle]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([fizz, curly, wiggle, twirl]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each baby, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Fizz.*sunken ship/i);
    expect(after([fizz]).lines[1]).toMatch(/Curly.*singing shells.*submarine/i);
    expect(after([fizz, curly]).lines[1]).toMatch(/Wiggle.*giant clam.*pearl/i);
    expect(after([fizz, curly, wiggle]).lines[1]).toMatch(/Twirl.*giant anemones.*Della/i);
    expect(after([fizz, curly, wiggle, twirl]).lines[1]).toMatch(/Swish.*tall green kelp forest/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([swish, fizz]).lines[1]).toMatch(/^Curly/);
  });

  it("calls them to their cradles once all five follow Milo, and not before", () => {
    expect(after([fizz, curly, wiggle, twirl]).action).toBeUndefined();
    const script = npcDialog("simon", allSeahorses());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/cradle/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("simon", completeMission(allSeahorses(), "reef"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("simon", allMice()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("mimi", allSeahorses()).action).toEqual({ type: "start-rescue" });
  });
});

function allCubs(): Progress {
  return [ginger, nutmeg, toffee, cocoa, fudge].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Ruby the Red Panda", () => {
  const after = (found: string[]) =>
    npcDialog("ruby", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "peaks")));

  it("asks Milo to bring her five cubs home, by name", () => {
    const script = npcDialog("ruby", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five cubs/i);
    expect(text).toMatch(/Ginger, Nutmeg, Toffee, Cocoa and Fudge/);
    expect(text).toMatch(/home/i);
    expect(script.lines[0]).toMatch(/^Huff, huff!/);
    expect(script.lines[0]).toMatch(/Welcome to Breezy Peaks!/);
    expect(script.actionLabel).toBeTruthy();
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five cubs/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([toffee]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([ginger, nutmeg, toffee, cocoa]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each cub, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Ginger.*far side.*lake/i);
    expect(after([ginger]).lines[1]).toMatch(/Nutmeg.*Gus.*sea/i);
    expect(after([ginger, nutmeg]).lines[1]).toMatch(/Toffee.*hay bales/i);
    expect(after([ginger, nutmeg, toffee]).lines[1]).toMatch(/Cocoa.*sled run/i);
    // The top is a long way up: she says how to get there.
    expect(after([ginger, nutmeg, toffee, cocoa]).lines[1]).toMatch(/Fudge.*top of the mountain.*trail.*cable car/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([fudge, ginger]).lines[1]).toMatch(/^Nutmeg/);
  });

  it("calls them into the bamboo once all five follow Milo, and not before", () => {
    expect(after([ginger, nutmeg, toffee, cocoa]).action).toBeUndefined();
    const script = npcDialog("ruby", allCubs());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.lines.join(" ")).toMatch(/bamboo/i);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("ruby", completeMission(allCubs(), "peaks"));
    expect(script.action).toBeUndefined();
    expect(script.lines.join(" ")).toMatch(/thank/i);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("ruby", allSeahorses()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("simon", allCubs()).action).toEqual({ type: "start-rescue" });
  });
});

function allKits(): Progress {
  return [dash, scoot, rally, bolt, whizz].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Juno the Fennec Fox", () => {
  const after = (found: string[]) =>
    npcDialog("juno", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "canyon")));

  it("asks Milo to bring her five kits home, by name", () => {
    const script = npcDialog("juno", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five kits/i);
    expect(text).toMatch(/Dash, Scoot, Rally, Bolt and Whizz/);
    expect(text).toMatch(/home/i);
    expect(script.lines[0]).toMatch(/^Yap, yap! Hello, Milo!/);
    expect(script.lines[0]).toMatch(/Welcome to Turbo Canyon!/);
    // She asks; she does not tell. And the button answers in Milo's own words.
    // What comes after is only where the first of them hides.
    expect(script.lines.at(-2)).toMatch(/^Can you find .* and bring them home\?$/);
    expect(script.actionLabel).toBe("I will find them!");
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toMatch(/five kits/i);
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([rally]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([dash, scoot, rally, bolt]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("points at a place a child can find for each kit, whichever is still out", () => {
    expect(after([]).lines[1]).toMatch(/Dash.*oasis.*palm trees/i);
    expect(after([dash]).lines[1]).toMatch(/Scoot.*house with the brown roof/i);
    expect(after([dash, scoot]).lines[1]).toMatch(/Rally.*house with the pink roof/i);
    expect(after([dash, scoot, rally]).lines[1]).toMatch(/Bolt.*house with the red roof/i);
    expect(after([dash, scoot, rally, bolt]).lines[1]).toMatch(/Whizz.*tire.*Arlo/i);
    // Found in another order, the hint is for the first one still out.
    expect(after([whizz, dash]).lines[1]).toMatch(/^Scoot/);
  });

  it("tells the truth about where each kit is: the hints follow the kits' real hiding places", () => {
    const canyon = getWorld("canyon");
    const place = (id: string) => canyon.mission.littleOnes.find((kit) => kit.id === id)!;
    const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    // Dash paddles by the oasis pool.
    expect(gap(place(dash), OASIS)).toBeLessThan(OASIS.radius + 6);
    // Scoot, Rally and Bolt are each behind a house: the hint names the house that is nearest to the kit.
    const nearestHouse = (id: string) => [...COMPASS].sort((a, b) => gap(place(id), HOUSES[a]) - gap(place(id), HOUSES[b]))[0];
    expect(nearestHouse(scoot)).toBe("east");
    expect(nearestHouse(rally)).toBe("south-west");
    expect(nearestHouse(bolt)).toBe("north");
    for (const id of [scoot, rally, bolt]) expect(gap(place(id), HOUSES[nearestHouse(id)]), id).toBeLessThan(8);
    expect(after([dash]).lines[1]).toContain("house with the brown roof");
    expect(after([dash, scoot]).lines[1]).toContain("house with the pink roof");
    expect(after([dash, scoot, rally]).lines[1]).toContain("house with the red roof");
    // Whizz is by the bouncy tyre in the lane, not far from where Arlo waits.
    const arlo = canyon.npcs.find((npc) => npc.id === "arlo")!;
    const laneTyre = TYRES.find((tyre) => tyre.id === "lane")!;
    expect(gap(place(whizz), laneTyre)).toBeLessThan(8);
    expect(gap(place(whizz), arlo)).toBeLessThan(30);
  });

  it("names the houses by the colors of their roofs: no compass is on the screen until the postman's game", () => {
    const hints = [after([dash]), after([dash, scoot]), after([dash, scoot, rally])].map((script) => script.lines[1]);
    for (const hint of hints) expect(hint).toMatch(/behind the house with the (brown|pink|red) roof/);
  });

  it("calls them into the den once all five follow Milo, and not before", () => {
    expect(after([dash, scoot, rally, bolt]).action).toBeUndefined();
    const script = npcDialog("juno", allKits());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.actionLabel).toBe("Hooray!");
    // She counts them in, then thanks Milo.
    expect(script.lines).toHaveLength(2);
    expect(script.lines[0]).toMatch(/^Yap, yap! All five! Into the den/);
    expect(script.lines[1]).toMatch(/^Thank you, Milo\./);
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("juno", completeMission(allKits(), "canyon"));
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toBe("Thank you for bringing my kits home, Milo!");
    expect(script.lines).toHaveLength(2);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("juno", allCubs()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("ruby", allKits()).action).toEqual({ type: "start-rescue" });
  });
});

function allTownKits(): Progress {
  return [birch, willow, rowan, alder, acorn].reduce((p, id) => findLittleOne(p, id), createProgress());
}

describe("Marnie the Puffin", () => {
  const { littleOnes } = getWorld("harbour").mission;
  const after = (found: readonly string[]) => npcDialog("marnie", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "harbour")));

  it("asks for her pufflings, counts them, and is thankful", () => {
    const first = npcDialog("marnie", createProgress());
    expect(first.action).toEqual({ type: "start-rescue" });
    for (const little of littleOnes) expect(first.lines.join(" ")).toContain(little.name);
    expect(after([]).lines[0]).toBe("My five pufflings are still out looking at the boats.");
    const all = after(littleOnes.map((p) => p.id));
    expect(all.action).toEqual({ type: "complete-rescue" });
    const done = completeMission(littleOnes.reduce((p, l) => findLittleOne(p, l.id), startMission(createProgress(), "harbour")), "harbour");
    expect(npcDialog("marnie", done).lines[0]).toContain("Thank you");
  });

  it("tells the truth about where each puffling is", () => {
    const at = Object.fromEntries(littleOnes.map((p) => [p.id, p]));
    const hint = (id: string) => after(littleOnes.filter((p) => p.id !== id).map((p) => p.id)).lines[1];
    // North is the way z falls, and east the way x rises.
    expect(hint("sprat")).toContain("between the harbor office and the boatyard");
    expect(at.sprat.z).toBeLessThan(OFFICE.z);
    expect(at.sprat.z).toBeGreaterThan(BOATYARD.z);
    expect(hint("minnow")).toContain("far past the singing glass floats");
    expect(at.minnow.z).toBeLessThan(MUSIC_BOX.z);
    expect(at.minnow.x).toBeGreaterThan(30);
    expect(hint("shrimp")).toContain("near Sylvie's chart room");
    expect(at.shrimp.z).toBeGreaterThan(CHART_ROOM.z);
    expect(Math.hypot(at.shrimp.x - CHART_ROOM.x, at.shrimp.z - CHART_ROOM.z)).toBeLessThan(18);
    expect(hint("winkle")).toContain("between Lottie's shop and the fish market");
    expect(at.winkle.z).toBeGreaterThan(SHOP.z);
    expect(Math.hypot(at.winkle.x - SHOP.x, at.winkle.z - SHOP.z)).toBeLessThan(18);
    expect(hint("cockle")).toContain("close to the drawbridge");
    expect(at.cockle.x).toBeLessThan(DRAWBRIDGE.x);
    expect(Math.hypot(at.cockle.x - DRAWBRIDGE.x, at.cockle.z - DRAWBRIDGE.z)).toBeLessThan(20);
  });
});

describe("Bea the Beaver", () => {
  const after = (found: string[]) =>
    npcDialog("bea", found.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "town")));

  it("asks Bea's kits home and thanks Milo by name", () => {
    const script = npcDialog("bea", createProgress());
    expect(script.action).toEqual({ type: "start-rescue" });
    const text = script.lines.join(" ");
    expect(text).toMatch(/five kits/i);
    expect(text).toMatch(/Birch, Willow, Rowan, Alder and Acorn/);
    expect(text).toMatch(/home/i);
    expect(script.lines[0]).toBe("Slap, slap! Hello, Milo! Welcome to Builder's Town!");
    // She asks; she does not tell. And the button answers in Milo's own words.
    // What comes after is only where the first of them hides.
    expect(script.lines.at(-2)).toMatch(/^Can you find .* and bring them home\?$/);
    expect(script.actionLabel).toBe("I will find them!");
    // Once they are all home, she counts them in and thanks Milo.
    const home = npcDialog("bea", allTownKits());
    expect(home.lines).toEqual(["Slap, slap! All five! Into the lodge, my little builders!", "Thank you, Milo. You are a true town friend!"]);
    expect(npcDialog("bea", completeMission(allTownKits(), "town")).lines[0]).toBe("Thank you for bringing my kits home, Milo!");
  });

  it("says that all five are still out before any is found", () => {
    const script = after([]);
    expect(script.action).toBeUndefined();
    expect(script.lines[0]).toBe("My five kits are still out watching the builders.");
  });

  it("counts in words how many are found and how many are still out", () => {
    expect(after([rowan]).lines[0]).toBe("You found one! Only four more to find.");
    expect(after([birch, willow, rowan, alder]).lines[0]).toBe("You found four! Only one more to find.");
  });

  it("gives every kit a hiding hint that names a place in the town", () => {
    expect(after([]).lines[1]).toBe("Birch plays in the grass, between the digger shed and Sprout.");
    expect(after([birch]).lines[1]).toBe("Willow plays in the grass, past the big sand pile.");
    expect(after([birch, willow]).lines[1]).toBe("Rowan plays across the stream, past the singing pipes.");
    expect(after([birch, willow, rowan]).lines[1]).toBe("Alder watches Hazel's new road from behind the fence.");
    expect(after([birch, willow, rowan, alder]).lines[1]).toBe("Acorn plays in the grass, near Mabel and her weighbridge.");
    // Found in another order, the hint is for the first one still out.
    expect(after([acorn, birch]).lines[1]).toMatch(/^Willow/);
  });

  it("tells the truth about where each kit is: the hints follow the kits' real hiding places", () => {
    const town = getWorld("town");
    const place = (id: string) => {
      const kit = town.mission.littleOnes.find((each) => each.id === id);
      if (!kit) throw new Error(`no kit ${id}`);
      return kit;
    };
    const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    // West is the way x falls, and north the way z falls.
    // Birch is past the digger shed, going west from Milo's hut.
    expect(place(birch).x).toBeLessThan(DIGGER_SHED.x);
    expect(DIGGER_SHED.x).toBeLessThan(HUT.x);
    expect(gap(place(birch), DIGGER_SHED)).toBeLessThan(15);
    expect(Math.abs(place(birch).x - HUT.x)).toBeGreaterThan(Math.abs(place(birch).z - HUT.z));
    // Willow is west of the sand pile and beyond the quarry's west edge, in line with the pile.
    expect(place(willow).x).toBeLessThan(QUARRY.ground.west);
    expect(Math.abs(place(willow).z - QUARRY.pile.z)).toBeLessThan(5);
    expect(gap(place(willow), QUARRY.pile)).toBeLessThan(20);
    // Rowan is on the far side of the stream, past its bank, and east of the singing pipes.
    const streamZ = (x: number) => {
      const points = STREAM.points;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        if (x <= b.x) return a.z + ((x - a.x) / (b.x - a.x)) * (b.z - a.z);
      }
      return points[points.length - 1].z;
    };
    expect(place(rowan).z).toBeLessThan(streamZ(place(rowan).x) - STREAM.halfWidth - STREAM.bank);
    expect(place(rowan).x).toBeGreaterThan(MUSIC_CORNER.x);
    expect(gap(place(rowan), MUSIC_CORNER)).toBeLessThan(25);
    // Alder is beside the new road, just beyond the fence on its east side, along its length.
    expect(place(alder).x).toBeGreaterThan(NEW_ROAD.x + NEW_ROAD.halfWidth + 0.5);
    expect(place(alder).x - NEW_ROAD.x).toBeLessThan(12);
    expect(place(alder).z).toBeLessThan(NEW_ROAD.z);
    expect(place(alder).z).toBeGreaterThan(NEW_ROAD.z - NEW_ROAD.length);
    // Acorn is south and east of the big balance, beyond the weighbridge yard.
    expect(place(acorn).z).toBeGreaterThan(SCALE_YARD.ground.south);
    expect(place(acorn).x).toBeGreaterThan(SCALE_YARD.scale.x);
    expect(gap(place(acorn), SCALE_YARD.scale)).toBeLessThan(20);
  });

  it("calls them into the lodge once all five follow Milo, and not before", () => {
    expect(after([birch, willow, rowan, alder]).action).toBeUndefined();
    const script = npcDialog("bea", allTownKits());
    expect(script.action).toEqual({ type: "complete-rescue" });
    expect(script.actionLabel).toBe("Hooray!");
  });

  it("just says thank you afterwards", () => {
    const script = npcDialog("bea", completeMission(allTownKits(), "town"));
    expect(script.action).toBeUndefined();
    expect(script.lines).toHaveLength(2);
  });

  it("is not moved by what happens in the other worlds", () => {
    expect(npcDialog("bea", allKits()).action).toEqual({ type: "start-rescue" });
    expect(npcDialog("juno", allTownKits()).action).toEqual({ type: "start-rescue" });
  });
});

describe("the friends with a game", () => {
  it("offer their puzzles", () => {
    expect(npcDialog("olive", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "colors" });
    expect(npcDialog("bruno", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "shapes" });
    expect(npcDialog("finn", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "counting" });
    expect(npcDialog("wally", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "sizes" });
    expect(npcDialog("coral", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "patterns" });
    expect(npcDialog("mango", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "adding" });
    expect(npcDialog("sadie", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "letters" });
    expect(npcDialog("rosie", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "sequence" });
    expect(npcDialog("stella", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "halves" });
    expect(npcDialog("rory", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "shadows" });
    expect(npcDialog("benny", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "subtracting" });
    expect(npcDialog("annie", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "mixing" });
    expect(npcDialog("gigi", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "heights" });
    expect(npcDialog("hugo", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "fives" });
    expect(npcDialog("zara", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "tracks" });
    expect(npcDialog("mika", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "solids" });
    expect(npcDialog("cleo", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "opposites" });
    expect(npcDialog("toby", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "weather" });
    expect(npcDialog("fern", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "growing" });
    expect(npcDialog("sasha", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "clocks" });
    expect(npcDialog("luna", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "phases" });
    expect(npcDialog("cosmo", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "arrows" });
    expect(npcDialog("nova", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "teens" });
    expect(npcDialog("dusty", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "lowercase" });
    expect(npcDialog("otis", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "floating" });
    expect(npcDialog("opal", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "twos" });
    expect(npcDialog("della", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "ordinals" });
    expect(npcDialog("polly", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "comparing" });
    expect(npcDialog("yuki", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "racing" });
    expect(npcDialog("skye", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "flying" });
    expect(npcDialog("gus", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "climbing" });
    expect(npcDialog("lola", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "herding" });
    expect(npcDialog("zola", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "laps" });
    expect(npcDialog("ozzie", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "gates" });
    expect(npcDialog("roxy", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "jumps" });
    expect(npcDialog("humphrey", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "parcels" });
    expect(npcDialog("daisy", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "parking" });
    expect(npcDialog("arlo", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "skittles" });
    expect(npcDialog("digby", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "digging" });
    expect(npcDialog("nell", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "stacking" });
    expect(npcDialog("hazel", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "bridging" });
    expect(npcDialog("mabel", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "weighing" });
    expect(npcDialog("sprout", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "rolling" });
    expect(npcDialog("wilf", createProgress()).action).toEqual({ type: "start-puzzle", puzzle: "piping" });
  });

  it("invites Milo to each town game and asks again after", () => {
    const friends = [
      ["digby", "digging"],
      ["nell", "stacking"],
      ["hazel", "bridging"],
      ["mabel", "weighing"],
      ["sprout", "rolling"],
      ["wilf", "piping"],
    ] as const;
    const townDone = BUILDING_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    for (const [npc, puzzle] of friends) {
      const invite = npcDialog(npc, createProgress());
      expect(invite.action, npc).toEqual({ type: "start-puzzle", puzzle });
      expect(invite.actionLabel, npc).toBe("Let's play!");
      // Each says hello to Milo by name first, after a sound of their own, and then how the game is played.
      expect(invite.lines, npc).toHaveLength(3);
      expect(invite.lines[0], npc).toMatch(/^[A-Z][a-z-]+(, [a-z]+)?! Hello, Milo! /);
      const again = npcDialog(npc, townDone);
      expect(again.action, npc).toEqual({ type: "start-puzzle", puzzle });
      expect(again.actionLabel, npc).toBe("Play again!");
      expect(again.lines, npc).toHaveLength(2);
      expect(again.lines[1], npc).toMatch(/^Do you want to .* again\?$/);
    }
    const said = (npc: (typeof friends)[number][0]) => npcDialog(npc, createProgress()).lines.join(" ");
    const digby = said("digby");
    expect(digby).toMatch(/digger/i);
    expect(digby).toMatch(/sand pile/i);
    expect(digby).toMatch(/Scoop/);
    expect(digby).toMatch(/truck/i);
    expect(digby).toMatch(/count/i);
    const nell = said("nell");
    expect(nell).toMatch(/crane/i);
    expect(nell).toMatch(/Swing the hook/);
    expect(nell).toMatch(/Lower it/);
    expect(nell).toMatch(/picture/i);
    const hazel = said("hazel");
    expect(hazel).toMatch(/ditch/i);
    expect(hazel).toMatch(/measure/i);
    expect(hazel).toMatch(/plank/i);
    expect(hazel).toMatch(/drive/i);
    const mabel = said("mabel");
    expect(mabel).toMatch(/scale/i);
    expect(mabel).toMatch(/heavier side goes down/i);
    expect(mabel).toMatch(/add a brick/i);
    expect(mabel).toMatch(/take one off/);
    expect(mabel).toMatch(/level/i);
    const sprout = said("sprout");
    expect(sprout).toMatch(/ramp/i);
    expect(sprout).toMatch(/Higher/);
    expect(sprout).toMatch(/Lower/);
    expect(sprout).toMatch(/Let go/);
    expect(sprout).toMatch(/higher.*further/i);
    const wilf = said("wilf");
    expect(wilf).toMatch(/fountain/i);
    expect(wilf).toMatch(/tap a pipe to turn it/i);
    expect(wilf).toMatch(/join/i);
    // Nobody speaks of winning or losing, of being quick, of a clock, or of breaking anything: not before a game, and not after it either.
    const afterwards = friends.map(([npc]) => npcDialog(npc, townDone).lines.join(" "));
    for (const words of [digby, nell, hazel, mabel, sprout, wilf, ...afterwards]) {
      expect(words).not.toMatch(/\b(win|won|lose|lost|beat|hurry|quick|fast|time|late|crash|smash|bash|hit|wreck|break|broke)/i);
    }
    // And after a round, each praises Milo with the name on the sticker it gives.
    expect(npcDialog("digby", townDone).lines[0]).toBe("Dig, dig! You are a digger driver, Milo!");
    expect(npcDialog("nell", townDone).lines[0]).toBe("Gulp, gulp! You are a crane captain, Milo!");
    expect(npcDialog("hazel", townDone).lines[0]).toBe("Rat-a-tat! You are a bridge builder, Milo!");
    expect(npcDialog("mabel", townDone).lines[0]).toBe("Oink, oink! Just the same, every load! Well done, Milo!");
    expect(npcDialog("sprout", townDone).lines[0]).toBe("Whirr, whirr! You are a barrel roller, Milo!");
    expect(npcDialog("wilf", townDone).lines[0]).toBe("Sniff, sniff! You are a pipe fitter, Milo!");
  });

  it("say how each driving game is played before it starts: the pedals, and what to drive to", () => {
    const said = (npc: "zola" | "ozzie" | "roxy" | "humphrey" | "daisy" | "arlo") => npcDialog(npc, createProgress()).lines.join(" ");
    // Each of them says hello to Milo by name first, after a sound of their own.
    for (const npc of ["zola", "ozzie", "roxy", "humphrey", "daisy", "arlo"] as const) {
      expect(npcDialog(npc, createProgress()).lines[0], npc).toMatch(/^[A-Z][a-z-]+(, [a-z]+)?! Hello, Milo! /);
      expect(npcDialog(npc, createProgress()).lines, npc).toHaveLength(3);
    }
    const zola = said("zola");
    expect(zola).toMatch(/Canyon Cup/);
    // And who Milo races: everyone he has met on the island.
    expect(zola).toMatch(/friends from every world/i);
    // The pedals are new: the first friend with a race names them both, and what each is for.
    expect(zola).toMatch(/Go to drive/);
    expect(zola).toMatch(/Brake to slow down for the bends/);
    expect(zola).toMatch(/Steer left and right/);
    expect(zola).toMatch(/stripe/i);
    expect(zola).toMatch(/laps/i);
    expect(zola).toMatch(/first three/i);
    const ozzie = said("ozzie");
    expect(ozzie).toMatch(/show you a sum/i);
    expect(ozzie).toMatch(/three gates/i);
    expect(ozzie).toMatch(/drive.*through the gate/i);
    const roxy = said("roxy");
    expect(roxy).toMatch(/ramp/i);
    expect(roxy).toMatch(/start lines/i);
    expect(roxy).toMatch(/further back.*further/i);
    expect(roxy).toMatch(/landing pad/i);
    expect(roxy).toMatch(/press Go/);
    const humphrey = said("humphrey");
    expect(humphrey).toMatch(/parcels/i);
    expect(humphrey).toMatch(/eight houses/i);
    expect(humphrey).toMatch(/north, east, south, west/i);
    expect(humphrey).toMatch(/compass/i);
    expect(humphrey).toMatch(/mailbox/i);
    const daisy = said("daisy");
    expect(daisy).toMatch(/parking lot/i);
    expect(daisy).toMatch(/bay/i);
    expect(daisy).toMatch(/number on its sign/i);
    expect(daisy).toMatch(/number puzzle/i);
    expect(daisy).toMatch(/slowly/i);
    expect(daisy).toMatch(/stop inside the lines/i);
    const arlo = said("arlo");
    expect(arlo).toMatch(/skittles/i);
    // The skittles are bumped over, softly: nothing is smashed.
    expect(arlo).toMatch(/bump the skittles over/i);
    expect(arlo).toMatch(/two tries/i);
    expect(arlo).toMatch(/how many fell.*how many are left/i);
    expect(arlo).toMatch(/Tap the number!/);
    // Nobody speaks of winning or losing, of being quick, of a clock, or of breaking anything:
    // not before a game, and not after it either.
    const canyonDone = (["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    const afterwards = (["zola", "ozzie", "roxy", "humphrey", "daisy", "arlo"] as const).map((npc) => npcDialog(npc, canyonDone).lines.join(" "));
    for (const words of [zola, ozzie, roxy, humphrey, daisy, arlo, ...afterwards]) {
      expect(words).not.toMatch(/\b(win|won|lose|lost|beat|hurry|quick|fast|time|late|crash|smash|bash|hit|wreck|break|broke)/i);
    }
  });

  it("praise Milo after a driving game with the very name on its sticker", () => {
    const canyonDone = (["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    const stickers = { zola: "cup-racer", ozzie: "sum-driver", roxy: "long-jumper", humphrey: "special-delivery", daisy: "neat-parker", arlo: "skittle-striker" } as const;
    for (const npc of ["zola", "ozzie", "roxy", "humphrey", "daisy", "arlo"] as const) {
      const praise = npcDialog(npc, canyonDone).lines[0];
      expect(praise, npc).toContain(` a ${BADGES[stickers[npc]].title.toLowerCase()}, Milo!`);
    }
  });

  it("praise Milo after a building game with the very name on its sticker", () => {
    const townDone = (["digging", "stacking", "bridging", "weighing", "rolling", "piping"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    const stickers = { digby: "digger-driver", nell: "crane-captain", hazel: "bridge-builder", mabel: "just-the-same", sprout: "barrel-roller", wilf: "pipe-fitter" } as const;
    for (const npc of ["digby", "nell", "hazel", "mabel", "sprout", "wilf"] as const) {
      const praise = npcDialog(npc, townDone).lines[0];
      expect(praise.toLowerCase(), npc).toContain(BADGES[stickers[npc]].title.toLowerCase());
    }
  });

  it("still let Milo play again after the puzzle is finished", () => {
    for (const [npc, puzzle] of [
      ["olive", "colors"],
      ["finn", "counting"],
      ["wally", "sizes"],
      ["coral", "patterns"],
      ["mango", "adding"],
      ["sadie", "letters"],
      ["rosie", "sequence"],
      ["stella", "halves"],
      ["rory", "shadows"],
      ["benny", "subtracting"],
      ["annie", "mixing"],
      ["gigi", "heights"],
      ["hugo", "fives"],
      ["zara", "tracks"],
      ["mika", "solids"],
      ["cleo", "opposites"],
      ["toby", "weather"],
      ["fern", "growing"],
      ["sasha", "clocks"],
      ["luna", "phases"],
      ["cosmo", "arrows"],
      ["nova", "teens"],
      ["dusty", "lowercase"],
      ["otis", "floating"],
      ["opal", "twos"],
      ["della", "ordinals"],
      ["polly", "comparing"],
      ["yuki", "racing"],
      ["skye", "flying"],
      ["gus", "climbing"],
      ["lola", "herding"],
    ] as const) {
      let p = createProgress();
      for (let r = 1; r <= PUZZLE_ROUNDS; r++) p = completePuzzleRound(p, puzzle, r);
      const before = npcDialog(npc, createProgress());
      const after = npcDialog(npc, p);
      expect(after.action).toEqual({ type: "start-puzzle", puzzle });
      expect(after.lines).not.toEqual(before.lines);
    }
  });

  it("say what the game is about, so the words are heard before they are needed", () => {
    expect(npcDialog("finn", createProgress()).lines.join(" ")).toMatch(/count/i);
    expect(npcDialog("wally", createProgress()).lines.join(" ")).toMatch(/small/i);
    expect(npcDialog("wally", createProgress()).lines.join(" ")).toMatch(/big/i);
    const coral = npcDialog("coral", createProgress()).lines.join(" ");
    expect(coral).toMatch(/shell/i);
    expect(coral).toMatch(/comes next/i);
    const mango = npcDialog("mango", createProgress()).lines.join(" ");
    expect(mango).toMatch(/coconut/i);
    expect(mango).toMatch(/count/i);
    expect(mango).toMatch(/piles/i);
    const sadie = npcDialog("sadie", createProgress()).lines.join(" ");
    expect(sadie).toMatch(/first letter/i);
    expect(sadie).toMatch(/card/i);
    const rosie = npcDialog("rosie", createProgress()).lines.join(" ");
    expect(rosie).toMatch(/pumpkin/i);
    expect(rosie).toMatch(/count/i);
    expect(rosie).toMatch(/missing/i);
    const stella = npcDialog("stella", createProgress()).lines.join(" ");
    expect(stella).toMatch(/eggshell/i);
    expect(stella).toMatch(/hal(f|ves)/i);
    expect(stella).toMatch(/match/i);
    const rory = npcDialog("rory", createProgress()).lines.join(" ");
    expect(rory).toMatch(/shadow/i);
    expect(rory).toMatch(/shape/i);
    const benny = npcDialog("benny", createProgress()).lines.join(" ");
    expect(benny).toMatch(/leaves/i);
    expect(benny).toMatch(/count/i);
    expect(benny).toMatch(/left/i);
    const annie = npcDialog("annie", createProgress()).lines.join(" ");
    expect(annie).toMatch(/paint/i);
    expect(annie).toMatch(/make/i);
    const gigi = npcDialog("gigi", createProgress()).lines.join(" ");
    expect(gigi).toMatch(/giraffe/i);
    expect(gigi).toMatch(/tree/i);
    expect(gigi).toMatch(/just as tall/i);
    const hugo = npcDialog("hugo", createProgress()).lines.join(" ");
    expect(hugo).toMatch(/melon/i);
    expect(hugo).toMatch(/five/i);
    expect(hugo).toMatch(/empty/i);
    const zara = npcDialog("zara", createProgress()).lines.join(" ");
    expect(zara).toMatch(/footprints/i);
    expect(zara).toMatch(/tracks/i);
    const mika = npcDialog("mika", createProgress()).lines.join(" ");
    expect(mika).toMatch(/shape/i);
    expect(mika).toMatch(/sphere/i);
    expect(mika).toMatch(/cube/i);
    const cleo = npcDialog("cleo", createProgress()).lines.join(" ");
    expect(cleo).toMatch(/opposite/i);
    expect(cleo).toMatch(/picture/i);
    const toby = npcDialog("toby", createProgress()).lines.join(" ");
    expect(toby).toMatch(/weather/i);
    expect(toby).toMatch(/sunny/i);
    expect(toby).toMatch(/rainy/i);
    const fern = npcDialog("fern", createProgress()).lines.join(" ");
    expect(fern).toMatch(/tadpole/i);
    expect(fern).toMatch(/grow/i);
    expect(fern).toMatch(/missing/i);
    const sasha = npcDialog("sasha", createProgress()).lines.join(" ");
    expect(sasha).toMatch(/clock/i);
    expect(sasha).toMatch(/short hand/i);
    const luna = npcDialog("luna", createProgress()).lines.join(" ");
    expect(luna).toMatch(/moon/i);
    expect(luna).toMatch(/grows/i);
    expect(luna).toMatch(/shrinks/i);
    expect(luna).toMatch(/missing/i);
    const cosmo = npcDialog("cosmo", createProgress()).lines.join(" ");
    expect(cosmo).toMatch(/left, right, up or down/i);
    expect(cosmo).toMatch(/arrow/i);
    expect(cosmo).toMatch(/flag/i);
    const nova = npcDialog("nova", createProgress()).lines.join(" ");
    expect(nova).toMatch(/stars/i);
    expect(nova).toMatch(/count on from ten/i);
    expect(nova).toMatch(/number/i);
    const dusty = npcDialog("dusty", createProgress()).lines.join(" ");
    expect(dusty).toMatch(/big letter/i);
    expect(dusty).toMatch(/small letter/i);
    const otis = npcDialog("otis", createProgress()).lines.join(" ");
    expect(otis).toMatch(/float/i);
    expect(otis).toMatch(/sink/i);
    const opal = npcDialog("opal", createProgress()).lines.join(" ");
    expect(opal).toMatch(/in twos/i);
    expect(opal).toMatch(/two, four, six, eight/i);
    expect(opal).toMatch(/pearls/i);
    const della = npcDialog("della", createProgress()).lines.join(" ");
    expect(della).toMatch(/first/i);
    expect(della).toMatch(/second/i);
    expect(della).toMatch(/third/i);
    expect(della).toMatch(/count from the flag/i);
    const polly = npcDialog("polly", createProgress()).lines.join(" ");
    expect(polly).toMatch(/more/i);
    // The sign with two lines is new to most children: Polly says what it means before the game shows it.
    expect(polly).toMatch(/two little lines mean just as many/i);
    // The mountain games are played out in the world, so the friend says what to do with the controls.
    const yuki = npcDialog("yuki", createProgress()).lines.join(" ");
    expect(yuki).toMatch(/race/i);
    expect(yuki).toMatch(/sled/i);
    expect(yuki).toMatch(/left/i);
    expect(yuki).toMatch(/right/i);
    const skye = npcDialog("skye", createProgress()).lines.join(" ");
    expect(skye).toMatch(/fly/i);
    expect(skye).toMatch(/high/i);
    expect(skye).toMatch(/low/i);
    expect(skye).toMatch(/over/i);
    expect(skye).toMatch(/under/i);
    const gus = npcDialog("gus", createProgress()).lines.join(" ");
    expect(gus).toMatch(/climb/i);
    expect(gus).toMatch(/letter/i);
    expect(gus).toMatch(/A, B, C/);
    const lola = npcDialog("lola", createProgress()).lines.join(" ");
    expect(lola).toMatch(/lambs/i);
    expect(lola).toMatch(/behind/i);
    expect(lola).toMatch(/pen/i);
    expect(lola).toMatch(/count/i);
  });

  it("has a big dinosaur say at once that his roar is only a hello", () => {
    const first = npcDialog("rory", createProgress()).lines[0];
    expect(first).toMatch(/^Rawr!/);
    expect(first).toMatch(/hello/i);
  });

  it("greet Milo in their own voice", () => {
    expect(npcDialog("coral", createProgress()).lines[0]).toMatch(/^Click, clack!/);
    expect(npcDialog("mango", createProgress()).lines[0]).toMatch(/^Ooh-ooh!/);
    expect(npcDialog("sadie", createProgress()).lines[0]).toMatch(/^Chitter, chatter!/);
    expect(npcDialog("rosie", createProgress()).lines[0]).toMatch(/^Churr, churr!/);
    expect(npcDialog("stella", createProgress()).lines[0]).toMatch(/^Swish, swish!/);
    expect(npcDialog("benny", createProgress()).lines[0]).toMatch(/^Munch, munch!/);
    expect(npcDialog("annie", createProgress()).lines[0]).toMatch(/^Thump, thump!/);
    expect(npcDialog("gigi", createProgress()).lines[0]).toMatch(/^Hum, hum!/);
    expect(npcDialog("hugo", createProgress()).lines[0]).toMatch(/^Splish, splosh!/);
    expect(npcDialog("zara", createProgress()).lines[0]).toMatch(/^Clip, clop!/);
    expect(npcDialog("mika", createProgress()).lines[0]).toMatch(/^Peep, peep!/);
    expect(npcDialog("cleo", createProgress()).lines[0]).toMatch(/^Blink, blink!/);
    expect(npcDialog("toby", createProgress()).lines[0]).toMatch(/^Squawk!/);
    expect(npcDialog("fern", createProgress()).lines[0]).toMatch(/^Ribbit!/);
    expect(npcDialog("sasha", createProgress()).lines[0]).toMatch(/^Yaaawn!/);
    expect(npcDialog("luna", createProgress()).lines[0]).toMatch(/^Purr, purr!/);
    expect(npcDialog("cosmo", createProgress()).lines[0]).toMatch(/^Woof, woof!/);
    expect(npcDialog("nova", createProgress()).lines[0]).toMatch(/^Moo, moo!/);
    expect(npcDialog("dusty", createProgress()).lines[0]).toMatch(/^Baa, baa!/);
    expect(npcDialog("otis", createProgress()).lines[0]).toMatch(/^Chirp, chirp!/);
    expect(npcDialog("opal", createProgress()).lines[0]).toMatch(/^Bloop, bloop!/);
    expect(npcDialog("della", createProgress()).lines[0]).toMatch(/^Wheee!/);
    expect(npcDialog("polly", createProgress()).lines[0]).toMatch(/^Puff, puff!/);
    expect(npcDialog("yuki", createProgress()).lines[0]).toMatch(/^Chuff, chuff!/);
    expect(npcDialog("skye", createProgress()).lines[0]).toMatch(/^Kree, kree!/);
    expect(npcDialog("gus", createProgress()).lines[0]).toMatch(/^Maa, maa!/);
    expect(npcDialog("lola", createProgress()).lines[0]).toMatch(/^Hmm, hmm!/);
    expect(npcDialog("zola", createProgress()).lines[0]).toMatch(/^Vroom, vroom!/);
    expect(npcDialog("ozzie", createProgress()).lines[0]).toMatch(/^Boom, boom!/);
    expect(npcDialog("roxy", createProgress()).lines[0]).toMatch(/^Boing, boing!/);
    expect(npcDialog("humphrey", createProgress()).lines[0]).toMatch(/^Harrumph!/);
    expect(npcDialog("daisy", createProgress()).lines[0]).toMatch(/^Hee-haw!/);
    expect(npcDialog("arlo", createProgress()).lines[0]).toMatch(/^Roly-poly!/);
    // And they still sound like themselves once their game is done.
    const done = completePuzzleRound(completePuzzleRound(createProgress(), "subtracting", 3), "mixing", 3);
    expect(npcDialog("benny", done).lines[0]).toMatch(/^Munch, munch!/);
    expect(npcDialog("annie", done).lines[0]).toMatch(/^Thump, thump!/);
    const reefDone = completePuzzleRound(completePuzzleRound(createProgress(), "ordinals", 3), "comparing", 3);
    expect(npcDialog("della", reefDone).lines[0]).toMatch(/^Wheee!/);
    expect(npcDialog("polly", reefDone).lines[0]).toMatch(/^Puff, puff!/);
    const peaksDone = (["racing", "flying", "climbing", "herding"] as const).reduce(
      (p, game) => completePuzzleRound(p, game, 3),
      createProgress(),
    );
    expect(npcDialog("yuki", peaksDone).lines[0]).toMatch(/^Chuff, chuff!/);
    expect(npcDialog("lola", peaksDone).lines[0]).toMatch(/^Hmm, hmm!/);
    const canyonDone = (["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const).reduce(
      (p, game) => completePuzzleRound(p, game, 3),
      createProgress(),
    );
    expect(npcDialog("zola", canyonDone).lines[0]).toMatch(/^Vroom, vroom!/);
    expect(npcDialog("ozzie", canyonDone).lines[0]).toMatch(/^Boom, boom!/);
    expect(npcDialog("roxy", canyonDone).lines[0]).toMatch(/^Boing, boing!/);
    expect(npcDialog("humphrey", canyonDone).lines[0]).toMatch(/^Harrumph!/);
    expect(npcDialog("daisy", canyonDone).lines[0]).toMatch(/^Hee-haw!/);
    expect(npcDialog("arlo", canyonDone).lines[0]).toMatch(/^Roly-poly!/);
    // Each asks, in words of their own, whether Milo would like another go.
    for (const npc of ["zola", "ozzie", "roxy", "humphrey", "daisy", "arlo"] as const) {
      const script = npcDialog(npc, canyonDone);
      expect(script.lines).toHaveLength(2);
      expect(script.lines[1], npc).toMatch(/^Do you want to .* again\?$/);
      expect(script.actionLabel).toBe("Play again!");
    }
  });

  it.each(["reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"] as const)("in %s greet Milo each with a sound of their own", (world) => {
    const here = (npc: string) => getWorld(world).npcs.some((friend) => friend.id === npc);
    const sound = (npc: (typeof ALL_FRIENDS)[number]) => npcDialog(npc, createProgress()).lines[0].split("!")[0];
    const sounds = ALL_FRIENDS.filter(here).map(sound);
    expect(new Set(sounds).size).toBe(getWorld(world).npcs.length);
    const others = ALL_FRIENDS.filter((npc) => !here(npc)).map(sound);
    for (const s of sounds) expect(others, s).not.toContain(s);
  });
});

describe("every script", () => {
  it("is short enough for a young listener", () => {
    const states = [
      createProgress(),
      startMission(startMission(createProgress(), "forest"), "snow"),
      findLittleOne(findLittleOne(createProgress(), pip), flop),
      allChicks(),
      allDucklings(),
      completeMission(allDucklings(), "forest"),
      completeMission(allChicks(), "snow"),
      startMission(createProgress(), "beach"),
      findLittleOne(createProgress(), bubble),
      findLittleOne(findLittleOne(createProgress(), bubble), pebble),
      allHatchlings(),
      completeMission(allHatchlings(), "beach"),
      completePuzzleRound(completePuzzleRound(createProgress(), "patterns", 3), "adding", 3),
      startMission(createProgress(), "meadow"),
      findLittleOne(createProgress(), prickle),
      findLittleOne(findLittleOne(createProgress(), prickle), tickle),
      allHoglets(),
      completeMission(allHoglets(), "meadow"),
      completePuzzleRound(completePuzzleRound(createProgress(), "letters", 3), "sequence", 3),
      startMission(createProgress(), "valley"),
      findLittleOne(createProgress(), zig),
      [zig, zag].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [zig, zag, zip].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [zig, zag, zip, zap].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [zoom, zap, zip, zag].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allTrikes(),
      completeMission(allTrikes(), "valley"),
      (["halves", "shadows", "subtracting", "mixing"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "savanna"),
      findLittleOne(createProgress(), peanut),
      [peanut, biscuit, tumble].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [button, popcorn, tumble, biscuit].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allCalves(),
      completeMission(allCalves(), "savanna"),
      (["heights", "fives", "tracks", "solids"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "jungle"),
      findLittleOne(createProgress(), drop),
      [splish, splash, drip].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allPups(),
      completeMission(allPups(), "jungle"),
      (["opposites", "weather", "growing", "clocks"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "moon"),
      findLittleOne(createProgress(), whisker),
      [nibble, squeak, whisker].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [cheddar, crumb, whisker, squeak].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allMice(),
      completeMission(allMice(), "moon"),
      (["phases", "arrows", "teens", "lowercase"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "reef"),
      findLittleOne(createProgress(), wiggle),
      [fizz, curly, wiggle].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [swish, twirl, wiggle, curly].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allSeahorses(),
      completeMission(allSeahorses(), "reef"),
      (["floating", "twos", "ordinals", "comparing"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "peaks"),
      findLittleOne(createProgress(), nutmeg),
      [ginger, nutmeg, toffee].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [fudge, cocoa, toffee, nutmeg].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allCubs(),
      completeMission(allCubs(), "peaks"),
      (["racing", "flying", "climbing", "herding"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "canyon"),
      findLittleOne(createProgress(), scoot),
      [dash, scoot, rally].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [whizz, bolt, rally, scoot].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allKits(),
      completeMission(allKits(), "canyon"),
      (["laps", "gates", "jumps", "parcels", "parking", "skittles"] as const).reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
      startMission(createProgress(), "town"),
      findLittleOne(createProgress(), rowan),
      [birch, willow, rowan].reduce((p, id) => findLittleOne(p, id), createProgress()),
      [acorn, alder, rowan, willow].reduce((p, id) => findLittleOne(p, id), createProgress()),
      allTownKits(),
      completeMission(allTownKits(), "town"),
      BUILDING_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress()),
    ];
    for (const npc of ALL_FRIENDS) {
      for (const state of states) {
        const script = npcDialog(npc, state);
        expect(script.speaker).toBe(npc);
        expect(script.lines.length).toBeGreaterThan(0);
        // One more where a friend asks for her little ones: it says where to begin.
        expect(script.lines.length).toBeLessThanOrEqual(script.action?.type === "start-rescue" ? 4 : 3);
        for (const line of script.lines) expect(line.length, line).toBeLessThanOrEqual(90);
      }
    }
  });
});

describe("where the little ones hide", () => {
  it("is told of the first one as soon as a friend asks, on every island, and the picture looks there", () => {
    for (const { id, mission } of ALL_WORLDS) {
      const [first] = mission.littleOnes;
      const script = npcDialog(mission.host, createProgress());
      expect(script.lines.at(-1), id).toBe(hidingHint(first.id));
      expect(script.looks, id).toMatchObject({ x: first.x, z: first.z });
    }
  });

  it("is told of the next one who is still out, for as long as there is one", () => {
    for (const { mission } of ALL_WORLDS) {
      const ids = mission.littleOnes.map((one) => one.id);
      let progress = createProgress();
      for (const [i, id] of ids.slice(0, -1).entries()) {
        progress = findLittleOne(progress, id);
        const script = npcDialog(mission.host, progress);
        expect(script.lines.at(-1)).toBe(hidingHint(ids[i + 1]));
        expect(script.looks).toMatchObject({ x: mission.littleOnes[i + 1].x, z: mission.littleOnes[i + 1].z });
      }
      expect(npcDialog(mission.host, findLittleOne(progress, ids[ids.length - 1])).looks).toBeUndefined();
    }
  });

  it("turns the picture there on the line that tells of it, and on no other", () => {
    const script = npcDialog("dottie", createProgress());
    const last = script.lines.length - 1;
    expect(placeToldOf(null)).toBeNull();
    for (let index = 0; index < last; index++) expect(placeToldOf({ script, index })).toBeNull();
    expect(placeToldOf({ script, index: last })).toBe(script.looks);
    expect(placeToldOf({ script: npcDialog("olive", createProgress()), index: 2 })).toBeNull();
  });
});

describe("npcMood", () => {
  const fresh = createProgress();

  it("shows that every friend has something to ask at the start", () => {
    expect(ALL_FRIENDS).toHaveLength(105);
    for (const npc of ALL_FRIENDS) expect(npcMood(npc, fresh)).toBe("asking");
  });

  it("has the mission friend wait quietly while Milo is still searching", () => {
    expect(npcMood("dottie", findLittleOne(startMission(fresh, "forest"), pip))).toBe("waiting");
    expect(npcMood("penny", findLittleOne(fresh, flap))).toBe("waiting");
    expect(npcMood("tilly", findLittleOne(fresh, ripple))).toBe("waiting");
    expect(npcMood("hattie", findLittleOne(fresh, tickle))).toBe("waiting");
    expect(npcMood("tessa", findLittleOne(fresh, zap))).toBe("waiting");
    expect(npcMood("tessa", [zig, zag, zip, zap].reduce((p, id) => findLittleOne(p, id), fresh))).toBe("waiting");
    expect(npcMood("ellie", findLittleOne(fresh, popcorn))).toBe("waiting");
    expect(npcMood("lulu", findLittleOne(fresh, drip))).toBe("waiting");
    expect(npcMood("mimi", findLittleOne(fresh, crumb))).toBe("waiting");
    expect(npcMood("simon", findLittleOne(fresh, twirl))).toBe("waiting");
    expect(npcMood("ruby", findLittleOne(fresh, cocoa))).toBe("waiting");
    expect(npcMood("juno", findLittleOne(fresh, bolt))).toBe("waiting");
  });

  it("has them call out once every little one follows Milo", () => {
    expect(npcMood("dottie", allDucklings())).toBe("asking");
    expect(npcMood("penny", allChicks())).toBe("asking");
    expect(npcMood("tilly", allHatchlings())).toBe("asking");
    expect(npcMood("hattie", allHoglets())).toBe("asking");
    expect(npcMood("tessa", allTrikes())).toBe("asking");
    expect(npcMood("ellie", allCalves())).toBe("asking");
    expect(npcMood("lulu", allPups())).toBe("asking");
    expect(npcMood("mimi", allMice())).toBe("asking");
    expect(npcMood("simon", allSeahorses())).toBe("asking");
    expect(npcMood("ruby", allCubs())).toBe("asking");
    expect(npcMood("juno", allKits())).toBe("asking");
  });

  it("makes them happy once the little ones are home", () => {
    expect(npcMood("dottie", completeMission(allDucklings(), "forest"))).toBe("happy");
    expect(npcMood("penny", completeMission(allChicks(), "snow"))).toBe("happy");
    expect(npcMood("tilly", completeMission(allHatchlings(), "beach"))).toBe("happy");
    expect(npcMood("hattie", completeMission(allHoglets(), "meadow"))).toBe("happy");
    expect(npcMood("tessa", completeMission(allTrikes(), "valley"))).toBe("happy");
    expect(npcMood("ellie", completeMission(allCalves(), "savanna"))).toBe("happy");
    expect(npcMood("lulu", completeMission(allPups(), "jungle"))).toBe("happy");
    expect(npcMood("mimi", completeMission(allMice(), "moon"))).toBe("happy");
    expect(npcMood("simon", completeMission(allSeahorses(), "reef"))).toBe("happy");
    expect(npcMood("ruby", completeMission(allCubs(), "peaks"))).toBe("happy");
    expect(npcMood("juno", completeMission(allKits(), "canyon"))).toBe("happy");
  });

  it("keeps a puzzle friend asking until every round is done", () => {
    expect(npcMood("olive", completePuzzleRound(fresh, "colors", 2))).toBe("asking");
    expect(npcMood("olive", completePuzzleRound(fresh, "colors", 3))).toBe("happy");
    expect(npcMood("bruno", completePuzzleRound(fresh, "shapes", 3))).toBe("happy");
    expect(npcMood("finn", completePuzzleRound(fresh, "counting", 3))).toBe("happy");
    expect(npcMood("wally", completePuzzleRound(fresh, "sizes", 2))).toBe("asking");
    expect(npcMood("coral", completePuzzleRound(fresh, "patterns", 2))).toBe("asking");
    expect(npcMood("coral", completePuzzleRound(fresh, "patterns", 3))).toBe("happy");
    expect(npcMood("mango", completePuzzleRound(fresh, "adding", 3))).toBe("happy");
    expect(npcMood("sadie", completePuzzleRound(fresh, "letters", 2))).toBe("asking");
    expect(npcMood("sadie", completePuzzleRound(fresh, "letters", 3))).toBe("happy");
    expect(npcMood("rosie", completePuzzleRound(fresh, "sequence", 3))).toBe("happy");
    expect(npcMood("stella", completePuzzleRound(fresh, "halves", 2))).toBe("asking");
    expect(npcMood("stella", completePuzzleRound(fresh, "halves", 3))).toBe("happy");
    expect(npcMood("rory", completePuzzleRound(fresh, "shadows", 3))).toBe("happy");
    expect(npcMood("benny", completePuzzleRound(fresh, "subtracting", 3))).toBe("happy");
    expect(npcMood("annie", completePuzzleRound(fresh, "mixing", 3))).toBe("happy");
    expect(npcMood("gigi", completePuzzleRound(fresh, "heights", 2))).toBe("asking");
    expect(npcMood("gigi", completePuzzleRound(fresh, "heights", 3))).toBe("happy");
    expect(npcMood("hugo", completePuzzleRound(fresh, "fives", 3))).toBe("happy");
    expect(npcMood("zara", completePuzzleRound(fresh, "tracks", 3))).toBe("happy");
    expect(npcMood("mika", completePuzzleRound(fresh, "solids", 2))).toBe("asking");
    expect(npcMood("mika", completePuzzleRound(fresh, "solids", 3))).toBe("happy");
    expect(npcMood("cleo", completePuzzleRound(fresh, "opposites", 2))).toBe("asking");
    expect(npcMood("cleo", completePuzzleRound(fresh, "opposites", 3))).toBe("happy");
    expect(npcMood("toby", completePuzzleRound(fresh, "weather", 3))).toBe("happy");
    expect(npcMood("fern", completePuzzleRound(fresh, "growing", 3))).toBe("happy");
    expect(npcMood("sasha", completePuzzleRound(fresh, "clocks", 2))).toBe("asking");
    expect(npcMood("sasha", completePuzzleRound(fresh, "clocks", 3))).toBe("happy");
    expect(npcMood("luna", completePuzzleRound(fresh, "phases", 2))).toBe("asking");
    expect(npcMood("luna", completePuzzleRound(fresh, "phases", 3))).toBe("happy");
    expect(npcMood("cosmo", completePuzzleRound(fresh, "arrows", 3))).toBe("happy");
    expect(npcMood("nova", completePuzzleRound(fresh, "teens", 3))).toBe("happy");
    expect(npcMood("dusty", completePuzzleRound(fresh, "lowercase", 2))).toBe("asking");
    expect(npcMood("dusty", completePuzzleRound(fresh, "lowercase", 3))).toBe("happy");
    expect(npcMood("otis", completePuzzleRound(fresh, "floating", 2))).toBe("asking");
    expect(npcMood("otis", completePuzzleRound(fresh, "floating", 3))).toBe("happy");
    expect(npcMood("opal", completePuzzleRound(fresh, "twos", 3))).toBe("happy");
    expect(npcMood("della", completePuzzleRound(fresh, "ordinals", 3))).toBe("happy");
    expect(npcMood("polly", completePuzzleRound(fresh, "comparing", 2))).toBe("asking");
    expect(npcMood("polly", completePuzzleRound(fresh, "comparing", 3))).toBe("happy");
  });

  it("does not mix up the puzzles", () => {
    expect(npcMood("bruno", completePuzzleRound(fresh, "colors", 3))).toBe("asking");
    expect(npcMood("wally", completePuzzleRound(fresh, "counting", 3))).toBe("asking");
    expect(npcMood("mango", completePuzzleRound(fresh, "patterns", 3))).toBe("asking");
    expect(npcMood("rosie", completePuzzleRound(fresh, "letters", 3))).toBe("asking");
    expect(npcMood("rory", completePuzzleRound(fresh, "halves", 3))).toBe("asking");
    expect(npcMood("annie", completePuzzleRound(fresh, "subtracting", 3))).toBe("asking");
    expect(npcMood("hugo", completePuzzleRound(fresh, "heights", 3))).toBe("asking");
    expect(npcMood("mika", completePuzzleRound(fresh, "tracks", 3))).toBe("asking");
    expect(npcMood("gigi", completePuzzleRound(fresh, "mixing", 3))).toBe("asking");
    expect(npcMood("sasha", completePuzzleRound(fresh, "growing", 3))).toBe("asking");
    expect(npcMood("fern", completePuzzleRound(fresh, "solids", 3))).toBe("asking");
    expect(npcMood("cosmo", completePuzzleRound(fresh, "phases", 3))).toBe("asking");
    expect(npcMood("dusty", completePuzzleRound(fresh, "letters", 3))).toBe("asking");
    expect(npcMood("nova", completePuzzleRound(fresh, "fives", 3))).toBe("asking");
    expect(npcMood("luna", completePuzzleRound(fresh, "clocks", 3))).toBe("asking");
    expect(npcMood("opal", completePuzzleRound(fresh, "floating", 3))).toBe("asking");
    expect(npcMood("polly", completePuzzleRound(fresh, "counting", 3))).toBe("asking");
    expect(npcMood("della", completePuzzleRound(fresh, "sequence", 3))).toBe("asking");
    expect(npcMood("otis", completePuzzleRound(fresh, "twos", 3))).toBe("asking");
  });
});
