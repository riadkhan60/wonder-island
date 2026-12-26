import { chapter } from "../types";

export const PEAKS = chapter("peaks", [
  {
    who: "ruby",
    kind: "Red Panda",
    says: "Huff, huff!",
    loves: "bamboo leaves, fresh in the morning",
    goodAt: "tucking everybody in",
    friend: "kora",
    fact: "When a red panda is cold, it wraps itself in its own big tail like a blanket.",
    title: "Six Tails",
    story: `
      The five cubs had crawled under the leaves, and only their tails stuck out.
      Ruby counted the tails. There were six.
      She began again from the other end, and there were still six.

      She lifted up a leaf. "Ginger," she said, "and Nutmeg."
      She lifted up another. "Toffee. Cocoa. Fudge."
      That was everybody, and there was a tail left over.
      It had rings on it, just like the others.

      Ruby took hold of it and gave it a careful pull.
      "Ouch," said Ruby.`,
    scene: ["bamboo", "fir", "leafBed", "@ginger", "@cocoa"],
  },
  {
    who: "ginger",
    kind: "Cub",
    says: "Huff-huff-hey!",
    loves: "walks round the lake",
    goodAt: "drawing without noticing",
    friend: "cinder",
    fact: "The red panda had its name first. The big black-and-white panda was named after it.",
    title: "What Ginger Drew",
    story: `
      Ginger walked round the lake in the wet grass, and her tail came along behind.
      She went to look at a frog. She went to look at a stone.
      Then she went back, to say goodbye to the frog.

      "What a beautiful snail!" called Skye from the sky.
      "Which snail?" asked Ginger.
      Skye carried her up, and there it was, drawn in the grass all round the lake.
      "Oh," said Ginger. "I thought I was only going for a walk."`,
    scene: [null, "spruce", "nest", "@skye", "*frog"],
  },
  {
    who: "nutmeg",
    kind: "Cub",
    says: "Huff-huff-hup!",
    loves: "the letter N",
    goodAt: "climbing her own name",
    friend: "acorn",
    fact: "A red panda has an extra thumb. It is very good for holding bamboo.",
    title: "N, U, T, M, E, G",
    story: `
      There are letters all over Gus's rock, and you climb from A to B and on to C.
      Nutmeg did not.
      She climbed N, U, T, M, E, G, and there she was at the top.

      "That is not the right order," said Gus.
      "It is mine," said Nutmeg. "Try yours."
      So Gus climbed G, U, S. That was three steps, and he was up.
      "I see," said Nutmeg. "It helps to have a short name."`,
    scene: ["climbingRock", "birch", "@gus", "bellPost"],
  },
  {
    who: "toffee",
    kind: "Cub",
    says: "Huff-huff-yawn.",
    loves: "the soft side of a lamb",
    goodAt: "counting as far as two",
    friend: "button",
    fact: "Red pandas sleep for most of the day, high up on a branch, with their legs hanging down.",
    title: "At Least Two",
    story: `
      Toffee wanted to know how many lambs there are.
      "One," she said. It was very woolly.
      "Two," she said, and yawned.
      "Thr," said Toffee, and slept till lunch.

      Then she had to start again. One. Two. Thr.
      "How many are there?" asked Ruby.
      "I am not finished," said Toffee. "But there are at least two."
      She has been counting since Tuesday.`,
    scene: ["spruce", "birch", "hay", "@lamb-blue-1", "@lamb-yellow-2"],
  },
  {
    who: "cocoa",
    kind: "Cub",
    says: "Huff-huff-hooray!",
    loves: "whoever comes last",
    goodAt: "shouting as loud as ten",
    friend: "toasty",
    fact: "Red pandas have fur on the soles of their feet. It is like wearing slippers in the snow.",
    title: "The One with the Sunset",
    story: `
      Everybody cheers for the first sled, and then they go home.
      Cocoa stays.
      She stayed for the second sled, and for the third.
      It was nearly dark when Clover came. Clover had stopped on the way to look at the sunset.

      "Hooray!" shouted Cocoa, as loud as ten.
      "Was I the last?" asked Clover.
      "No," said Cocoa. "You were the one with the sunset."`,
    scene: ["finishArch", "snowyFir", "@clover", "runFlag"],
    snowy: true,
  },
  {
    who: "fudge",
    kind: "Cub",
    says: "Huff-huff-ho!",
    loves: "the very top of everything",
    goodAt: "picking the right pebble",
    friend: "lamb-yellow-3",
    fact: "A red panda can climb down a tree headfirst.",
    title: "How to Make a Mountain Higher",
    story: `
      At the very top of the mountain there is a pile of stones.
      Fudge put one more pebble on it.
      "There," he said. "Now the mountain is higher."

      The next day he climbed up again.
      It was one pebble farther than before, and he could feel it in his legs.
      He sat down and looked at the moon.
      "How much is still missing?" asked Milo.
      "Not much," said Fudge, and went to look for another pebble.`,
    scene: ["snowyFir", "cabin", "cairn", "@milo"],
    snowy: true,
  },
  {
    who: "yuki",
    kind: "Snow Leopard",
    says: "Chuff, chuff!",
    loves: "fresh snow with nobody's feet in it",
    goodAt: "calling left and right",
    friend: "zola",
    fact: "A snow leopard cannot roar. It puffs through its nose to say hello.",
    title: "The Fastest Cat on the Snow",
    story: `
      Zola is the fastest runner of all the cats, and she came to race Yuki in the snow.
      "Ready, set, go!" called the marmots.
      Zola ran. Her legs went so fast that you could not see them.
      Zola stayed where she was.
      Snow flew up behind her until there was a hill.

      "Sit down," said Yuki, and moved over on her sled.
      Then the fastest runner and the best slider went down the mountain together, round every bend.

      "Who won?" asked the marmots.
      "It was very close," said Yuki.`,
    scene: ["startGate", "snowyFir", "@zola", "sled"],
    snowy: true,
  },
  {
    who: "barley",
    kind: "Marmot",
    says: "Eep! What a day!",
    loves: "winter, now that he has seen it",
    goodAt: "staying up late",
    friend: "bramble",
    fact: "Marmots sleep right through the winter, for up to eight months.",
    title: "The Marmot Who Stayed Up",
    story: `
      Marmots sleep all winter, and so did Barley, every year.
      "What is snow like?" he asked one spring, when it was gone.
      "White," said Gus.
      "Quiet," said Lola.
      "Fast," said Yuki.
      That did not sound like one thing at all.

      So when the leaves fell again, Barley did not go to bed.
      He put on a yellow hat and sat by the window, and he sang whenever he yawned.
      One morning he opened the door.
      "Oh!" said Barley.

      He has not slept through a winter since.`,
    scene: ["chalet", "snowyFir", "@yuki", "*bed"],
    snowy: true,
  },
  {
    who: "bramble",
    kind: "Marmot",
    says: "Eep, eep! Cake!",
    loves: "good news",
    goodAt: "whistling through his front teeth",
    friend: "clover",
    fact: "Marmots whistle to warn each other. You can hear it all over the mountain.",
    title: "Two Whistles",
    story: `
      One whistle means look out. Two whistles mean cake.
      On Monday Bramble wanted to whistle once, because of a loose stone.
      But he had the hiccups, and so it was two.

      Everybody came, from all sides.
      Yuki brought a plate. Gus brought a fork. Six lambs came running down the hill.
      "Where is the cake?" they asked.
      Bramble looked at them, and he looked at the stone.

      "It is nearly ready," he said, and put on an apron.
      "Who would like to stir?"`,
    scene: ["fir", "spruce", "@gus", "@lamb-blue-2", "*cake"],
  },
  {
    who: "clover",
    kind: "Marmot",
    says: "Eep! Look at that!",
    loves: "stopping halfway",
    goodAt: "being somebody else for a day",
    friend: "barley",
    fact: "When two marmots meet, they touch noses to say hello.",
    title: "Three Hats",
    story: `
      Barley's hat is yellow, Bramble's is purple and Clover's is green.
      On Sunday they swapped.
      "Good morning, Barley," said Yuki.
      "Good morning," said Clover, under the yellow hat.

      All day long they were each other.
      Bramble picked Clover's flowers. Barley whistled Bramble's whistle.
      Clover stayed up as late as Barley does, and that was hard work.

      In the evening each of them had their own hat back.
      "What was it like to be me?" asked Barley.
      "Nice," said Clover. "But your hat itches."`,
    scene: ["birch", "snowyFir", "@barley", "@bramble"],
  },
  {
    who: "skye",
    kind: "Eagle",
    says: "Kree, kree!",
    loves: "the wind, and what it brings",
    goodAt: "carrying somebody who is looking down",
    friend: "amelia",
    fact: "Eagles use the same nest for years and make it bigger every spring. Some nests are heavier than a car.",
    title: "What the South Wind Brought",
    story: `
      The north wind brings Skye snow.
      The east wind brings the smell of pancakes from the village.
      The west wind brings a kite, every time.

      One day the south wind brought a straw hat with a pink flower.
      Skye turned it round. She knew only one elephant with a hat like that.
      So she flew over three islands and a great deal of sea.

      "Toot!" said Ellie. "And I thought it was gone for good!"
      She put it on, and gave Skye a slice of melon for the way.
      Then Skye took the next wind home.`,
    scene: [null, "spruce", "nest", "@ellie"],
  },
  {
    who: "gus",
    kind: "Goat",
    says: "Maa, maa!",
    loves: "standing on things",
    goodAt: "the whole alphabet, uphill",
    friend: "daisy",
    fact: "A mountain goat has soft pads under its hooves. They grip the rock like climbing shoes.",
    title: "How Small Can It Be?",
    story: `
      Gus can stand on a rock that is as big as a table. That is easy.
      He can stand on a rock that is as big as a plate, all four feet together.
      He can stand on a post.
      He can stand on a teacup, if it is upside down.

      Daisy held out an apple, and Gus stood on the apple.
      Then Daisy put down a pea.

      Gus walked round it once.
      He looked at it from very close, first with one eye and then with the other.
      "This one," said Gus, "I would rather eat."`,
    scene: ["climbingRock", "birch", "@daisy", "*apple"],
  },
  {
    who: "lola",
    kind: "Llama",
    says: "Hmm, hmm!",
    loves: "the last baa of the day",
    goodAt: "humming lambs to sleep",
    friend: "dusty",
    fact: "Llamas hum to each other when they are happy, or curious, or a little tired.",
    title: "One Stripe Each",
    story: `
      Lola's blanket has a stripe for every lamb.
      On windy nights Cotton sleeps under a yellow one, and Crumpet under the other.
      Thimble has the green one in the middle, because she is the smallest.
      Periwinkle and Dandelion have a pink one each.
      Buttermilk has the pink one at the edge, because she likes to look out.

      When the wind comes down from the mountain, Lola spreads her blanket out and hums.
      Then all six come running.

      And what does Lola have on, when the lambs have her blanket?
      Six lambs. That is much warmer.`,
    scene: ["fir", "birch", "@lamb-blue-1", "@lamb-yellow-1", "@lamb-blue-2"],
    night: true,
  },
  {
    who: "lamb-blue-1",
    name: "Cotton",
    kind: "Lamb",
    says: "Baa! Hello up there!",
    loves: "lying in the grass and looking up",
    goodAt: "talking to clouds",
    friend: "drift",
    fact: "A sheep's wool never stops growing. That is why it gets a haircut every year.",
    title: "Cotton and the Cloud",
    story: `
      Cotton lay in the grass, and a small cloud lay in the sky.
      They looked at each other.
      "Baa," said Cotton.
      The cloud said nothing. But it grew a round head, and then two ears.
      "You look just like me!" said Cotton.
      The cloud was so pleased that it grew six more legs.

      Then the wind called, and the cloud had to go.
      Cotton waved with her tail for as long as she could see it.`,
    scene: ["spruce", "birch", "hay", "@lola"],
  },
  {
    who: "lamb-blue-2",
    name: "Thimble",
    kind: "Lamb",
    says: "Ding! Baa!",
    loves: "being found",
    goodAt: "fitting under things",
    friend: "widget",
    fact: "Sheep do not like to be alone. When one of them walks off, the others follow.",
    title: "The Quiet Bell",
    story: `
      Thimble is so small that you hear her bell before you see her.
      Ding! "There is Thimble," they all say, and hide-and-seek is over.

      So one day she stuffed the bell with wool and sat under the hay.
      Nobody found her. Nobody found her all afternoon.
      A beetle walked by. It was not looking for her either.
      Then Thimble pulled the wool out again.
      Ding!
      "There you are!" they all shouted, and that was the best part.`,
    scene: ["fir", "birch", "hay", "@lamb-yellow-1"],
  },
  {
    who: "lamb-blue-3",
    name: "Periwinkle",
    kind: "Lamb",
    says: "Baa! I am coming!",
    loves: "supper, and the way there",
    goodAt: "starting early",
    friend: "winkle",
    fact: "A mother sheep knows her own lamb by its smell and by its baa.",
    title: "The Good Thing About a Long Name",
    story: `
      In the evening Lola calls the lambs one by one.
      "Cotton!" she calls, and Cotton starts to run.
      "Thimble!" she calls, and Thimble starts to run.
      "Peri," calls Lola, and Periwinkle is off like the wind.
      She jumps over the brook, she runs round the hay and she slides under the fence.
      "Winkle!" calls Lola.

      "I am here already," says Periwinkle, with her mouth full.`,
    scene: ["chalet", "fir", "@lola", "bellPost"],
  },
  {
    who: "lamb-yellow-1",
    name: "Crumpet",
    kind: "Lamb",
    says: "Baa! Mmm!",
    loves: "finding out what things smell like",
    goodAt: "knowing about tomorrow",
    friend: "dimple",
    fact: "Sheep have no front teeth at the top. They have a hard pad there, and bite off the grass against it.",
    title: "What the Evening Smelled Like",
    story: `
      Crumpet sniffs at everything.
      Grass is good. A daisy is good. Lola's blanket is woolly.
      Gus's rope is no good at all.

      One evening he stood on the hill and put his nose in the air.
      "What are you sniffing at?" asked Dandelion.
      "The evening," said Crumpet. "It smells of hay and chimney smoke, with a little snow at the end."
      "There is no snow," said Dandelion.
      In the morning everything was white.`,
    scene: ["birch", "spruce", "@lola", "@lamb-yellow-2"],
  },
  {
    who: "lamb-yellow-2",
    name: "Dandelion",
    kind: "Lamb",
    says: "Baa! Pfff!",
    loves: "blowing seeds into the wind",
    goodAt: "planting flowers without a spade",
    friend: "puff",
    fact: "Happy lambs jump straight up into the air, with all four feet at once.",
    title: "Pfff!",
    story: `
      Dandelion blew on a dandelion. Pfff!
      A hundred little umbrellas sailed away.
      "Where are they going?" she asked.
      "Wherever they like," said Lola.

      When spring came, there were yellow flowers along the fence.
      There were yellow flowers by the lake, and beside the sled run.
      There was one on Gus, between his horns.
      "They are all named after me," said Dandelion.`,
    scene: ["fir", "birch", "@gus", "savanna/flower"],
  },
  {
    who: "lamb-yellow-3",
    name: "Buttermilk",
    kind: "Lamb",
    says: "Baa! Move over!",
    loves: "sleeping nose to nose",
    goodAt: "finding a gap",
    friend: "fudge",
    fact: "When a lamb drinks milk, it wags its tail.",
    title: "A Hole for Two Noses",
    story: `
      Yellow bells sleep in one pen, and blue bells in the other.
      Buttermilk's bell is yellow, and her sister Thimble's is blue.
      So at night Buttermilk pushed her nose through the fence, and Thimble did the same from the other side.

      In the morning there was a hole in the fence, just as big as two noses.
      Lola looked at it from both sides.
      "Hmm," she said. "I think that is going to be a gate."`,
    scene: ["spruce", "birch", "@lamb-blue-2", "hay"],
  },
]);
