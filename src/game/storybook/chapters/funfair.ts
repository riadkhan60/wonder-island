import { chapter } from "../types";

export const FUNFAIR = chapter("funfair", [
  {
    who: "vera",
    kind: "Bat",
    says: "Swoop, swoop!",
    loves: "her five batlings, all in a row",
    goodAt: "telling stories upside down",
    friend: "luna",
    fact: "Bats are the only furry animals that can really fly.",
    title: "The Right Way Up",
    story: `
      Milo came to supper at the Hanging House.
      The table was on the ceiling, and so were the chairs.
      "You are upside down," said Milo.
      "No," said Vera. "You are."

      They were very polite, so they took turns.
      First Milo hung by his feet, and his ears lay on the floor.
      Then Vera stood on hers, and did not know where to put her wings.
      The soup was a little difficult both ways.

      In the end they met in the middle, on their sides.
      "Now we are both wrong," said Vera happily, and passed him the bread.`,
    scene: ["hangingHouse", "lanternTree", "@milo", "@velvet", "@inky"],
    night: true,
  },
  {
    who: "dusky",
    kind: "Batling",
    says: "Eek! Good night!",
    loves: "the lantern arch, just before it is lit",
    goodAt: "being the last one to bed",
    friend: "sprat",
    fact: "A bat sleeps upside down. It hangs by its toes and does not get tired.",
    title: "Waiting for the Dark",
    story: `
      Dusky had never seen the night begin.
      Every evening he looked, and it was already there.
      So he sat under the lantern arch and did not blink.
      The sky was blue. It was still blue.
      Then it was a blue that has no name.
      "Now?" asked Dusky.
      "Nearly," said Vera.

      Behind him a lantern went on, and he turned.
      When he looked back, there was a star.
      "Missed it again!" said Dusky.
      "Everybody does," said Vera. "It is very shy."`,
    scene: ["lanternTree", "windmill", "@vera", "stall"],
    night: true,
  },
  {
    who: "velvet",
    kind: "Batling",
    says: "Eek! Again!",
    loves: "the helter-skelter",
    goodAt: "going up the wrong way",
    friend: "swish",
    fact: "A bat's wing is a hand. There is thin skin between its very long fingers.",
    title: "Up the Slide",
    story: `
      Everybody goes up the stairs and down the slide.
      Velvet flew up beside the slide and walked down the stairs.
      On every step she met somebody.
      "Excuse me," said Velvet. "Excuse me. What a lovely hat."

      By the end she had met a duck, two hedgehogs and a very nervous mole.
      Everybody else said, "Wheee!" and that was all.
      "Which way is better?" asked Milo.
      "Up is faster," said Velvet. "But down is nicer. You meet people."`,
    scene: ["helter", "lime", "@dottie", "@wilf"],
  },
  {
    who: "echo",
    kind: "Batling",
    says: "Eek! Eek! Eek!",
    loves: "having the last word",
    goodAt: "listening for what comes back",
    friend: "zag",
    fact: "Bats find their way in the dark by calling. They listen to how the echo comes back.",
    title: "The Last Word",
    story: `
      Echo stood by the sea and called, "Hello!"
      "Hello," said the rocks, a little later.
      "I was first," called Echo.
      "First," said the rocks.
      "No, me!" called Echo.
      "Me," said the rocks.

      This went on until bedtime.
      Whatever Echo said, the rocks had the last word.
      So he thought hard, all through supper.
      Then he went back to the biggest rock.
      "Good night," he breathed, without any voice at all.
      The rock said nothing.
      Echo went home on tiptoe.`,
    scene: ["*moon", "bush", "savanna/rocks", "@vera"],
    night: true,
  },
  {
    who: "inky",
    kind: "Batling",
    says: "Eek! Splotch!",
    loves: "rolling down the grassy dish",
    goodAt: "leaving a mark",
    friend: "smudge",
    fact: "Baby bats are called pups. In a cave full of thousands, each mother finds her own.",
    title: "The Purple Spot",
    story: `
      There was a purple spot in the grassy dish.
      "Somebody spilled ink," said Tulip, and fetched a cloth.
      She rubbed it, and it giggled.
      She rubbed again, and it rolled over.
      "What a difficult spot," said Tulip.

      She fetched a bucket.
      Then the spot opened two eyes and two wings, and sat on her nose.
      "I was taking a nap," said Inky.
      "I beg your pardon," said Tulip.
      "You were just getting to my ears," said Inky. "Please go on."`,
    scene: ["hoopTent", "lime", "@tulip", "bush"],
  },
  {
    who: "tinsel",
    kind: "Batling",
    says: "Eek! Sparkle!",
    loves: "anything that glitters",
    goodAt: "finding what others lose",
    friend: "rivet",
    fact: "The smallest bat in the world weighs less than a penny.",
    title: "Something Glittered",
    story: `
      Something glittered behind the stage.
      It was a gold button, and it was Leo's.
      Something glittered beside the lake. It was a spoon.
      That was Freddie's, or somebody else's.
      Tinsel brought them all back, one after another.

      Then something glittered high above the coaster, brighter than all the rest.
      Tinsel flew and flew, but it was too far.
      "That one belongs to nobody," said Posy. "It is a star."
      "Poor nobody," said Tinsel. "How they must be looking for it."`,
    scene: ["wagon", "*star", "coasterCar", "@posy"],
    night: true,
  },
  {
    who: "paco",
    kind: "Pangolin",
    says: "Rumble, tumble!",
    loves: "a long hill with a soft end",
    goodAt: "rolling, and saying sorry",
    friend: "arlo",
    fact: "Of all the animals that feed their babies milk, only the pangolin has scales. When it is afraid, it rolls up like a pine cone.",
    title: "The Ball with a Scarf",
    story: `
      Kiri was playing golf, and she needed a ball.
      There lay a big round one with a scarf round it. How handy, thought Kiri.
      She gave it a push. "Oh!" said the ball, and rolled away.
      It rolled round the lake and up a small hill, and down the other side.
      "Sorry!" it called. "Excuse me! Sorry!"
      It went once round the windmill, and then, plop, into the last hole.

      Kiri ran up and looked in. Two eyes looked out.
      "Hole in one," said Paco. "May I go again?"`,
    scene: ["windmill", "lime", "@kiri", "bush"],
  },
  {
    who: "posy",
    kind: "Possum",
    says: "Swing-a-ling!",
    loves: "the top of the coaster, where it goes quiet",
    goodAt: "falling over softly",
    friend: "pepper",
    fact: "When a possum gets very scared, it falls over and looks as if it were fast asleep.",
    title: "Posy Is Not Asleep",
    story: `
      When Posy gets scared, she falls over and is fast asleep. She can't help it.
      Pepper honked. Plop, there lay Posy.
      A balloon popped. Plop.
      Somebody said, "Surprise!" and that was her whole birthday.

      So the next year they did it differently.
      "In a moment," whispered Pepper, "there will be a cake."
      "Now I am opening the door," whispered Tulip.
      "And now," they all breathed, "surprise."

      Posy stayed on her feet the whole time.
      She was so happy about it that she fell over.`,
    scene: ["wagon", "lanternTree", "@pepper", "@tulip", "*cake"],
  },
  {
    who: "kiri",
    kind: "Kiwi",
    says: "Kee-wee!",
    loves: "short grass with dew on it",
    goodAt: "looking very closely",
    friend: "ozzie",
    fact: "A kiwi has its nostrils at the very tip of its beak. No other bird has them there.",
    title: "Somebody on the Green",
    story: `
      It was the last hole, and Kiri only had to give the ball a little push.
      She lay down on her tummy to look along the grass.
      There was a ladder in the way.
      It was as long as a match, and an ant was carrying it.
      Behind her came another ant with a bucket.
      "We will be finished by Thursday," said the first ant.

      So Kiri put up a small flag. It says, Please go round.
      It is Thursday now.
      The ants have built a very fine town hall, and it has a hole for golf.`,
    scene: ["windmill", "lime", "@paco", "*bug"],
  },
  {
    who: "tulip",
    kind: "Tapir",
    says: "Wuffle, wuffle!",
    loves: "tulips, for the smell and for the color",
    goodAt: "catching things with her nose",
    friend: "greta",
    fact: "A baby tapir has stripes and spots like a little watermelon. It loses them when it grows up.",
    title: "Tulip Catches Everything",
    story: `
      At the hoop tent you throw a hoop, and it lands on a peg.
      But the longest peg of all is Tulip's nose.
      Milo threw a red hoop, and it landed on her nose.
      Pepper threw a blue one, and that did too.
      "I was not even trying," said Tulip.
      By noon she had eleven hoops on, and a hat, and somebody's scarf.

      "Shall I hold still?" she asked.
      "Oh, please do!" they called.
      Then a doughnut came flying.
      Nobody has ever found out who threw that.
      "Eleven," said Tulip, and licked her lips. "And a half."`,
    scene: ["hoopTent", "lanternTree", "@milo", "@pepper"],
  },
  {
    who: "wallace",
    kind: "Wombat",
    says: "Wom, wom!",
    loves: "a wheel that stops gently",
    goodAt: "keeping calm for others",
    friend: "polly",
    fact: "A wombat's droppings look like little blocks. No other animal makes them like that.",
    title: "A Quarter of the Way Up",
    story: `
      "I would like to go on the big wheel," said Pippa, "but not high."
      "Then we will go a quarter of the way," said Wallace.
      The big wheel began to turn, very slowly.
      At a quarter she could see the lake. At a quarter she was not afraid at all.
      "A bit more," said Pippa.

      At a half they were at the very top.
      Now she could see the lanterns, and the hills, and the whole sea behind them.
      "Is this still a quarter?" she whispered.
      "It is a quarter," said Wallace, "and another one, to keep it company."`,
    scene: ["wheel", "lime", "@pippa", "*balloon"],
  },
  {
    who: "nina",
    kind: "Nightingale",
    says: "Trill-a-lill!",
    loves: "the quiet just before the first note",
    goodAt: "singing so that nobody coughs",
    friend: "griff",
    fact: "A nightingale can sing about two hundred different songs. It often sings at night, when all the others are quiet.",
    title: "The Concert for One",
    story: `
      It was raining, and nobody came to the concert.
      Nina looked out over the benches.
      In the last row sat a very small moth.
      "Shall I go home?" asked the moth. "It is not worth it, just for me."
      "Stay," said Nina, and she sang.
      She sang as she had never sung before.
      The rain grew softer, because it was listening.
      The lanterns forgot to flicker.

      In the end the moth clapped, and you could hardly hear it.
      Nina bowed very low.
      "Thank you for coming," she said. "It was a full house."`,
    scene: ["stage", "*rain", "drum", "bush"],
    night: true,
  },
]);
