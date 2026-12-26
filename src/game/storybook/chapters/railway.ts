import { chapter } from "../types";

export const RAILWAY = chapter("railway", [
  {
    who: "daphne",
    kind: "Deer",
    says: "Tippy-tap!",
    loves: "her crooked garland",
    goodAt: "finding a place for every flower",
    friend: "lacey",
    fact: "A mother deer hides her fawn in tall grass. It lies there quite still until she comes back.",
    title: "Five for the Garland",
    story: `
      Every morning the fawns pick bluebells for their mother's garland.
      Dapple's is always the smallest.
      Thistle's still has some earth on it.
      Heather brings hers with a bee inside, and the bee has to be asked to leave.
      Conker's is not a bluebell at all. It is a chestnut.
      Bracken gets up late, so his comes in the evening.

      Daphne ties them all in.
      "It is a little crooked," said Maggie.
      "Yes," said Daphne, and held her head very high. "It has all of them in it."`,
    scene: ["oak", "poplar", "fernBed", "@dapple", "@heather"],
  },
  {
    who: "dapple",
    kind: "Fawn",
    says: "Tip-tap?",
    loves: "lying where the light comes through",
    goodAt: "counting his spots",
    friend: "freckle",
    fact: "A fawn's white spots look like sunlight on the ground. They are gone before its first winter.",
    title: "Forty Spots and More",
    story: `
      Dapple counted his spots, and there were forty.
      Then he lay down under the big oak and counted again.
      Now there were more than a hundred!
      They were on his back, on his ears and all over his legs, and some of them moved.

      He jumped up to show his mother.
      Forty.
      "Where are the others?" asked Dapple.
      "They belong to the sun," said Daphne.
      "They only lie down where you do."`,
    scene: ["oak", "poplar", "fernBed", "@daphne"],
  },
  {
    who: "thistle",
    kind: "Fawn",
    says: "Tip-tap! Hello!",
    loves: "trains, and whoever is in them",
    goodAt: "waving",
    friend: "prickle",
    fact: "When a white-tailed deer wants to say look out, it lifts up its tail like a flag.",
    title: "Thistle Waves",
    story: `
      Thistle stands behind the fence and waves to every train.
      When the yellow engine comes, Tansy waves back.
      When the blue engine comes, Teasel waves back with both paws.

      One evening an empty train went by.
      Nobody looked out, and nobody waved.
      Thistle waved to it all the same.
      It rolled past, and away into the big bend.
      But right at the end, on the very last coach, a small red lamp swung to and fro.`,
    scene: ["poplar", "signalBox", "yellowEngine", "sleepers"],
  },
  {
    who: "heather",
    kind: "Fawn",
    says: "Tip-tap! Watch out for the flowers!",
    loves: "the purple hill",
    goodAt: "looking after things",
    friend: "breeze",
    fact: "A deer can jump over a fence that is higher than a grown-up.",
    title: "Heather's Hill",
    story: `
      There is a sign beside the purple hill, and it says HEATHER.
      "That is me," said Heather. "So it is my hill."

      If you have a hill, there is a lot to do.
      She said good morning to the bees, and swept the path with her tail.
      When it rained, she stood in the middle, to keep a bit of it dry.

      "Heather is a flower," said Maggie.
      "I know," said Heather. "There are a lot of us."`,
    scene: ["poplar", "oak", "castle/flower", "@maggie"],
  },
  {
    who: "conker",
    kind: "Fawn",
    says: "Tip-tap-roll!",
    loves: "anything round and brown",
    goodAt: "steering with his nose",
    friend: "pony-walter",
    fact: "Deer walk on the tips of their toes. A hoof is really two very strong toenails.",
    title: "After You",
    story: `
      Conker found the shiniest chestnut in the world, far up in the north.
      He has no pockets, so he rolled it home with his nose.
      Down the hill it was faster than he was. Up the hill it was not.

      At the crossing Freddie's engine was just coming along.
      Conker put his hoof on the chestnut. "After you," he said.
      The train rolled by, and Freddie lifted his cap to both of them.
      Then it was the chestnut's turn.`,
    scene: ["oak", "poplar", "engine", "@freddie"],
  },
  {
    who: "bracken",
    kind: "Fawn",
    says: "Tip. Tap. Yawn.",
    loves: "the last train of the day",
    goodAt: "saying that he is not asleep",
    friend: "cheddar",
    fact: "A deer can turn one ear to the front and the other to the back, and listen both ways at once.",
    title: "No Hurry Now",
    story: `
      The morning train says, hurry up, hurry up, hurry up.
      The evening train says, no hurry now, no hurry now.

      Bracken lay in the grass by the sea and listened.
      No hurry now, said the train.
      Shhh, said the sea.
      "I am not asleep," said Bracken.
      No hurry now.
      "I am only resting my eyes."
      Shhh.
      No hurry now, no hurry now, no hurry.`,
    scene: ["*moon", "waterTower", "coach", "fernBed"],
    night: true,
  },
  {
    who: "freddie",
    kind: "Ferret",
    says: "Dook, dook!",
    loves: "his whistle, his cap and other people's spoons",
    goodAt: "looking for lost things",
    friend: "darcy",
    fact: "A group of ferrets is called a business.",
    title: "Somebody Very Clever",
    story: `
      One morning Freddie's whistle was gone.
      He asked Tansy, and he asked Teasel. They had not seen it.
      He looked in the engine, and under the engine.
      "Somebody has taken it," said Freddie.

      In the evening he went to his secret place, to put his cap away.
      There lay the whistle.
      Beside it lay seven spoons, a doorknob, one of Angus's gloves and half a cookie.
      Freddie shook his head.

      "Somebody has hidden all this here," he said. "Somebody very clever."`,
    scene: ["engineShed", "poplar", "@tansy", "@teasel", "*spoon"],
  },
  {
    who: "tansy",
    kind: "Ferret",
    says: "Dook! All aboard!",
    loves: "her yellow engine, Marigold",
    goodAt: "driving with her ears wide open",
    friend: "teasel",
    fact: "When a ferret is happy, it dances. It hops sideways and backward, and bumps into things.",
    title: "Side by Side",
    story: `
      Tansy has a yellow engine, and Teasel has a blue one.
      They have raced each other since they were small, and nobody has ever won.

      When Tansy is in front, she lets go of the lever a little.
      Then Teasel catches up.
      When Teasel is in front, he stops to look at a cow.
      Then Tansy catches up.

      "Don't you want to win?" asked Freddie.
      "I tried it once," said Tansy.
      "It is all right in front. But there is nobody to talk to."`,
    scene: ["station", "poplar", "yellowEngine", "@teasel"],
  },
  {
    who: "teasel",
    kind: "Ferret",
    says: "Dook! Hello! Hello!",
    loves: "his blue engine, Bluebell, and the tunnel",
    goodAt: "talking with tunnels",
    friend: "tansy",
    fact: "Ferrets carry off whatever they like and hide it in a secret place.",
    title: "The Tunnel Is Hungry",
    story: `
      "Hello!" shouted Teasel into the tunnel.
      "Hello!" said the tunnel.
      Teasel likes the tunnel. It always agrees with him.

      "Are you hungry?" he shouted.
      "Hungry!" said the tunnel.
      So he left half of his cheese sandwich on the wall.
      In the morning it was gone.
      "Did you like it?" shouted Teasel.
      "Like it!" said the tunnel. "More pickle!"

      Teasel thought about that all day.
      At the other end sat Maggie, and wiped her beak.`,
    scene: ["tunnel", "poplar", "blueEngine", "@maggie"],
  },
  {
    who: "maggie",
    kind: "Magpie",
    says: "Chack, chack! Tickets!",
    loves: "ten passengers in every coach",
    goodAt: "making room for one more",
    friend: "iris",
    fact: "A magpie often builds a roof of thorny twigs over its nest, with a door in the side.",
    title: "The Eleventh Passenger",
    story: `
      There are ten seats in a coach.
      "Eight, nine, ten. Full!" said Maggie.
      But there was one more passenger on the platform, a small hedgehog with a small bag.
      "It is all right," said Prickle. "Nobody likes to sit next to me anyway."

      "Chack!" said Maggie, and hooked on a new coach, just for him.
      Then she put her head in at the full one.
      "There are nine seats free next door," she called, "and the best view on the train!"

      At the next stop they all moved in with Prickle.`,
    scene: ["station", "oak", "coach", "@prickle"],
  },
  {
    who: "clyde",
    kind: "Horse",
    says: "Neigh, neigh!",
    loves: "a walk along the numbers",
    goodAt: "knowing what comes after fifty-nine",
    friend: "leo",
    fact: "Horses can sleep standing up. Their knees lock, so that they do not fall over.",
    title: "At Number Zero",
    story: `
      Beside the tracks runs a path with numbers along it, from zero to a hundred.
      "What is there at zero?" asked Dapple.
      "Nothing," said Clyde.
      "Can we go and see it?"

      So they went, past forty with the apple tree and past ten with the bridge.
      At zero there was no house, and no noise, and nobody.
      There was only the sea, and a bench.
      They stayed there for a long time.

      "It is a very good nothing," said Dapple.
      "The best on the whole island," said Clyde.`,
    scene: ["poplar", "oak", "@dapple", "sleepers"],
  },
  {
    who: "pippa",
    kind: "Porcupine",
    says: "Rustle, rustle!",
    loves: "red balloons",
    goodAt: "thinking of something else",
    friend: "hattie",
    fact: "A porcupine cannot shoot its quills. It only shakes them, and they rattle.",
    title: "A Balloon for Pippa",
    story: `
      Pippa loves balloons, but they never last.
      The first one got as far as the signal box. Pop!
      The second one got as far as the bridge. Pop!
      The third one saw her coming.

      Pippa sat down to think.
      What is round and red, and does not go pop?

      On Sunday she walked along the platform with an apple on a string.
      "What a beautiful balloon!" said Hattie.
      "It does not fly very high," said Pippa. "But afterward you can eat it."`,
    scene: ["signalBox", "oak", "@hattie", "*apple"],
  },
  {
    who: "gilbert",
    kind: "Rooster",
    says: "Cock-a-doodle-doo!",
    loves: "being on time, and once in a while not",
    goodAt: "winding clocks",
    friend: "gordon",
    fact: "A rooster knows when morning is coming, even in a dark room. It has a kind of clock inside.",
    title: "The Lost Minute",
    story: `
      Gilbert's watch said four o'clock.
      The station clock said one minute past.
      "I have lost a minute," said Gilbert, and began to look for it.

      He looked in the waiting room and behind the big clock.
      "What does it look like?" asked Clyde.
      "Short," said Gilbert.

      At last he was tired, and sat down on a bench.
      For once he did not look at his watch.
      The sun was warm. A bee went from flower to flower.
      "There it is," said Gilbert.
      He had found it, and he stayed in it for a while.`,
    scene: ["clockTower", "poplar", "trunks", "@clyde"],
  },
  {
    who: "angus",
    kind: "Moose",
    says: "Maroo, maroo!",
    loves: "standing on platform one",
    goodAt: "looking after hats",
    friend: "rufus",
    fact: "A moose's antlers fall off every winter. In spring it grows a new pair.",
    title: "Angus Reads the Timetable",
    story: `
      Angus stood on the platform and read the timetable.
      He read slowly, and he stood very still.
      Somebody hung a hat on him.
      Then somebody hung up an umbrella, and somebody else a wet scarf.
      Angus did not like to say anything.

      The train came, and they all got on.
      In the evening they came back, and there he was.
      He had seven hats, two umbrellas and a scarf that was dry now.

      "You waited all day!" they said.
      "Well," said Angus, "I could not go away with your hats."`,
    scene: ["station", "oak", "trunks", "@maggie", "*umbrella"],
  },
]);
