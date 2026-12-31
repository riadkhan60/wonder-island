/**
 * What is said in the last chapter: over the sea, where the clouds are woken
 * up; at the party, where everybody says who they are; in Friendship Field,
 * where they all come along; and by the friends of the airfield. The same
 * words are shown and read aloud. Nobody is told to be
 * quick, and nobody that something was not right.
 */
import type { ActionWords, WordsTone } from "@/game/logic/actionWords";
import type { DialogScript, NpcMood } from "@/game/logic/dialogs";
import { numberWord } from "@/game/logic/narration";
import { homeSoFar, isChapterComplete, isEverybodyHome, type Progress } from "@/game/logic/progression";
import type { NpcId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { littleOnesOf } from "./adrift";
import { EXTRAS, GUEST_WORLDS, TO_BRING_HOME, passenger, passengersOf } from "./cast";
import type { FieldEvent, FieldState } from "./field";
import { pictureOf, type PictureName } from "./flowerPictures";
import type { PartyEvent } from "./party";
import { RESCUE, underWay, type SeaEvent, type SeaState, type Show } from "./rescue";
import { LANDMARKS } from "./sea";

const say = (line: string, tone: WordsTone): ActionWords => ({ line, tone });
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const number = (n: number) => capitalised(numberWord(n));

/** "Pip", "Pip and Pop", "Pip, Pop and Puddle". */
const listed = (names: readonly string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
/** "Twelve clouds are", "One cloud is". */
const cloudsAre = (n: number) => (n === 1 ? "One cloud is" : `${number(n)} clouds are`);

// ---------------------------------------------------------------------------
// Over the sea
// ---------------------------------------------------------------------------

/** As he comes out of the cloud. `again` when everybody was brought home before, and he flies for fun. */
export function seaWelcome({ islands }: Pick<SeaState, "islands">, again: boolean): string {
  if (again) return "Up we go again, just for fun! Follow the arrow to a cloud!";
  const asleep = GUEST_WORLDS.filter((world) => islands[world].stage !== "following").length;
  if (asleep === GUEST_WORLDS.length) return `${cloudsAre(asleep)} fast asleep! Follow the arrow to wake them!`;
  return `${cloudsAre(asleep)} still asleep. Follow the arrow${asleep === 1 ? "!" : " to the next!"}`;
}

export function seaWords(event: SeaEvent, { islands }: Pick<SeaState, "islands">): ActionWords | null {
  switch (event.type) {
    // At the first one, what there is to do. After that a riddle, but nobody has to answer: the cloud tells when it wakes up.
    case "near":
      if (GUEST_WORLDS.every((world) => islands[world].stage !== "following")) return say("A sleeping cloud! Fly through its snores to wake it!", "call");
      return say(`Look, ${LANDMARKS[event.world].says}! Which island is this?`, "call");
    case "pop":
      // The last of them wakes the cloud, and that is told in the same moment.
      return event.left > 0 ? say(`${number(event.left)} more!`, "count") : null;
    case "wakes":
      return say(`It is ${getWorld(event.world).name}! Good morning, cloud!`, "good");
    case "aboard":
      return event.who === passengersOf(event.world)[0].id ? say("Hop aboard!", "go") : null;
    case "fetch": {
      const out = littleOnesOf(event.world).filter((_, i) => islands[event.world].caught[i] === null);
      return out.length > 0 ? say(`Now fetch ${listed(out.map((little) => little.name))}!`, "call") : null;
    }
    case "caught":
      return say(`${passenger(event.who).name} hops on!${event.left === 0 ? " That is everybody!" : ""}`, "good");
    case "together": {
      if (event.aboard >= TO_BRING_HOME) return say("All aboard! All two hundred are flying with you!", "cheer");
      const awake = GUEST_WORLDS.filter((world) => islands[world].stage === "joining" || islands[world].stage === "following").length;
      return say(`${awake === GUEST_WORLDS.length / 2 ? "Half of the clouds are awake" : "All aboard"}! ${number(event.aboard)} friends are flying with you!`, "cheer");
    }
    case "everybody":
      return say("Everybody is with us! Now let's fly to the party!", "go");
    case "wind":
      return say("The wind helps you along!", "help");
    case "great":
      return say("The biggest cloud of all! All together now: shout Hooray!", "call");
    case "cheer":
      if (event.n === RESCUE.great.cheers) return null;
      return say(event.n === 1 ? "Hooray! Once more!" : "Hooray! It is opening one eye!", "cheer");
    case "opens":
      return say("The great cloud is awake! Down we go to the party!", "go");
    case "loop":
      return say("Loop the loop! Everybody cheers!", "good");
    case "waggle":
      return say("Loops need more room! Climb a little!", "help");
    case "edge":
      return say("The wind turns you round!", "go");
    // Whoever hops from place to place is heard with their own voice, and the party begins behind a cloud.
    case "up":
    case "across":
    case "party":
      return null;
  }
}

/** What there is to see while she flies herself. */
const LOOK: Readonly<Record<Show["kind"], string>> = { waking: "Look who is waking up!", joining: "Everybody hops aboard!", parade: "Look! They are all flying with you!" };

/** What there is to do just now, or what there is to see, as it stands on the plate. */
export function seaHow(sea: SeaState): string {
  if (sea.phase === "round") return "Shout Hooray to wake the great cloud!";
  if (sea.phase !== "flying") return "Down we go to the party!";
  if (sea.show) return LOOK[sea.show.kind];
  const world = underWay(sea);
  if (world) return sea.islands[world].stage === "asleep" ? "Fly through the snores to wake the cloud!" : "Fetch the little ones who floated off!";
  return sea.target === "airfield" ? "Follow the arrow to the great cloud!" : "Follow the arrow to the next cloud!";
}

/** What does not take the place of words that are still being said, or read: they tell a child what to do, or who is there. */
export function seaByTheWay(event: SeaEvent): boolean {
  switch (event.type) {
    case "pop":
    case "loop":
    case "waggle":
    case "wind":
    case "edge":
      return true;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// At the party
// ---------------------------------------------------------------------------

export const partyWelcome = (again: boolean): string => (again ? "Welcome back to the party, Milo! Here they all come!" : "Welcome to the party, Milo! Look, here they all come!");

/** Who somebody is and where they come from, as it stands on the plate; and what they say. */
export function nameWords(id: string): { name: string; from: string; line: string } {
  const who = passenger(id);
  const from = getWorld(who.world).name;
  if (EXTRAS.includes(who)) return { name: "Lola's lamb", from, line: "Baa! I am one of Lola's lambs!" };
  return { name: who.name, from, line: `I am ${who.name}!` };
}

/** Among the names at the very end the six lambs, who are all called the same, are there once for all of them. */
export const LAMBS = { name: "Lola's lambs", line: "Baa! We are Lola's lambs!" } as const;

export function partyWords(event: PartyEvent): ActionWords | null {
  switch (event.type) {
    case "all-here":
      return say("Everybody is here! Go and say hello to them all!", "cheer");
    case "hello":
      return say(nameWords(event.who).line, "good");
    case "calls":
      return say("Skippity-hop! Milo! Come to me for the big photograph!", "call");
    case "gather":
      return say("Everybody together! Up on the cloud we go!", "go");
    case "last":
      return say("Look, here come more friends!", "good");
    case "click":
      return event.n === 2 ? say("Click! What a lovely picture!", "cheer") : null;
    case "missing":
      return say("But where is Milo? Run to the golden star in the middle!", "call");
    case "reminds":
      return say("Run to the golden star, Milo!", "help");
    case "fetched":
      return say("One big leap, Milo!", "go");
    case "smile":
      return say("Now everybody smile!", "call");
    case "end":
      return say("The End! Thank you, Milo!", "cheer");
    case "comes":
    case "light":
    case "place":
      return null;
  }
}

/** What does not take the place of words that are still being said: who somebody is stands on their plate as well. */
export const partyByTheWay = (event: PartyEvent): boolean => event.type === "hello";

// ---------------------------------------------------------------------------
// In Friendship Field
// ---------------------------------------------------------------------------

export const fieldWelcome = (again: boolean): string => (again ? "Friendship Field again, Milo! Look who is coming!" : "What a big green field, Milo! Is anybody here?");

const CALLED: Readonly<Record<Extract<FieldEvent, { type: "calls" }>["call"], ActionWords>> = {
  hooray: say("Hip, hip, hooray!", "cheer"),
  line: say("Line up behind me, two by two!", "call"),
  together: say("And all together again!", "call"),
  heart: say("Look! All of us are one big heart!", "good"),
  star: say("Look! Now we are a star!", "good"),
  smile: say("Look! Now we are one big smile!", "good"),
  dance: say("Paw in paw, and round we go!", "go"),
  hug: say("One big hug for everybody!", "good"),
};

/** What he has to stand still for: they can only do it where he is. */
const STANDS_FOR: Readonly<Record<Extract<FieldEvent, { type: "waits" }>["call"], string>> = {
  heart: "Stand still, and we all make a heart!",
  star: "Stand still, and we all make a star!",
  smile: "Stand still, and we all make a smile!",
  dance: "Stand still, and we all dance round you!",
  hug: "Stand still, and we all hug you!",
};

const PAINTED: Readonly<Record<PictureName, string>> = {
  milo: "Look, Milo! The flowers are you!",
  butterfly: "It is a butterfly, as big as the whole field!",
  whale: "It is a whale, and it blows a fountain!",
  rainbow: "It is a rainbow, with a heart for all of us!",
};

export function fieldWords(event: FieldEvent, { painted }: Pick<FieldState, "painted">): ActionWords | null {
  switch (event.type) {
    case "all-here":
      return say("Everybody is here! Run, and they all run after you!", "cheer");
    case "hello":
      return say(nameWords(event.who).line, "good");
    case "calls":
      return CALLED[event.call];
    case "waits":
      return say(STANDS_FOR[event.call], "help");
    case "dozes":
      return say("Shh! They are all having a little nap.", "help");
    case "wakes":
      return say("Good morning, everybody!", "good");
    case "flowers":
      return say(event.n === 1 ? "Look! Flowers open wherever we run!" : "So many flowers! They are going to be a picture!", "good");
    case "up":
      // Of a picture it is told what it is, as soon as it can be seen.
      return painted ? null : say("Look how far our flowers reach already!", "good");
    case "paints":
      return say("Look! All the flowers are opening!", "cheer");
    case "picture":
      return say(PAINTED[pictureOf(event.n).name], "cheer");
    case "buds":
      return say("Fresh buds everywhere! What will it be this time?", "go");
    case "comes":
    case "blooms":
    case "follows":
    case "down":
      return null;
  }
}

/** What does not take the place of words that are still being said. */
export function fieldByTheWay(event: FieldEvent): boolean {
  switch (event.type) {
    case "hello":
    case "dozes":
    case "wakes":
    case "up":
      return true;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// The friends of the airfield
// ---------------------------------------------------------------------------

/** What Suki says once her gliders are home: she asks Milo to wake the clouds, then to the party, and after the photograph out to the field. */
export function sukisScript(progress: Progress): DialogScript {
  const speaker = "suki";
  if (isChapterComplete(progress)) {
    const lines = progress.chapter.field.followed
      ? ["Whee-chirrup! Everybody is out on Friendship Field, Milo!", "Shall we go and run with them again?"]
      : ["Whee-chirrup! Everybody wants to run and play with you, Milo!", "I know a field, wide and green, with room for all of us. Shall we go?"];
    return { speaker, lines, ...TO_THE_FIELD };
  }
  if (isEverybodyHome(progress)) {
    const lines = ["Whee-chirrup! Everybody is here, Milo, all two hundred of them!", "The lanterns are lit. Shall we go to the party?"];
    return { speaker, lines, action: { type: "fly", to: "party" }, actionLabel: "To the party!" };
  }
  const home = progress.chapter.home.length;
  const lines =
    home === 0
      ? [
          "Whee-chirrup! Tonight is our big party, Milo, and everybody is invited!",
          "But the clouds were up all night, hanging lanterns. Now they are fast asleep!",
          "One lies on every island, and nobody there can see the way. Will you wake them all?",
        ]
      : [`Whee-chirrup! ${number(homeSoFar(progress))} friends are on their way to the party already!`, `${cloudsAre(GUEST_WORLDS.length - home)} still asleep. Shall we fly on?`];
  return { speaker, lines, action: { type: "fly", to: "sea" }, actionLabel: "Let's go!" };
}

const TO_THE_FIELD: Pick<DialogScript, "action" | "actionLabel"> = { action: { type: "fly", to: "field" }, actionLabel: "To the field!" };

/** What they have to say at the party who only have something to tell. */
const AT_THE_PARTY: Partial<Record<NpcId, string>> = {
  amelia: "A-honk, a-honk! I have never seen so many clouds land on one runway!",
  marco: "Ara, ara! I colored the evening sky for our party. Do you like it?",
  stefan: "Clatter, clatter! I brought an invitation to every island, all over the wide sea!",
  yasmin: "Hrumm, hrumm! I called eighteen clouds down to land, one after another!",
  rufus: "Snort, snort! I carried our cake out here, and I kept it level all the way!",
};

/** What a friend of the airfield says at the party, when so many of the two hundred have come. */
export function partyScript(npc: NpcId, progress: Progress, here: number = TO_BRING_HOME): DialogScript {
  const taken = isChapterComplete(progress);
  if (npc === "quinn") {
    const lines = taken
      ? ["Skippity-hop! What a lovely photograph of us all!", "Do you want to take it again?"]
      : [here < TO_BRING_HOME ? "Skippity-hop! They are all coming, Milo!" : "Skippity-hop! Everybody you know is here, Milo!", "I want us all in one big photograph. Are you ready?"];
    return { speaker: npc, lines, action: { type: "photograph" }, actionLabel: taken ? "Once more!" : "I am ready!" };
  }
  // Nobody is to fly off before they are in the picture.
  if (npc === "amelia" && taken) return { speaker: npc, lines: ["A-honk, a-honk! What a flight that was, with all those clouds!", "Do you want to fly the Big Rescue again?"], action: { type: "fly", to: "sea" }, actionLabel: "Fly again!" };
  if (npc !== "suki") return { speaker: npc, lines: [AT_THE_PARTY[npc] ?? `Hello, Milo! What a party!`] };
  if (taken) return { speaker: npc, lines: ["Whee-chirrup! What a party, Milo! You brought us all together.", "Out there is a wide green field. Shall we all go and run there?"], ...TO_THE_FIELD };
  return { speaker: npc, lines: [`Whee-chirrup! ${here < TO_BRING_HOME ? "Look, they are all coming" : "Everybody is here"}, Milo! You woke every single cloud!`, "Quinn wants a picture of us all. Go and ask Quinn!"] };
}

/** The sign over a friend's head at the party: at first only Quinn has something for him to do, and after the photograph Suki, until they have all been in the field. */
export function partyMood(npc: NpcId, progress: Progress): NpcMood {
  const asks = isChapterComplete(progress) ? (progress.chapter.field.followed ? null : "suki") : "quinn";
  return npc === asks ? "asking" : "happy";
}
