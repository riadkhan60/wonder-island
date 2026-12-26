import { chapter } from "../types";

export const REEF = chapter("reef", [
  {
    who: "simon",
    kind: "Seahorse",
    says: "Blub, blub!",
    loves: "five small tails, holding on to his own",
    goodAt: "being a father and a king",
    friend: "marnie",
    fact: "With seahorses it is the father who carries the eggs. He keeps them safe in a pouch on his tummy.",
    title: "A Very Small King",
    story: `
      "You have a crown," said Polly. "Are you a king?"
      "Only a very small one," said Simon. "I have five children to rule."

      At seven o'clock the king gave the order to go to bed.
      "First a story," said Fizz.
      "Another one," said Curly.
      "I am thirsty," said Wiggle, who lives in the sea.
      "It's too dark," said Twirl.
      "It's too light," said Swish.

      At last all five of them held on to his tail and slept.
      Now the king could do whatever he liked.
      He stayed just where he was.`,
    scene: ["kelp", "arch", "nursery", "@fizz", "@curly"],
  },
  {
    who: "fizz",
    kind: "Baby Seahorse",
    says: "Blub-a-fizz!",
    loves: "looking through round windows",
    goodAt: "curing hiccups",
    friend: "bubble",
    fact: "A seahorse has no stomach. It has to eat nearly all day long.",
    title: "The Ship with the Hiccups",
    story: `
      Blub, went the old ship. A bubble came out of its chimney.
      Blub, it went again.
      "You have the hiccups," said Fizz, and shouted, "Boo!"
      Blub, went the ship.
      She told it to hold its breath and count to ten. Blub.

      Then she looked through the round window.
      In the captain's bed lay Opal, fast asleep, with all eight arms hanging out.
      "It is not hiccups," Fizz told the others. "It is only an octopus."`,
    scene: ["ship", "kelp", "@opal", "anchor"],
  },
  {
    who: "curly",
    kind: "Baby Seahorse",
    says: "Blub-a-loo!",
    loves: "shells you can listen to",
    goodAt: "holding on and letting go",
    friend: "squeak",
    fact: "A seahorse winds its tail round the sea grass, so that the waves cannot carry it away.",
    title: "What the Shell Said",
    story: `
      If you hold a shell to your ear, you can hear the sea.
      But what if you live in the sea already?

      Curly held the big shell to her ear and listened for a long time.
      "What do you hear?" asked Simon.
      "The land," said Curly.
      "There is wind in a tree. Somebody is going clip-clop.
      And now they are all laughing, very far away."`,
    scene: ["fanCoral", "jelly", "shell", "@simon"],
  },
  {
    who: "wiggle",
    kind: "Baby Seahorse",
    says: "Blub-a-ha!",
    loves: "jokes about crabs",
    goodAt: "telling them with a straight face",
    friend: "minnow",
    fact: "A seahorse swims standing up. The little fin on its back beats more than thirty times a second.",
    title: "How to Open a Clam",
    story: `
      Wiggle wanted to see the pearl, but the clam was shut.
      He knocked. He said please. The clam stayed shut.
      So he told it the one about the crab who walked into a shop sideways and bought half a hat.

      The clam began to shake.
      It held out as long as it could.
      "HA!" went the clam, and for a moment there was the pearl, round and shining.
      "I know another one," said Wiggle.`,
    scene: ["arch", "branchCoral", "clam", "tubeCoral"],
  },
  {
    who: "twirl",
    kind: "Baby Seahorse",
    says: "Blub-a-whee!",
    loves: "dancing with somebody bigger",
    goodAt: "spinning around without getting dizzy",
    friend: "polka",
    fact: "Two seahorses who like each other meet every morning and dance.",
    title: "The Dancing Lesson",
    story: `
      Twirl gave the anemones a dancing lesson.
      When she leaned to the left, they all leaned to the left.
      When she waved, they all waved.
      "Very good," said Twirl. "And now with your feet, please."
      The anemones looked down. They had no feet.

      "Then you stay in the middle," said Twirl, and she danced round them instead.
      Della swam by, high above.
      "Look!" she called. "The biggest flower in the sea is spinning!"`,
    scene: ["fish", "tableCoral", "anemone", "@della"],
  },
  {
    who: "swish",
    kind: "Baby Seahorse",
    says: "Blub-a-swish!",
    loves: "swinging in the kelp",
    goodAt: "breathing with the sea",
    friend: "velvet",
    fact: "Some seahorses can change color, so that they look just like the plants round them.",
    title: "In and Out",
    story: `
      The sea breathes in, and Swish swings to the left.
      The sea breathes out, and Swish swings to the right.
      In, and out. In, and out.

      "Time for bed," said Simon.
      "One more," said Swish.
      The sea breathes in.
      "And one more," said Swish, very quietly.
      The sea breathes out.
      Then Simon undid the small tail from the kelp and swung him home.`,
    scene: ["kelp", "tubeCoral", "seaGrass", "@simon"],
    night: true,
  },
  {
    who: "otis",
    kind: "Otter",
    says: "Chirp, chirp!",
    loves: "finding things out while lying on his back",
    goodAt: "telling what floats and what sinks",
    friend: "pascal",
    fact: "Sea otters sometimes hold paws while they sleep, so that they do not drift apart.",
    title: "Otis Keeps a List",
    story: `
      A cork floats. A key sinks.
      A pumpkin floats, however big it is.
      A pea sinks, however small it is.
      Polly sinks, but if you make her laugh, she floats.
      A sandwich floats for a while. Then it sinks, and then the fish have had their breakfast.

      "And what about you?" asked Opal.
      Otis lay on his back and put the list on his tummy.
      He folded his paws behind his head and shut his eyes.
      "I float," said Otis. "I have been checking it all morning."`,
    scene: ["submarine", "kelp", "chest", "@opal", "meadow/pumpkin"],
  },
  {
    who: "opal",
    kind: "Octopus",
    says: "Bloop, bloop!",
    loves: "socks, in fours",
    goodAt: "shaking hands with everybody at once",
    friend: "rory",
    fact: "An octopus has three hearts, and its blood is blue.",
    title: "Opal Wakes Up in a Knot",
    story: `
      One morning Opal woke up in a knot.
      Her first arm was under the third, and the third went twice round the sixth.
      "Do not pull," said Simon. "Whatever you do, do not pull."

      The little seahorses swam over and under and through the middle.
      "Is this one yours?" asked Fizz.
      "They are all mine," said Opal.
      "And this one?"
      "That is the sea grass."

      By lunchtime she was all undone.
      She stretched, all eight ways, and said thank you.
      Then she gave everybody a hug, and they had to start again.`,
    scene: ["arch", "fanCoral", "den", "@simon", "@fizz"],
  },
  {
    who: "della",
    kind: "Dolphin",
    says: "Wheee!",
    loves: "the moment just before the whistle",
    goodAt: "starting races",
    friend: "gulliver",
    fact: "Every dolphin has a whistle of its own. It is a kind of name.",
    title: "The Fish Who Stayed Behind",
    story: `
      Della blew her whistle, and all the fish raced off.
      Only one small fish stayed where it was.
      "You have to swim when I whistle," said Della.
      "I know," said the fish. "But it is such a lovely whistle."
      "Would you like to try it?" asked Della.

      The small fish took a deep breath. Wheee!
      The others had just turned the corner by the wreck.
      They heard the whistle, and they turned round, and they all raced back.

      And who was there already?
      "First!" said the small fish.`,
    scene: ["fish", "kelp", "flag", "branchCoral"],
  },
  {
    who: "polly",
    kind: "Pufferfish",
    says: "Puff, puff!",
    loves: "being tickled, but not indoors",
    goodAt: "getting bigger",
    friend: "wallace",
    fact: "A pufferfish gulps down water until it is as round as a ball.",
    title: "Do Not Make Polly Laugh",
    story: `
      Everybody hid in Opal's den, close together, because there was not much room.
      Della was outside, looking for them.
      "Shh," said Simon. "And whatever happens, do not make Polly laugh."

      That was the funniest thing Polly had ever heard.
      Puff! Polly grew, and out shot Fizz.
      Puff! Out shot Curly, and out shot Simon with his crown over one eye.
      Pop, pop, pop, out they came, one after another, like corks.

      "Found you," said Della. "And you, and you, and you.
      And you are stuck, Polly."`,
    scene: ["tableCoral", "tubeCoral", "den", "@della", "@curly"],
  },
]);
