import { chapter } from "../types";

export const GARDEN = chapter("garden", [
  {
    who: "lacey",
    kind: "Ladybird",
    says: "Flitter, flutter!",
    loves: "clean spots",
    goodAt: "counting children by their dots",
    friend: "daphne",
    fact: "A ladybird's red coat is a warning. It tells the birds that ladybirds taste horrible.",
    title: "Twenty-Three Spots",
    story: `
      Lacey's five children have four spots each, and that makes twenty.
      In the evening she counts the spots, and not the children.
      Children run around, but spots stay where they are.

      One evening there were twenty-three.
      Lacey took a drop of dew and a soft leaf.
      The first spot came off. It was jam.
      The second one came off as well. It was paint, from Bert's house.

      The third spot was a very small beetle.
      He had only wanted to know what it is like to go to bed in a leaf house.
      "There is plenty of room," said Lacey.`,
    scene: ["leafHouse", "tulip", "@fleck", "@smudge", "@polka"],
  },
  {
    who: "fleck",
    kind: "Buglet",
    says: "Flit-flit-whee!",
    loves: "the spout of Milo's teapot",
    goodAt: "dropping in for breakfast",
    friend: "shrimp",
    fact: "A brand-new ladybird is yellow all over. Its spots come out a few hours later.",
    title: "Breakfast at the End of the Slide",
    story: `
      In Dewdrop Garden Milo lives in a teapot, and its spout is the longest slide there is.
      Fleck climbed to the top and let go.
      It was dark and round and very fast. Wheee!

      He landed on Milo's kitchen table, between the toast and the jam.
      "Good morning," said Milo.
      "Is this the end of the slide?" asked Fleck.
      Milo moved the jam.
      Then he put a cushion there.
      "It is now," he said.`,
    scene: ["teapot", "grass", "@milo", "daisy"],
  },
  {
    who: "freckle",
    kind: "Buglet",
    says: "Flit-flit-hello!",
    loves: "looking out to sea",
    goodAt: "being a dot",
    friend: "dapple",
    fact: "You cannot tell how old a ladybird is from its spots. It has the same number all its life.",
    title: "A Dot on the Sea",
    story: `
      Far out on the sea there was a small dot.
      "Somebody has lost a spot," said Freckle, and waited for it.
      The dot grew, and got a sail. It got two long ears.

      "Hello!" said Milo, and climbed out of his boat.
      "You were a dot!" said Freckle.
      "Everybody is a dot from far away," said Milo. "You too."
      Freckle looked down at her red back and all her spots.
      "I am one from nearby as well," she said proudly.`,
    scene: ["bluebell", "tulip", "@milo", "*boat"],
  },
  {
    who: "smudge",
    kind: "Buglet",
    says: "Flit-flit-oops!",
    loves: "mud, jam and paint, in that order",
    goodAt: "making things look different",
    friend: "inky",
    fact: "A ladybird's red back is only a lid. Its real wings are folded up under it.",
    title: "Not Me",
    story: `
      There were six muddy footprints on the white toadstool.
      "Who did that?" asked Lacey.
      "Not me," said Smudge, and put his feet behind his back.
      But a buglet has six feet, so he fell over.

      He got a cloth and wiped, and he wiped with all his might.
      Now there was one big brown swirl.
      Just then Bert came along, and took off his beret.
      "How beautiful," he said. "Who did that?"
      "Me!" said Smudge. "And the footprints too."`,
    scene: ["grass", "tulip", "apple", "@bert"],
  },
  {
    who: "pippin",
    kind: "Buglet",
    says: "Flit-flit-over there!",
    loves: "the far side of the pond",
    goodAt: "swapping places",
    friend: "pip",
    fact: "In winter ladybirds sleep close together, hundreds of them in one crack.",
    title: "The Other Side of the Pond",
    story: `
      Pippin wanted to know what it is like on the other side of the pond.
      So he hopped over, from one lily pad to the next.
      There sat Pip, on a visit, and looked across.
      "I was wondering what it is like over there," said Pip.
      "Nice," said Pippin. "And here?"
      "Nice too," said Pip.

      So they swapped, and Pip went over.
      Then each of them sat down and looked across.
      It looked even nicer now. There was somebody waving.`,
    scene: ["reed", "tulip", "lilyPad", "@pip"],
  },
  {
    who: "polka",
    kind: "Buglet",
    says: "Flit-flit-hop!",
    loves: "one, two, three and hop",
    goodAt: "not walking",
    friend: "twirl",
    fact: "A ladybird can eat fifty aphids in a day. Gardeners are very pleased about that.",
    title: "Polka Fetches the Flour",
    story: `
      Polka cannot walk. She has tried.
      It always turns into one, two, three, hop.

      Barnaby sent her to fetch a bag of flour.
      One, two, three, hop, she went, round the flowerpots and back.
      At home the bag was nearly empty.
      Behind her a white pattern ran all over the garden, three dots and a gap, three dots and a gap.
      "Somebody has been dancing here," said Barnaby.
      So the cake was a small one. But the garden looked wonderful.`,
    scene: ["potHouse", "daisy", "@barnaby", "clover"],
  },
  {
    who: "darcy",
    kind: "Dragonfly",
    says: "Whirry, whirry!",
    loves: "the pitter-pat before a race",
    goodAt: "flying round corners, both ways",
    friend: "freddie",
    fact: "A dragonfly can fly forward, backward and sideways, and it can stand still in the air.",
    title: "The Backward Race",
    story: `
      Dragonflies can fly backward, so Darcy tried a whole race like that.
      She began with the cheering. Everybody clapped.
      Then she flew through the finish, tail first.
      She flew the third lap, and the second, and the first.
      Glint and Twizzle came toward her and looked puzzled.

      At the end she stood at the start.
      Her goggles were on straight, and her heart was going pitter-pat, as it always does before a race.

      "That is the best part," said Darcy.
      "And this time I have kept it for last."`,
    scene: ["reed", "tulip", "lilyPad", "@glint", "@twizzle"],
  },
  {
    who: "shimmer",
    kind: "Dragonfly",
    says: "Hop on!",
    loves: "the weight of somebody asleep",
    goodAt: "flying without a bump",
    friend: "pony-domino",
    fact: "Long before the dinosaurs there were dragonflies as big as pigeons.",
    title: "Are We There?",
    story: `
      Milo fell asleep on Shimmer's back, high above the pond.
      She could have landed. But a landing always has a little bump in it.
      So Shimmer flew on, as slowly as she could.

      She flew round the pond, and round the big watering can.
      She flew under the silk bridge, where the dew was just being hung up.
      She flew past the leaf house, and five buglets were snoring in it.
      The sky turned black, and then gray, and then pink.

      "Are we there?" asked Milo, and yawned.
      "Nearly," said Shimmer.`,
    scene: ["bluebell", "*moon", "@milo", "reed"],
    night: true,
  },
  {
    who: "glint",
    kind: "Damselfly",
    says: "Zip! Did you see that?",
    loves: "a sunny wall",
    goodAt: "chasing what he makes himself",
    friend: "twizzle",
    fact: "When a damselfly sits down, it folds its wings. A dragonfly leaves its wings open.",
    title: "The Light on the Wall",
    story: `
      A small light was dancing on the flowerpot, and Glint wanted to catch it.
      When he flew up, it went up. When he flew down, it went down.
      When he sat still, it sat still, and trembled a little.
      They played all day.

      Then the sun went down, and the light was gone.
      Glint looked behind the pot. He looked inside it.
      It was very empty without his friend.

      "I am not the same one," said somebody behind him, "but I can dance too."
      It was Ember, and she was glowing.`,
    scene: ["potHouse", "tulip", "@ember", "clover"],
  },
  {
    who: "twizzle",
    kind: "Damselfly",
    says: "Zip! Zap! Whoa!",
    loves: "loops",
    goodAt: "calming down a garden",
    friend: "glint",
    fact: "A damselfly has its eyes far apart, one on each side of its head. Each eye is made of thousands of tiny ones.",
    title: "Ten Loops",
    story: `
      Twizzle flew ten loops, one after another.
      Then she stopped, but the garden went on.
      The toadstools went round. The big watering can went round, and that is as big as a house.

      "Please stop," said Twizzle. "You will all get dizzy."
      "Nobody is moving," said Glint.
      "You are," said Twizzle. "And there are three of you."

      She sat down on a daisy and held on to it with all six feet.
      Slowly the garden came to a stop.
      "There, there," said Twizzle, and patted the daisy. "It is all over now."`,
    scene: ["wateringCan", "grass", "@glint", "daisy"],
  },
  {
    who: "sunbeam",
    kind: "Damselfly",
    says: "Zip! May I sit here?",
    loves: "the flower on Fern's head",
    goodAt: "remembering how it was",
    friend: "fern",
    fact: "Young damselflies live under water. One day they climb up a stalk, and there they get their wings.",
    title: "We Used to Be Neighbors",
    story: `
      Fern came to visit, and Sunbeam sat on the flower on her head.
      "When I was small, I lived in a pond," said Fern. "I had a tail."
      "I lived in a pond too," said Sunbeam. "I had no wings."

      "Was there a round stone in your pond?" asked Fern.
      "Yes," said Sunbeam. "And a tadpole who always swam right through my nap."
      "In my pond there was somebody thin and brown," said Fern. "She always said, do you mind?"

      They looked at each other very closely.
      "Do you mind?" said Sunbeam softly.
      "It was you!" said Fern.`,
    scene: ["reed", "bluebell", "@fern", "lilyPad"],
  },
  {
    who: "anton",
    kind: "Ant",
    says: "Tip, tap, tip, tap!",
    loves: "straight rows",
    goodAt: "watering, and walking round things",
    friend: "sprout",
    fact: "An ant can lift things that are many times heavier than it is. It is as if you carried a car.",
    title: "A Row of One",
    story: `
      Anton plants his seeds in rows, four rows of five.
      One seed rolled away and came up on the path.
      "You are not in a row," said Anton.
      He wanted to move it, but it was so small.
      "Grow a little first," he said, and walked round it.

      It grew higher than Anton, and higher than the flowerpots.
      In August it was a sunflower, and at noon all four rows lay in its shade.

      Anton sat down under it and fanned himself with his hat.
      "You are in a row," he said. "It is one row of one."`,
    scene: ["potHouse", "grass", "clover", "*sunflower"],
  },
  {
    who: "ember",
    kind: "Firefly",
    says: "Glimmer, glow!",
    loves: "being asked to come along",
    goodAt: "reading in bed without a lamp",
    friend: "wilf",
    fact: "A firefly's light is cold. It shines, but it does not get hot.",
    title: "What Is the Dark Like?",
    story: `
      "What is the dark like?" asked Ember. "I have never seen it."
      "I can show you," said Wilf. "I know the darkest place there is."
      And he took her down into his tunnel.

      "Here it is," said Wilf.
      Ember looked round. "But it is quite light here," she said.
      They hurried round the next corner. It was light there too.
      "It always goes away when I come," said Ember. "Is it afraid of me?"

      "No," said Wilf, and thought about it.
      "I think it is only making room for you."`,
    scene: ["grass", "bluebell", "@wilf", "clover"],
    night: true,
  },
  {
    who: "bert",
    kind: "Beetle",
    says: "Trundle, trundle!",
    loves: "paint under his fingernails",
    goodAt: "painting wings",
    friend: "annie",
    fact: "We know more kinds of beetles than of any other animal.",
    title: "The Butterfly That Stayed",
    story: `
      Bert paints paper butterflies.
      As soon as both wings are the same, they flap, and off they go.
      Every time Bert is a little sad.

      One evening a drop of red fell on a left wing, all by itself.
      The butterfly flapped.
      It flew round Bert in a circle, and then in another circle.
      That is how you fly with one red dot too many.
      Then it sat down on his beret.

      "Shall I paint you the other dot?" Bert asks it every morning.
      Then it folds its wings and stays where it is.`,
    scene: ["potHouse", "*butterfly", "daisy", "clover"],
  },
  {
    who: "barnaby",
    kind: "Bee",
    says: "Bumble, bumble!",
    loves: "honey in everything",
    goodAt: "cutting a cake into four",
    friend: "bruno",
    fact: "When a bee has found good flowers, it goes home and dances. The dance tells the others where the flowers are.",
    title: "Barnaby's Petal Cake",
    story: `
      Take a bowl. Take two cups of dew and one of honey.
      Stir to the left until you are dizzy.
      Stir to the right until you are not.
      Now add sugar petals, pink ones for the top and blue ones for luck.

      Put it in the sun until it smells good.
      Do not lift the lid.
      Do not lift the lid.
      Who lifted the lid? Never mind.

      Cut it into four.
      One piece is for you, one is for a friend, and one is for whoever comes along.
      The last one is for tomorrow.
      There is never a last one.`,
    scene: ["leafHouse", "tulip", "cakeTable", "@bruno"],
  },
  {
    who: "griff",
    kind: "Grasshopper",
    says: "Chirp-a-chirp!",
    loves: "the beat that is not there",
    goodAt: "leaving a gap",
    friend: "nina",
    fact: "A grasshopper has its ears on its tummy.",
    title: "Tap, Tap, Tap, and Nothing",
    story: `
      Tap, tap, tap, went Griff on his leaf drum, and then nothing.
      "You forgot one," said Fleck.
      "No," said Griff. "That was a rest. It belongs to the tune."
      "What is in it?" asked Fleck.
      "Listen," said Griff.

      Tap, tap, tap. A drop fell from a leaf.
      Tap, tap, tap. Far away somebody sneezed.
      Tap, tap, tap.
      "Now there was nothing in it," whispered Fleck.
      "Oh yes, there was," said Griff. "That was you, listening."`,
    scene: ["bluebell", "grass", "drum", "@fleck"],
  },
]);
