import { chapter } from "../types";

export const SAVANNA = chapter("savanna", [
  {
    who: "ellie",
    kind: "Elephant",
    says: "Toot, toot!",
    loves: "mud, and a clean straw hat",
    goodAt: "watering flowers with her nose",
    friend: "mimi",
    fact: "There is not one bone in an elephant's trunk. It is all muscles, many more of them than you have in your whole body.",
    title: "Where Is Mimi?",
    story: `
      Mimi the mouse came to tea, and Ellie did not dare to move.
      A mouse is very small, and an elephant has very big feet.
      "Are you under my left foot?" asked Ellie.
      "No," said Mimi.
      "Are you under my right foot?"
      "No."
      "Then where are you?"
      "On your hat," said Mimi. "I can see the whole savanna from here."

      Ellie breathed out, all the way down her trunk.
      Then they had tea.
      Mimi drank hers out of a thimble, and Ellie drank hers out of the pond.`,
    scene: ["acacia", "baobab", "mudPool", "@mimi", "*cup"],
  },
  {
    who: "peanut",
    kind: "Calf",
    says: "Toot-toot-toot!",
    loves: "being up high",
    goodAt: "getting down again",
    friend: "zig",
    fact: "A baby elephant sucks its trunk, just as some babies suck their thumbs.",
    title: "The Biggest Elephant in the World",
    story: `
      Everybody says that Peanut is small.
      So he climbed to the top of Table Rock and looked down.
      Mother was as small as a bean, and Gigi was as thin as a straw.
      "Hello, little ones!" called Peanut.
      He was the biggest elephant in the world.

      It was grand up there, but there was nobody to lean on.
      So he came down again, and with every step the others grew.
      At the bottom Mother was just the right size.`,
    scene: ["baobab", "acacia", "rocks", "@ellie"],
  },
  {
    who: "biscuit",
    kind: "Calf",
    says: "Boom-toot!",
    loves: "drums you can stand on",
    goodAt: "stamping in time",
    friend: "rowan",
    fact: "Elephants talk in rumbles that are too deep for us to hear. Other elephants hear them from miles away.",
    title: "The Sky Joins In",
    story: `
      Boom, went Biscuit on the big drum.
      Boom, went something far away.
      Biscuit stopped and listened. Then she tried again. Boom!
      Boom, said the sky, a little nearer.

      They played together for a long time, first Biscuit and then the thunder.
      When the sky came very near, Ellie called her into the hut.
      The rain played on the roof, and on all the drums at once.
      "Now we are a band!" said Biscuit, and danced until bedtime.`,
    scene: ["hut", "*rain", "drum", "bush"],
  },
  {
    who: "tumble",
    kind: "Calf",
    says: "Toot-oops!",
    loves: "getting up again",
    goodAt: "falling into soft things",
    friend: "drip",
    fact: "An elephant can swim. It holds its trunk up out of the water and breathes through it.",
    title: "Five Stones and a Splash",
    story: `
      Tumble stepped on the first stone in the watering hole, and fell in.
      He got as far as the second stone, and fell in.
      He got as far as the third, and the fourth. Splash! Splash!

      On the fifth stone he stood quite still.
      He did not fall to the left. He did not fall to the right.
      "I can do it!" said Tumble.
      It was nice up there, and dry, and a little boring.
      So he jumped.`,
    scene: ["palm", "acacia", "mudPool", "tallGrass"],
  },
  {
    who: "popcorn",
    kind: "Calf",
    says: "Toot-pop!",
    loves: "looking over the grass",
    goodAt: "talking while jumping",
    friend: "pop",
    fact: "A baby elephant can stand up within an hour or two of being born.",
    title: "Three Jumps",
    story: `
      In the tall grass you can see nothing but grass, so Popcorn jumped.
      Pop! There was a tree. Pop! There was Gigi.
      "What are you doing?" asked Gigi.

      "I am," said Popcorn, and was gone.
      "Looking," he said, when he came up again.
      "For you!"
      Gigi put her long neck down into the grass until they were nose to nose.
      "Then you can stop jumping," she said.
      "No," said Popcorn. Pop! "I like it."`,
    scene: ["acacia", "baobab", "tallGrass", "@gigi"],
  },
  {
    who: "button",
    kind: "Calf",
    says: "Toot. Yawn.",
    loves: "the shady side of the hut",
    goodAt: "staying asleep",
    friend: "toffee",
    fact: "Wild elephants sleep for only about two hours a day, and often standing up.",
    title: "Nothing Happened Today",
    story: `
      Button lay down behind the hut and fell asleep.
      A butterfly sat down on his ear and folded its wings.
      Two birds built half a nest on his back.
      The sun came round the corner, so Hugo stood in front of it for an hour.
      The birds saw that this was no tree, and carried the nest away again.

      Then Button woke up.
      "Did I miss anything?" he asked.
      "No," they all said. "Nothing at all."`,
    scene: ["baobab", "hut", "*butterfly", "@hugo"],
  },
  {
    who: "gigi",
    kind: "Giraffe",
    says: "Hum, hum!",
    loves: "acacia leaves, one at a time",
    goodAt: "telling who is tallest",
    friend: "benny",
    fact: "A giraffe has seven bones in its long neck. You have seven in yours.",
    title: "A Cold in a Long Neck",
    story: `
      Gigi had a cold in her neck, and that is a lot of neck.
      Ellie brought her a scarf. It went round once, at the very bottom.
      Zara brought a striped one. Hugo brought one that was a little wet.
      Mika brought one that was really a sock.
      They tied them on, one above the other, all the way up to her ears.

      "How do you feel?" they asked.
      "Like a rainbow," said Gigi, and hummed.

      The next day Benny came to visit.
      He looked at all those scarves, from the lowest to the highest.
      Then he coughed.`,
    scene: ["acacia", "baobab", "@zara", "@benny"],
  },
  {
    who: "hugo",
    kind: "Hippo",
    says: "Splish, splosh!",
    loves: "melons, five to a tray",
    goodAt: "filling a pool",
    friend: "winnie",
    fact: "Hippos do not really swim. They walk along the bottom of the river.",
    title: "The Pool with Ears",
    story: `
      Hugo climbed into the little pool, and the water climbed out.
      A bird came by to have a drink.
      It looked at the pool, which was full of hippo.
      "Excuse me," said the bird.

      So Hugo climbed out again.
      Water ran down his ears, and there was a little lake in the lily on his head.
      The bird sat down on his nose and drank from it.
      "Thank you," it said. "This is the best pool in the savanna.
      It even comes to you if you ask."`,
    scene: ["palm", "acacia", "mudPool", "flower"],
  },
  {
    who: "zara",
    kind: "Zebra",
    says: "Clip, clop!",
    loves: "a good question",
    goodAt: "reading footprints",
    friend: "tabitha",
    fact: "No two zebras in the world have the same stripes.",
    title: "Black or White?",
    story: `
      "Is Zara white with black stripes," asked Mika, "or black with white stripes?"
      "White with black," said Gigi, who could see her from above.
      "Black with white," said Hugo, who could see her from below.

      Mika counted the stripes, and there were just as many of each.
      Ellie blew water at them, and nothing came off.
      They talked about it until the sun went down.
      Then they had the idea of asking Zara.

      "Me?" said Zara, and put her bow straight. "I am pink."`,
    scene: ["acacia", "termites", "@gigi", "@hugo"],
  },
  {
    who: "mika",
    kind: "Meerkat",
    says: "Peep, peep!",
    loves: "standing on top of something",
    goodAt: "spotting a ball, a cube or a cone from far away",
    friend: "yasmin",
    fact: "While the other meerkats dig for food, one of them stands guard. They take turns.",
    title: "Mika's Long Journey",
    story: `
      One morning Mika looked through her binoculars, and everybody was far, far away.
      Ellie was only a dot.
      "Wait for me!" called Mika.
      She packed a sandwich, and set out on a long, long journey.
      After two steps she bumped into Ellie's knee.

      "You are holding them backward," said Ellie, and turned the binoculars for her.
      Mika looked again. Now there was nothing in the world but knee.
      "I liked you better as a dot," she said.
      But she gave Ellie half of the sandwich.`,
    scene: ["acacia", "baobab", "termites", "@ellie"],
  },
]);
