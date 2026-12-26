import { chapter } from "../types";

export const MOON = chapter("moon", [
  {
    who: "mimi",
    kind: "Mouse",
    says: "Pitter, patter!",
    loves: "a picnic with everybody on one blanket",
    goodAt: "catching what other people drop",
    friend: "ellie",
    fact: "A mouse's front teeth never stop growing. That is why a mouse is always nibbling.",
    title: "Tea at Four",
    story: `
      Everything falls slowly on the moon.
      If Mimi wants tea at four o'clock, she has to tip the pot at three.

      One day Nibble dropped his sandwich.
      "Oh dear," said Mimi, and went to get a plate.
      The plate was dirty, so she washed it.
      Then it was wet, so she dried it.
      Then she held it under the sandwich and waited a little.
      Plop.

      "Good catch!" said Nibble.
      And just then the tea arrived.`,
    scene: ["earth", "rocket", "picnic", "@nibble"],
  },
  {
    who: "nibble",
    kind: "Baby Mouse",
    says: "Squee! Any crumbs?",
    loves: "trying a little bit of everything",
    goodAt: "not giving up",
    friend: "pickle",
    fact: "A mouse eats many tiny meals, a little here and a little there, all night long.",
    title: "Not Cheese Yet",
    story: `
      Somebody told Nibble that the moon is made of cheese, so he sniffed at it.
      It smelled of dust.
      He sniffed at the Big Crater. Dust.
      He sniffed at Flag Hill. Dust, and a little flag.

      Cosmo lent him a map, and Nibble made a small cross on it wherever he had sniffed.
      Now there are a hundred and fourteen crosses.
      "It could still be cheese," says Nibble. "There is a lot of moon left."`,
    scene: ["flag", "spire", "@cosmo", "rock"],
  },
  {
    who: "squeak",
    kind: "Baby Mouse",
    says: "Squee-la-la!",
    loves: "the smallest crystal of all",
    goodAt: "singing very, very high",
    friend: "curly",
    fact: "Mice sing to each other. Their songs are too high for people to hear.",
    title: "The Highest Note",
    story: `
      The big crystals sing low, and the small crystals sing high.
      The smallest one had never made a sound at all.
      Squeak sat down in front of it, opened her mouth and sang.

      "What are you doing?" asked Nibble. "I can't hear anything."
      "Wait," said Squeak, and sang even higher.
      Now nobody in the whole world could hear it, not even Squeak.
      But the smallest crystal went ting.`,
    scene: ["spire", "earth", "crystal", "stone"],
  },
  {
    who: "whisker",
    kind: "Baby Mouse",
    says: "Squee. Shhh.",
    loves: "things that glitter and hold still",
    goodAt: "giving presents that are too big to carry",
    friend: "tickle",
    fact: "A mouse finds its way in the dark with its whiskers. They tell it what is near.",
    title: "A Star for Mother",
    story: `
      Whisker wanted to give his mother a star, and there were plenty in the Star Pool.
      He put in a paw, and the star fell to pieces.
      He waited, and it grew together again.
      He tried a smaller one. It was just the same.

      So he took his mother by the paw and led her to the pool.
      "They do not like to be carried," said Whisker.
      "But you can have them all, if you leave them here."`,
    scene: ["*star", "spire", "@mimi", "stone"],
  },
  {
    who: "crumb",
    kind: "Baby Mouse",
    says: "Squee! This way!",
    loves: "walks with a snack at every step",
    goodAt: "riding on cows",
    friend: "waffle",
    fact: "A mouse can squeeze through a hole that is no wider than your finger.",
    title: "The Way Home",
    story: `
      Crumb went for a walk, and at every step he dropped a bit of bread.
      That way he would find the way home again.
      When he turned round, all the bread was gone, and there stood Nova, chewing.

      "Thank you," said Nova. "That was delicious."
      "That was my way home!" said Crumb.
      Nova stopped chewing.
      "Then I have it inside me," she said. "Climb up."
      And she carried him home on her back.`,
    scene: ["crystal", "spire", "@nova", "rock"],
  },
  {
    who: "cheddar",
    kind: "Baby Mouse",
    says: "Squee. Good night.",
    loves: "naps by the sea of stars",
    goodAt: "listening with his eyes shut",
    friend: "bracken",
    fact: "Mice do not really like cheese best. They would rather have seeds, or something sweet.",
    title: "The Star with the Green Tail",
    story: `
      Cheddar wanted to see a shooting star.
      He lay down behind the rocket and looked up at the sky.
      He looked so hard that his eyes grew tired.
      "Only for a moment," said Cheddar, and shut them.

      Whoosh! A star flew over the whole sky, with a long green tail.
      "Did you see it?" called Mimi.
      "No," said Cheddar, and kept his eyes shut.
      "But I heard it."`,
    scene: ["rocket", "*star", "rock", "@mimi"],
  },
  {
    who: "luna",
    kind: "Cat",
    says: "Purr, purr!",
    loves: "looking at the Earth",
    goodAt: "waiting for the Earth to be round again",
    friend: "vera",
    fact: "A cat's eyes shine at night because there is something like a little mirror at the back of them.",
    title: "Who Is Eating the Earth?",
    story: `
      Every night Luna looks at the Earth through her telescope.
      On Monday it was round and blue.
      On Thursday there was a piece missing on one side.
      "Nibble!" called Luna.
      "It wasn't me!" said Nibble.

      A week later half of it was gone. Then there was only a thin blue slice.
      Luna put a saucer of milk on the windowsill, in case somebody was hungry.

      After that the Earth grew again, a little every night, until it was quite round.
      "There," said Luna. "Whoever it was, they were sorry."`,
    scene: ["earth", "spire", "telescope", "@nibble"],
  },
  {
    who: "cosmo",
    kind: "Dog",
    says: "Woof, woof!",
    loves: "a ball that takes its time",
    goodAt: "knowing which way the arrow points",
    friend: "jett",
    fact: "Every dog has its own nose print, just as you have your own fingerprints.",
    title: "The Longest Game of Fetch",
    story: `
      Nova threw the ball, and Cosmo ran.
      On the moon a ball takes its time.
      It flew over the Big Crater. It flew over Flag Hill.
      Cosmo ran along under it, looking up and wagging his tail.

      He ran past the rocket and past the picnic.
      "Good morning!" he called to Mimi.
      He ran along the sea of stars, on and on, and there was Nova again, from behind.
      Plop, went the ball, right into his mouth.
      He had run all the way round the moon.

      "Again!" said Cosmo.`,
    scene: ["rocket", "flag", "buggy", "@nova"],
  },
  {
    who: "nova",
    kind: "Cow",
    says: "Moo, moo!",
    loves: "jumping, and the quiet part in the middle",
    goodAt: "counting stars on the way up",
    friend: "mabel",
    fact: "Cows have best friends. They are calmer when they can be together.",
    title: "Yes, That Was Me",
    story: `
      "Are you the cow who jumped over the moon?" asked Crumb.
      "Yes," said Nova. "That was me."
      "Was it far?"
      "It was mostly up."
      "And what was it like?"
      "Quiet," said Nova. "And from above, the moon looked so pretty that I came down again to take a closer look.
      I have been looking ever since."

      Crumb looked at the big dish on the hill, and at the spoon that is as tall as a rocket.
      "And those two?" he asked.
      "They came for the view," said Nova.`,
    scene: ["spoon", "dish", "trampoline", "@crumb"],
  },
  {
    who: "dusty",
    kind: "Sheep",
    says: "Baa, baa!",
    loves: "a big letter with its little letter beside it",
    goodAt: "lying awake politely",
    friend: "lola",
    fact: "A sheep can remember fifty faces, and it still knows them two years later.",
    title: "Counting Sheep",
    story: `
      If you cannot sleep, you count sheep.
      Dusty tried it. "One," he said.
      That was all, because he is the only sheep on the moon.
      He tried it again. "One."
      It was not at all tiring.

      So he wrote to Lola, and Lola sent all her lambs up for a visit.
      They jumped over the picnic basket, one after another, very slowly.
      "One," said Dusty. "Two. Three. Fff."

      The lambs finished it for him, in a whisper.
      With Dusty there were seven.`,
    scene: ["earth", "spire", "@lamb-blue-1", "@lamb-yellow-1", "*bed"],
  },
]);
