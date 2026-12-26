import { chapter } from "../types";

export const SNOW = chapter("snow", [
  {
    who: "penny",
    kind: "Penguin",
    says: "Hello, hello! Brr!",
    loves: "hide-and-seek, and cocoa afterward",
    goodAt: "looking in all the wrong places on purpose",
    friend: "dottie",
    fact: "Penguins cannot fly through the air, but under water they beat their wings as if they were flying.",
    title: "Ready or Not",
    story: `
      Penny shut her eyes and counted to ten.
      When she opened them, there were three pink scarves behind the snowman.
      "Where can my chicks be?" said Penny, very loudly.
      The scarves giggled.

      She looked under a snowflake. She looked in her own hat.
      "Not here," she said. "They must have gone to the moon."
      The scarves giggled so much that the snowman shook.

      Then Penny sat down and sighed.
      "I give up," she said. "But what shall I do with three cups of cocoa?"
      And there they were.`,
    scene: ["snowmanInHat", "pine", "@flip", "@flap", "@flop"],
  },
  {
    who: "flip",
    kind: "Chick",
    says: "Peep-peep!",
    loves: "anything that can be stacked",
    goodAt: "building upward",
    friend: "flit",
    fact: "Penguin chicks are too fluffy to swim. They wait on land until their smooth feathers have grown.",
    title: "The Ice Tower",
    story: `
      Flip put one block of ice on another, and the tower was as high as Mother's hat.
      He put on one more, and it was as high as the snowman.
      He put himself on top, and it was the highest tower in the world.

      Then he wanted to get down.
      "Hmm," said Flip.
      He sat on the edge and slid. Wheee! And Mother caught him.
      Since then, all his towers have a slide on one side.`,
    scene: ["tallPine", "snowman", "iceBlock", "@penny"],
  },
  {
    who: "flap",
    kind: "Chick",
    says: "Flap-flap!",
    loves: "wind from behind",
    goodAt: "sliding standing up",
    friend: "gust",
    fact: "Emperor penguins huddle together to keep warm, and take turns standing in the middle.",
    title: "Across the Frozen Lake",
    story: `
      Mother had tried the ice, and it was very thick.
      So Flap set out across the frozen lake.
      She took two steps, and slid back three.
      She took three steps, and slid back two.
      So she opened her wings and waited.

      Along came the wind and gave her a push.
      All the way across went Flap, like a little boat.
      "Thank you!" she called.
      Then she turned round and waited for the wind to change its mind.`,
    scene: ["pine", "frostTree", "crystals", "rock"],
  },
  {
    who: "flop",
    kind: "Chick",
    says: "Brr-peep!",
    loves: "snow that sticks",
    goodAt: "talking for two",
    friend: "drop",
    fact: "A penguin chick knows its parents by their voices, even among thousands of other penguins.",
    title: "Flop and the Snowman",
    story: `
      Flop liked the snowman, but the snowman never said a word.
      So Flop did the talking for both of them.
      "How are you?" asked Flop.
      "A little cold," said Flop, in a deep voice.
      "Would you like my scarf as well?"
      "Oh, yes, please."

      When Penny came, she found a snowman in two scarves and a chick with a red nose.
      "He says I can come back tomorrow," said Flop.`,
    scene: ["pine", "igloo", "snowman", "@penny"],
  },
  {
    who: "finn",
    kind: "Fox",
    says: "Yip, yip!",
    loves: "winter berries in warm milk",
    goodAt: "counting, as long as nobody says a number",
    friend: "juno",
    fact: "A fox can hear a mouse that is moving around under the deep snow.",
    title: "Finn Loses Count",
    story: `
      "One berry, two berries, three berries," said Finn.
      "Good morning!" called Penny. "It's ten o'clock!"
      "Eleven, twelve, thirteen," said Finn.
      He stopped. It did not look like thirteen berries.

      He began again. "One, two, three, four."
      "Seven of us are going skating!" called Wally.
      "Eight, nine, ten," said Finn. Oh dear.

      So he ate one berry, and then another, very quietly, until the bowl was empty.
      That was easy to count.
      "None," said Finn. "Perfect."`,
    scene: ["frostTree", "tallPine", "forest/bush", "@penny", "*jug"],
  },
  {
    who: "wally",
    kind: "Walrus",
    says: "Ho ho!",
    loves: "singing in the bath",
    goodAt: "telling big fish from medium fish",
    friend: "hector",
    fact: "A walrus finds clams at the bottom of the dark sea by feeling for them with its whiskers.",
    title: "The Big Bucket",
    story: `
      Wally has three buckets.
      The small one is for small fish, the medium one for medium fish and the big one for big fish.

      One morning the big bucket was gone.
      Wally looked behind the ice. He looked inside the igloo.
      Then he heard a splish, a splash and three small voices singing.

      The chicks were taking a bath in it.
      "Ho ho!" said Wally. "That is right. Three small ones make one big one."
      And he scrubbed their backs with his whiskers.`,
    scene: ["igloo", "@flap", "@flip", "@flop", "*soap"],
  },
]);
