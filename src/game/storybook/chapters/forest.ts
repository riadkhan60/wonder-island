import { chapter } from "../types";

export const FOREST = chapter("forest", [
  {
    who: "milo",
    kind: "Bunny",
    says: "Hop, hop, hello!",
    loves: "carrot cake, and paths he has not hopped down yet",
    goodAt: "hopping, and making friends",
    friend: "olive",
    fact: "A happy rabbit jumps up, twists in the air and kicks out its feet. That jump is called a binky.",
    title: "The Map with Nothing on It",
    story: `
      One morning Milo drew a map.
      He drew his little round house and the garden gate.
      Then he had to stop, because that was all he knew.

      So he took one hop past the gate, and drew a flower.
      He took ten hops more, and drew a pond with a duck on it.
      "Quack!" said the duck. "Come and have breakfast!"

      By bedtime there was a pond on the map, and a bridge, a duck, an owl and a bear.
      The rest of the paper was still white.
      "Good," said Milo. "That part is for tomorrow."`,
    scene: ["house", "cloudTree", "@dottie", "stump", "flower"],
  },
  {
    who: "olive",
    kind: "Owl",
    says: "Hoo-hoo!",
    loves: "rainbow berries, one of every color",
    goodAt: "putting things where they belong",
    friend: "milo",
    fact: "An owl cannot move its eyes. It turns its whole head instead, almost all the way round.",
    title: "Red, Blue and Both",
    story: `
      Olive had a red basket, a blue basket and a yellow basket.
      Every evening she put her berries to bed, each with its own color.

      One evening there was a berry left over.
      It was red on one side and blue on the other.
      "Hoo-hoo," said Olive. "And where do you belong?"
      She turned the berry round. She turned her head round. The berry was still both.

      So Olive ate it, slowly, first the red side and then the blue.
      "Some berries," she said, "belong in an owl."`,
    scene: ["roundTree", "pine", "stump", "bush", "toadstool"],
  },
  {
    who: "dottie",
    kind: "Duck",
    says: "Quack!",
    loves: "a calm pond and a full nest",
    goodAt: "counting to three, all day long",
    friend: "penny",
    fact: "A duck puts oil on its feathers with its beak. Water rolls right off, and the duck stays dry.",
    title: "One, Two, Three",
    story: `
      Dottie counts her ducklings at breakfast.
      One, two, three.
      She counts them on the path, on the pond and under the bridge.
      One, two, three.

      One day she counted four.
      She counted again, and it was still four.
      The last one had fluff on its head and very long ears.
      "Quack," it said, not very well.

      Dottie said nothing at all.
      She fed all four of them and tucked all four of them in.
      In the morning there were three again, and a thank-you carrot.`,
    scene: ["house", "@puddle", "@milo", "@pip", "@pop"],
  },
  {
    who: "pip",
    kind: "Duckling",
    says: "Peep!",
    loves: "flowers that are taller than he is",
    goodAt: "listening to flowers",
    friend: "pippin",
    fact: "Ducklings can swim when they are only one day old.",
    title: "Pip Talks to a Flower",
    story: `
      Pip found a flower that was just as yellow as he was.
      "Hello," said Pip. The flower nodded.
      "Are you a duckling too?" The flower nodded.
      "Do you want to come for a swim?"
      The wind stopped, and the flower stood quite still.

      So Pip went to the pond without it.
      He filled his beak with water, and brought the pond to the flower.`,
    scene: ["roundTree", "bush", "castle/flower", "flower"],
  },
  {
    who: "pop",
    kind: "Duckling",
    says: "Pip-pop!",
    loves: "the bounciest mushroom in the north woods",
    goodAt: "landing on her bottom",
    friend: "popcorn",
    fact: "Ducklings peep to each other while they are still in their eggs, so that they all hatch together.",
    title: "Boing!",
    story: `
      Boing! went Pop on the red mushroom.
      Boing! She could see over the bushes.
      Boing! She could see over the bridge.
      Boing! She could see her mother with a towel, looking for somebody who was late for her bath.

      Pop sat very still and thought about it.
      Then she did one more boing, the biggest of all, right into Dottie's wings.`,
    scene: ["pine", "cloudTree", "mushroom", "@dottie", "toadstool"],
  },
  {
    who: "puddle",
    kind: "Duckling",
    says: "Plip!",
    loves: "puddles, of course",
    goodAt: "getting wet twice in one day",
    friend: "splash",
    fact: "A duck can sleep with one eye open, to watch over its friends.",
    title: "Who Spilled That?",
    story: `
      Puddle was named after what he liked best.
      He had splashed in little puddles and in middle-sized puddles.
      One day Dottie took him all the way to the beach, and there was the sea.

      Puddle looked at it for a long time.
      "Who spilled that?" he said.
      Nobody knew.
      So he put in one foot, and then the other, and helped to use it up until supper.`,
    scene: ["beach/bentPalm", "rock", "beach/sandcastle", "reeds"],
  },
  {
    who: "bruno",
    kind: "Bear",
    says: "Hello, little friend!",
    loves: "honey toast, and a good long hug",
    goodAt: "carrying anybody who is tired",
    friend: "barnaby",
    fact: "A bear can smell its lunch from more than a mile away.",
    title: "The Very Small Button",
    story: `
      Bruno had very big paws, and his nightshirt had a very small button.
      Every night he tried to close it.
      He tried with one paw, with two paws and with his nose.

      "I can do it," said a small voice.
      It was Puddle, who should have been in bed.
      He took the button in his beak and pushed. Click!

      Bruno carried him home on his shoulders, as high as the trees.
      "Same time tomorrow?" asked Bruno.
      "Same time tomorrow," said Puddle.`,
    scene: ["roundTree", "pine", "@puddle", "stump", "*moon"],
    night: true,
  },
]);
