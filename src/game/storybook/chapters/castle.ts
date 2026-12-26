import { chapter } from "../types";

export const CASTLE = chapter("castle", [
  {
    who: "esme",
    kind: "Dragon",
    says: "Bibble, bubble!",
    loves: "a bath with lots of foam",
    goodAt: "blowing bubbles that last all evening",
    friend: "tessa",
    fact: "Dragons live only in stories. But stories about them are told all over the world.",
    title: "The Dragon Who Had Bubbles",
    story: `
      In every old book the dragons breathe fire.
      Esme tried it too. She took a deep breath, and out came a bubble.
      "That is not right," she said, and tried again. Three bubbles.

      One evening the whole castle was dark, because it had rained into the lamps.
      Esme let the moon shine into a bubble. It glowed like a pearl.
      She made one for every window, and one for the stairs.

      "Can you do fire as well?" asked Waffle.
      "No," said Esme.
      "Good," said Waffle. "Fire doesn't go pop."`,
    scene: ["den", "tower", "@waffle", "@dimple", "bubbleHoop"],
    night: true,
  },
  {
    who: "toasty",
    kind: "Dragonet",
    says: "Bib! Bib!",
    loves: "warm toast and cold noses",
    goodAt: "warming slippers",
    friend: "cocoa",
    fact: "In China, dragons bring rain and good luck. At New Year people dance with very long ones made of cloth.",
    title: "The Warmest Place in the Castle",
    story: `
      The great hall has a very cold floor.
      Leo's slippers were gone in the morning.
      So were Tabitha's, and so were Walter's woolly socks.

      They found Toasty behind the armor.
      Toasty lay on top of all the slippers, like a hen on her eggs.
      "What are you doing?" asked Leo.
      "Shh," said Toasty. "They are nearly done."

      Leo put his slippers on.
      They were as warm as fresh toast.
      Now everybody puts their slippers there at night, in a row.`,
    scene: ["hall", "oak", "armour", "@leo"],
  },
  {
    who: "dimple",
    kind: "Dragonet",
    says: "Bib-bib-hee!",
    loves: "being smiled at",
    goodAt: "making the serious ones laugh",
    friend: "lamb-yellow-1",
    fact: "In very old stories, dragons sit on treasure and never spend any of it.",
    title: "The Pumpkin That Smiled",
    story: `
      In the kitchen garden stands a row of serious pumpkins.
      Dimple smiled at the first one. It did not smile back.
      She smiled at the second one, and at the third.
      The last one had a crack in it, right across the middle.
      It was a very wide smile.

      Dimple sat with it all afternoon.
      "Pandora wants to make soup," said Esme.
      Dimple stood in front of her pumpkin.
      "Not this one," she said. "This one is a friend."`,
    scene: ["library", "oak", "pumpkins", "@pandora"],
  },
  {
    who: "wisp",
    kind: "Dragonet",
    says: "Bib. Shh.",
    loves: "the smell of the stables",
    goodAt: "coming so softly that nobody wakes",
    friend: "willow",
    fact: "The biggest lizard in the world is called the Komodo dragon. It cannot fly or breathe fire.",
    title: "What Horses Dream",
    story: `
      At night Wisp goes into the stables on tiptoe.
      The ponies are asleep, and most of them are standing up.
      Wisp makes very small bubbles, one for each of them.
      They float down and burst on their noses.

      In the morning all the ponies tell each other their dreams.
      "I dreamed of the sea," says Bramley.
      "I dreamed of soap," says Truffle.
      "I could fly," says Midnight, "and it tickled."
      Wisp lies in the hay and says nothing.`,
    scene: ["stables", "oak", "hay", "@pony-leo"],
    night: true,
  },
  {
    who: "cinder",
    kind: "Dragonet",
    says: "Bib-bib-where?",
    loves: "the maze, and all of its corners",
    goodAt: "turning left",
    friend: "ginger",
    fact: "In a maze, keep one hand on the hedge and never take it off. You will nearly always get out.",
    title: "Left, Left, Left",
    story: `
      Cinder went into the maze to look for the middle.
      He turned left. He turned left, and left again.
      There was a footprint just like his own.
      "Somebody has been here," said Cinder. "I will follow him!"

      He followed the footprints round and round, and every time there were more.
      "There must be a hundred of us," he thought.
      At supper time Esme looked over the hedge.
      "Are you alone?" she asked.
      "No," said Cinder. "But they walk very fast."`,
    scene: ["topiary", "gardenArch", "flower", "@esme"],
  },
  {
    who: "waffle",
    kind: "Dragonet",
    says: "Bib-bib-yum!",
    loves: "apples from the top of the tree",
    goodAt: "eating around things",
    friend: "crumb",
    fact: "There is a big red dragon on the flag of Wales. It has stood for Wales for more than a thousand years.",
    title: "The Apple with a Window",
    story: `
      Waffle bit into an apple, and somebody looked out.
      "Good morning," said a small green worm.
      "Good morning," said Waffle. "Do you live here?"
      "Since Tuesday," said the worm.

      Waffle turned the apple round and ate the other side.
      He ate the top and the bottom, very carefully, all around the worm.
      In the end there was a little house with a stem.
      "How light it is!" said the worm.
      "It has windows on both sides now," said Waffle.`,
    scene: ["appleTree", "oak", "*apple", "barrel"],
  },
  {
    who: "leo",
    kind: "Lion",
    says: "Rumble, rumble!",
    loves: "gold buttons, every one of them buttoned",
    goodAt: "opening every party with a speech",
    friend: "clyde",
    fact: "You can hear a lion's roar from five miles away.",
    title: "The Very Quiet Roar",
    story: `
      Leo was going to open the summer party with a great roar.
      Everybody stood in the courtyard with their paws over their ears.
      Leo breathed in, so deeply that a button flew off.

      Then he saw the swallow in the old lantern.
      She was sitting on her eggs and looked at him.
      So Leo bent down to the first one in the row.
      "Roar," he whispered. "Pass it on."

      It went all round the courtyard, from ear to ear.
      No summer party has ever begun so softly.
      In the evening there were four small new voices in the lantern.`,
    scene: ["hall", "oak", "well", "@tabitha"],
  },
  {
    who: "pony-leo",
    name: "Bramley",
    kind: "Pony",
    says: "Clip, clop! Apples?",
    loves: "Orchard Hill, going up",
    goodAt: "knowing where the apples are",
    friend: "pony-tabitha",
    fact: "Horses cannot breathe through their mouths. They breathe only through their noses.",
    title: "The Shortcut",
    story: `
      Leo wanted to ride to the sea. It is straight on.
      Bramley turned right, up Orchard Hill.
      "This is not the way to the sea," said Leo.
      "It is a shortcut," said Bramley, with her mouth full.

      They came past the red apples, and past the yellow ones.
      They stopped at the green ones for quite a while.
      When they got to the top, it was evening.
      But you could see the sea from there, all of it, with the sun going down in it.

      "You see?" said Bramley.
      "A very good shortcut," said Leo.
      They shared the last apple.`,
    scene: ["appleTree", "poplar", "barrel", "@leo"],
  },
  {
    who: "tabitha",
    kind: "Tiger",
    says: "Rowr, rowr!",
    loves: "a scroll with a red ribbon",
    goodAt: "reading out loud, and between the lines",
    friend: "zara",
    fact: "A tiger's stripes are on its skin too, not only in its fur. Tigers love to swim.",
    title: "The Royal Order",
    story: `
      Tabitha unrolled the scroll. "By royal order!" she read out.
      "Everybody must jump three times." Everybody jumped.
      "Everybody must sit down next to somebody they have never sat next to."
      There was a lot of moving around.
      "And everybody must share a cake."

      "Which king wrote that?" asked Cinder.
      Tabitha looked at the back of the scroll. It said, Pandora's shopping list.
      Three eggs. New chairs. Flour for one cake.

      "A very wise one," said Tabitha, and rolled it up again.`,
    scene: ["gatehouse", "oak", "@cinder", "@pandora", "*cake"],
  },
  {
    who: "pony-tabitha",
    name: "Truffle",
    kind: "Pony",
    says: "Clip, clop! Watch out for my socks!",
    loves: "her four white socks",
    goodAt: "going round puddles",
    friend: "pony-leo",
    fact: "A horse's hoof grows all the time, just like your fingernails.",
    title: "Four White Socks",
    story: `
      Truffle has four white socks, and she is very careful with them.
      She walks round every puddle, and round anything that might be one.

      On Monday it rained, and there was a frog on the other side of a very big puddle.
      "I can't get home," said the frog. "I have a cold, and I must not get wet."
      Truffle looked at her socks, one after another.
      Then she walked straight through the middle.

      "Now they are brown," said the frog on her back.
      "Yes," said Truffle. "Like the rest of me. It goes very well together."`,
    scene: ["stables", "oak", "*frog", "well"],
  },
  {
    who: "cordelia",
    kind: "Swan",
    says: "Hoop, hoop!",
    loves: "words that float past",
    goodAt: "spelling in the water",
    friend: "flora",
    fact: "A swan has more bones in its neck than a giraffe has.",
    title: "Letters in the Water",
    story: `
      Cordelia throws letters into the moat, to see what will come of it.
      One morning an O came by, and then an H.
      "Ho," read Cordelia, and waited politely for more.
      An S came next, and got stuck behind a stone.
      Then came a P.

      "Hop!" she read, and gave a little hop.
      Just then the S came loose.
      "Shop?" said Cordelia. "Hops? Posh!"
      The four letters turned round and round in front of her, and they would not make up their minds.

      "Do go on," said Cordelia. "I have all day."`,
    scene: ["gatehouse", "poplar", "roses", "@leo"],
  },
  {
    who: "pony-cordelia",
    name: "Midnight",
    kind: "Pony",
    says: "Clip, clop! Hush!",
    loves: "the hour when nobody can see her",
    goodAt: "hide-and-seek after dark",
    friend: "pony-esme",
    fact: "Horses have bigger eyes than almost any other animal on land. They see very well at night.",
    title: "Midnight Holds Her Breath",
    story: `
      Midnight is as dark as the night. When she shuts her eyes, she is gone.
      They were playing hide-and-seek after supper.
      Moonbeam was found at once, because she shines.
      Honeycomb was found, and Russet, and Rosehip too.
      Nobody could find Midnight.
      They looked in the stables and behind the hedge.

      Midnight stood in the tallest grass, so that nobody saw her white socks, and held her breath.
      Then she heard Moonbeam say, "It is no fun without her."

      "Here I am," said Midnight.
      Four white socks came dancing out of the dark, all by themselves.`,
    scene: ["poplar", "*moon", "@pony-esme", "topiary"],
    night: true,
  },
  {
    who: "percy",
    kind: "Peacock",
    says: "Ahem, ahem!",
    loves: "a rhyme that comes by itself",
    goodAt: "waiting for the right word",
    friend: "stella",
    fact: "A peacock's train has about two hundred feathers. They fall out every summer and grow again.",
    title: "A Poem for a Pear",
    story: `
      "Ahem," said Percy.

      "I met a mouse who had a house, a little house of cheese.
      She ate the door, she ate the floor, and then she felt the breeze.

      I met a bear who had a pear, and would not eat it yet.
      He brushed its hair, he brought a chair, and called it Margaret.

      I met a goat who had a boat, and sailed it on the hay.
      I met a, met a, met a..."

      Percy stopped, and looked up and down.
      "You!" said Dimple. "You met me today!"
      "Thank you," said Percy, and bowed.`,
    scene: ["tower", "oak", "roses", "@dimple"],
  },
  {
    who: "pony-percy",
    name: "Honeycomb",
    kind: "Pony",
    says: "Clip, clop! Ahem!",
    loves: "poems with the right number of feet",
    goodAt: "keeping time",
    friend: "pony-pandora",
    fact: "We measure horses in hands. One hand is four inches, and that is about as wide as a grown-up's hand.",
    title: "A Poem Has Four Feet",
    story: `
      Percy makes up his best poems when he is riding.
      Honeycomb trots, clip, clop, clip, clop, and the words come along.
      Once he was stuck.
      "The moon is round, the moon is bright," said Percy. "The moon is, the moon is..."
      Honeycomb slowed down. She walked, and then she stood quite still.
      They stood there for a long time.

      Then an owl flew over, without a sound.
      "The moon is walking home tonight," said Percy.
      Clip, clop, clip, clop.
      "I don't know how you do it," said Percy.
      "I only wait," said Honeycomb.`,
    scene: ["poplar", "oak", "@percy", "roses"],
  },
  {
    who: "walter",
    kind: "Wolf",
    says: "Ah-woo!",
    loves: "a story with a door in it",
    goodAt: "endings",
    friend: "pandora",
    fact: "Wolves howl to find each other. Every wolf has a voice of its own.",
    title: "The Wolf in the Story",
    story: `
      Walter was telling a story. "Once upon a time there was a wolf," he said.
      "Was he a bad one?" asked Toasty.
      "In most books he is," said Walter. "But this one only knocked on a door.
      Inside sat three pigs, and they were afraid.
      They asked him what he wanted, and he said that he could not find his glasses.
      He thought that this was the library."

      "And then?" asked Toasty.
      "They read to him until he found them," said Walter.
      "Where were they?"
      "On his nose," said Walter, and pushed them up.`,
    scene: ["library", "oak", "@toasty", "books"],
  },
  {
    who: "pony-walter",
    name: "Russet",
    kind: "Pony",
    says: "Clip, clop! And then?",
    loves: "long rides with long stories",
    goodAt: "listening with both ears",
    friend: "conker",
    fact: "You can see from a horse's ears what it is listening to. Each of them can turn on its own.",
    title: "One Ear Back",
    story: `
      When Walter rides, he tells Russet a story.
      She keeps one ear in front, for the road, and one ear back, for Walter.
      When it gets exciting, she walks more slowly, so that it lasts.
      When it gets sad, she gives him a little bump.

      One day they were home already, and the story was not finished.
      The wolf was still standing outside the door, and it was snowing.
      Russet looked at her warm stable.
      Then she turned round, and went past it once more.
      "Knock, knock," she said.`,
    scene: ["stables", "oak", "@walter", "hay"],
  },
  {
    who: "pandora",
    kind: "Panda",
    says: "Shh, shh!",
    loves: "the smell of an old book",
    goodAt: "finding the page you want",
    friend: "walter",
    fact: "A panda eats bamboo for more than ten hours a day.",
    title: "How This Book Began",
    story: `
      Pandora had put all her books in order, from A to Z.
      Then she sat down with some tea.
      She knew stories about kings, and stories about the sea.
      But there was none about Pebble, or about the snail on the new road.

      So she took a pencil from behind her ear and went to see them.
      She asked everybody the same three things.
      What do you say? What do you love? What are you good at?
      Then she sat with them until something happened.

      It took her a year and nineteen pencils.
      And here it is.`,
    scene: ["library", "oak", "books", "@pebble", "*pen"],
  },
  {
    who: "pony-pandora",
    name: "Rosehip",
    kind: "Pony",
    says: "Clip, clop! Shh!",
    loves: "carrying books, but not the sad ones",
    goodAt: "turning pages with her lips",
    friend: "pony-percy",
    fact: "When two horses meet, they breathe softly into each other's noses. That is how they say hello.",
    title: "The Library Comes to You",
    story: `
      On Thursdays the library goes for a walk.
      Rosehip carries two baskets full of books, one on the left and one on the right.
      The thick ones have to be shared out well, or she goes in circles.

      "Do you have something about apples?" asked Bramley.
      "Something with ghosts," said Cinder, "but nice ones."
      At the stream an old toad wanted a book without any words.
      Rosehip thought about it.
      She gave him the empty one, the one for drawing in.

      A week later he gave it back. It was not empty anymore.
      They had to read it twice.`,
    scene: ["stables", "poplar", "books", "@pandora"],
  },
  {
    who: "pony-esme",
    name: "Moonbeam",
    kind: "Pony",
    says: "Clip, clop! Wheee!",
    loves: "bubbles that land on her back",
    goodAt: "galloping without a sound",
    friend: "pony-cordelia",
    fact: "A foal is born with very long legs. They are nearly as long as its mother's.",
    title: "The Rider Who Weighed Nothing",
    story: `
      A dragon is heavy, even a friendly one.
      But one day Moonbeam had a rider who weighed nothing at all.
      It was one of Esme's bubbles, the biggest she had ever made.

      Moonbeam walked as if she were carrying an egg.
      She stepped over the twigs. She asked the wind to wait.
      All the way round the castle they went, and in the bubble the towers stood on their heads.

      At the stable door the bubble gave a small sigh, and then it was gone.
      There was one drop on her saddle.
      Moonbeam did not shake it off.`,
    scene: ["den", "tower", "@esme", "bubbleHoop"],
  },
  {
    who: "pony-domino",
    kind: "Pony",
    says: "Clip, clop! Hello, Milo!",
    loves: "Milo, and apples cut in half",
    goodAt: "one long floating jump",
    friend: "shimmer",
    fact: "With an eye on each side of its head, a horse can see nearly all the way round.",
    title: "Five Short Rides",
    story: `
      At the end of every ride Domino gets an apple.
      One morning she took three steps, and then she stood still.
      "The end," said Domino.
      Milo laughed and gave her an apple.
      She took three more steps. "The end," she said.
      At the gate they had been on five rides, and there was one apple left.

      "And now?" asked Milo.
      Domino looked at the apple. Then she looked at the long green meadow, and at the sea behind it.
      "Now a very long one," she said.

      The stars were out when they came home.
      Milo cut the apple in half.`,
    scene: ["stables", "appleTree", "@milo", "*apple"],
  },
]);
