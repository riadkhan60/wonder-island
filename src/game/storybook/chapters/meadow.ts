import { chapter } from "../types";

export const MEADOW = chapter("meadow", [
  {
    who: "hattie",
    kind: "Hedgehog",
    says: "Snuffle, snuffle!",
    loves: "apple pie with extra apples",
    goodAt: "carrying things on her back",
    friend: "pippa",
    fact: "A hedgehog has about five thousand spines.",
    title: "What a Pretty Hat",
    story: `
      Plop! Something landed on Hattie's back.
      "What a pretty hat," said Sadie.
      "What a pretty hat," said Rosie.
      Hattie did not have a hat. She looked in the pond, but the wind was making waves.

      At home the hoglets ran round and round her.
      "Mother!" said Prickle. "There is an apple on you!"
      "Oh," said Hattie. "And I was just getting used to my hat."
      So there was apple pie for supper.
      The next morning Hattie went and stood under the tree again, and waited.`,
    scene: ["appleTree", "maple", "@prickle", "@tickle", "pumpkin"],
  },
  {
    who: "prickle",
    kind: "Hoglet",
    says: "Snff!",
    loves: "being mistaken for a pumpkin",
    goodAt: "making himself round",
    friend: "thistle",
    fact: "When a hedgehog wants to be left alone, it rolls itself into a ball.",
    title: "The Pumpkin with a Nose",
    story: `
      Prickle sat in the pumpkin cart and made himself round.
      "One, two, three pumpkins," said Rosie. "And the third one has feet."
      Prickle pulled in his feet.

      "And a nose."
      Prickle pulled in his nose.
      "Hmm," said Rosie. "Then I had better see if it is ripe."
      And she tickled it until it was a hoglet again.`,
    scene: ["windmill", "tallMaple", "cart", "@rosie", "pumpkin"],
  },
  {
    who: "tickle",
    kind: "Hoglet",
    says: "Hee-hee!",
    loves: "hay between her toes",
    goodAt: "making anybody laugh",
    friend: "whisker",
    fact: "Baby hedgehogs are born with their first soft spines hidden under their skin.",
    title: "The Hay Laughs Back",
    story: `
      The hay tickled Tickle's nose.
      "Stop that," said Tickle.
      It tickled her toes. "Stop that!" said Tickle, and giggled.

      So she tickled the hay.
      She tickled it at the top, and at the bottom, and all round the middle.
      The hay said nothing.
      Then it began to shake, and out fell Pickle, who had been asleep in it.
      He was laughing too much to say good morning.`,
    scene: ["maple", "youngMaple", "hayStack", "@pickle", "leafPile"],
  },
  {
    who: "pickle",
    kind: "Hoglet",
    says: "Peek!",
    loves: "peeking round trees",
    goodAt: "being just behind you",
    friend: "nibble",
    fact: "Hedgehogs sleep all winter long in a nest of leaves.",
    title: "Round and Round the Apple Tree",
    story: `
      Pickle peeked round the apple tree, and there was a nose.
      "Peek!" said Pickle, and went back.
      He peeked round the other side, and there was the nose again.
      "Peek!" said the nose.
      It was Sadie's.

      They went round the tree nine times that way, and neither of them caught the other.
      It was the best afternoon of the whole week.`,
    scene: ["windmill", "maple", "appleTree", "@sadie"],
  },
  {
    who: "sadie",
    kind: "Squirrel",
    says: "Chitter, chatter!",
    loves: "acorns, and knowing just where they are",
    goodAt: "hiding things",
    friend: "suki",
    fact: "Squirrels plant trees without meaning to. They bury acorns and forget some of them.",
    title: "Sadie's List",
    story: `
      Sadie hid forty acorns, each in a place of its own.
      Then she made a list, so that she would not forget.
      Number one is under the apple tree. Number two is by the bridge.
      When the list was finished, she hid it.

      In winter she could not find the list.
      She looked under the apple tree. No list, only an acorn.
      She looked by the bridge. No list, only an acorn.
      By evening she had found all forty, and she was very full.

      But where is that list?
      If you ever find it, please tell Sadie.`,
    scene: ["appleTree", "tallMaple", "leafPile", "hayStack", "*pen"],
  },
  {
    who: "rosie",
    kind: "Raccoon",
    says: "Churr, churr!",
    loves: "washing things that are clean already",
    goodAt: "finding things in the dark",
    friend: "digby",
    fact: "A raccoon can find its supper in muddy water without looking. It feels for it with its clever paws.",
    title: "The Raccoon in the Pumpkin",
    story: `
      Rosie carried a muddy pumpkin to the brook and washed it.
      She scrubbed it, she dried it and she polished it with her bandana.
      At last it was so shiny that there was a raccoon in it.
      "Hello," said Rosie, and straightened her bandana.

      Sadie came along and combed her tail in front of it.
      Hattie came and looked at her apple.
      Soon there was a line all the way to the bridge.

      Rosie had wanted to make pumpkin soup that day.
      She made carrot soup.`,
    scene: ["house", "tallMaple", "@hattie", "giantPumpkin", "*brush"],
  },
]);
