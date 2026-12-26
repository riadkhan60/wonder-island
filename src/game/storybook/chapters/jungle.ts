import { chapter } from "../types";

export const JUNGLE = chapter("jungle", [
  {
    who: "lulu",
    kind: "Capybara",
    says: "Squeak, squeak!",
    loves: "warm water up to her chin",
    goodAt: "not hurrying",
    friend: "bea",
    fact: "In Japan, some zoos give their capybaras hot baths in winter, with yellow fruit floating in the water.",
    title: "The Orange Stays Where It Is",
    story: `
      "How do you keep the orange on your head?" asked Toby.
      "I do not hurry," said Lulu.
      "And when you swim?"
      "I do not splash."
      "And when you laugh?"

      Lulu thought of something funny, to find out.
      Her tummy shook. Her ears shook. Rings ran all over the warm pool.
      The orange stayed where it was.

      "But if it does fall off one day," said Toby, "what is it then?"
      "Then," said Lulu, "it is lunch."`,
    scene: ["palm", "kapok", "warmPool", "@toby"],
  },
  {
    who: "splish",
    kind: "Pup",
    says: "Squeak-splish!",
    loves: "the top of the waterfall",
    goodAt: "running down hills",
    friend: "zip",
    fact: "A capybara can stay under water for up to five minutes.",
    title: "The Race with the Leaf",
    story: `
      Splish put a leaf into the water at the top of the waterfall.
      Then she ran down the path to meet it.
      At the bottom the leaf had been waiting for a long time.

      She tried a red leaf, and she tried a yellow one. It was always the same.
      So she sent Drip down the path first.
      "Tell the leaf not to go on without me," said Splish.
      And it did not, because Drip was sitting on it.`,
    scene: ["palm", "tree", "boulder", "@drip"],
  },
  {
    who: "splash",
    kind: "Pup",
    says: "Squeak-plonk!",
    loves: "logs with a tune in them",
    goodAt: "teaching parrots",
    friend: "puddle",
    fact: "Capybaras have a little skin between their toes, like ducks. It helps them swim.",
    title: "Only the Beginning",
    story: `
      Splash taught the parrots a tune. Plink, plonk, plink.
      By noon they could sing it.
      By evening they could sing it very well.
      At midnight they were still singing it.

      "Splash," said Lulu from the warm pool. "What else did you teach them?"
      "Only the beginning," said Splash.
      So first thing in the morning he taught them the end.`,
    scene: ["kapok", "palm", "@lulu", "@toby"],
  },
  {
    who: "drip",
    kind: "Pup",
    says: "Squeak-drip!",
    loves: "standing where the spray is",
    goodAt: "counting what is on his nose",
    friend: "tumble",
    fact: "A capybara's eyes, ears and nose are all on top of its head. It can hide in the water and still look out.",
    title: "How Many Drops?",
    story: `
      Drip wanted to know how many drops there are in a waterfall.
      "One," he said. "Two. Three. Could you go a little slower, please?"
      The waterfall could not.

      So he put his head in, pulled it out again, and counted the drops on his nose.
      "Five," he told Lulu.
      "Only five?" asked Lulu. "In such a big waterfall?"
      "Yes," said Drip. "The others were just passing by."`,
    scene: ["tree", "palm", "@lulu", "boulder"],
  },
  {
    who: "drop",
    kind: "Pup",
    says: "Squeak-plip!",
    loves: "rain, from both sides",
    goodAt: "making room",
    friend: "flop",
    fact: "Small birds like to ride on a capybara's back, and the capybara does not mind.",
    title: "One Big Leaf",
    story: `
      It began to rain, and Drop found a big leaf to stand under.
      "Is there room for me?" asked Fern. Drop moved over.
      "And for me?" asked a parrot. Drop moved over.
      "And for us?" asked six butterflies.
      Drop moved over again, and now she was outside.

      "You are getting wet!" said Fern.
      "I know," said Drop. "I am a capybara.
      I only wanted to see what it is like to be dry."`,
    scene: ["tree", "palm", "leaves", "@fern", "*butterfly"],
  },
  {
    who: "sploosh",
    kind: "Pup",
    says: "Squeak. Snore.",
    loves: "being carried along",
    goodAt: "floating and sleeping, both at once",
    friend: "ripple",
    fact: "The capybara is a cousin of the mouse. It is the biggest cousin a mouse has.",
    title: "All the Way Down the River",
    story: `
      Sploosh fell asleep in the river, and the river did not want to wake him.
      It took him past the hut, and past the giant flowers.
      It took him under the first rope bridge, and under the second.
      "Shh," said the frogs. "Shh," said the leaves.

      Lulu walked along beside him, and at the end she lifted him out.
      "I dreamed I was a boat," said Sploosh.
      "Did you?" said Lulu. "And where did you go?"
      "Here," said Sploosh.`,
    scene: ["hut", "palm", "@lulu", "bigFlower"],
    night: true,
  },
  {
    who: "cleo",
    kind: "Chameleon",
    says: "Blink, blink!",
    loves: "the opposite of whatever you said",
    goodAt: "looking like a leaf",
    friend: "marco",
    fact: "A chameleon can look at two things at once. Each of its eyes turns by itself.",
    title: "How Does Fern Do It?",
    story: `
      Cleo is very good at hide-and-seek.
      On a leaf she is green. On a log she is brown.
      Among the bananas she is so yellow that Toby once tried to peel her.

      But Fern always finds her.
      "There you are," says Fern, even at night, even in the fog.
      "How do you do it?" asked Cleo. "Can you smell me? Can you hear me blink?"
      "It is a secret," said Fern.
      And she tried hard not to look at the big pink flower on Cleo's head.`,
    scene: ["tree", "banana", "bigFlower", "@fern"],
  },
  {
    who: "toby",
    kind: "Toucan",
    says: "Squawk! Good morning!",
    loves: "weather of every kind",
    goodAt: "telling everybody at once",
    friend: "mango",
    fact: "A toucan's beak is huge, but it weighs very little. Inside it is full of air, like a sponge.",
    title: "And Now, the Weather",
    story: `
      Squawk! Good morning, jungle! Here is the weather for today.

      In the treetops it will be sunny.
      Under the big leaves it will be green, with drips.
      Behind the waterfall it will rain, as it did yesterday, and the day before, and always.
      Near Sasha it will be quiet until four o'clock.

      In the afternoon we expect one small cloud from the sea.
      If you see it, please wave. It is new here.

      Tomorrow will be just the same, only with bananas.
      This was Toby, with the weather!`,
    scene: ["kapok", "*sun", "leaves", "@mango"],
  },
  {
    who: "fern",
    kind: "Frog",
    says: "Ribbit!",
    loves: "telling tadpoles what comes next",
    goodAt: "catching the end of a rainbow in a puddle",
    friend: "sunbeam",
    fact: "Frogs do not drink with their mouths. They take in water through their skin.",
    title: "When I Was a Tadpole",
    story: `
      "I used to look just like you," said Fern to the tadpoles in the warm pool.
      They laughed so much that bubbles came up.

      "Then where is your tail?" asked the smallest one.
      "I used it up," said Fern.
      "And where did you get your legs?"
      "They came one evening," said Fern. "The back ones first."

      The tadpoles looked behind them. Nothing yet.
      "And the flower?" asked the smallest. "Does the flower come last?"
      "No," said Fern. "That one you have to pick yourself."`,
    scene: ["tree", "banana", "warmPool", "bigFlower"],
  },
  {
    who: "sasha",
    kind: "Sloth",
    says: "Yaaawn! Hello.",
    loves: "the hour between two naps",
    goodAt: "being just in time",
    friend: "tilly",
    fact: "A sloth is so slow that green algae grow in its fur, as if it were a pond.",
    title: "Breakfast at Seven",
    story: `
      Lulu asked Sasha to come to breakfast at seven o'clock.
      At seven o'clock Sasha set out.
      At nine o'clock she had reached the next branch.
      At noon she stopped to look at a snail, and it passed her.
      At four o'clock she took a nap, because it was four o'clock.
      All night long she climbed down the big kapok tree, and the stars went by much faster than she did.

      "Good morning," said Lulu at the warm pool. "Just in time!"
      And so she was. It was seven o'clock.`,
    scene: ["kapok", "palm", "stump", "@lulu", "*snail"],
  },
]);
