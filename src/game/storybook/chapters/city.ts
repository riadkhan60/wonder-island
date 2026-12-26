import { chapter } from "../types";

export const CITY = chapter("city", [
  {
    who: "kora",
    kind: "Koala",
    says: "Cuddle, cuddle!",
    loves: "being hugged from all sides",
    goodAt: "testing inventions",
    friend: "ruby",
    fact: "A koala sleeps for about twenty hours a day.",
    title: "The Cuddle Machine",
    story: `
      The joeys had built a machine for Kora's birthday.
      It had five wheels, a hot-water bottle and two big gloves full of wool.
      "It is a cuddle machine," said Widget. "Now you can take a rest."

      They switched it on.
      It put both gloves round Kora, and went pfff.
      It was very warm and very soft.
      "And?" they asked.
      "It is a good first try," said Kora. "There is only one thing missing."
      "What is it?"
      "Come a little closer," said Kora, "and I will show you."
      Then she put her arms round all five of them.`,
    scene: ["house", "tree", "@widget", "@gizmo", "@rivet"],
  },
  {
    who: "widget",
    kind: "Joey",
    says: "Cuddle-click!",
    loves: "a spring with a bell on the end",
    goodAt: "building first and asking later",
    friend: "lamb-blue-2",
    fact: "Koalas have fingerprints. They look almost exactly like ours.",
    title: "What Is It For?",
    story: `
      Widget had built something with a wheel, a spring and a bell.
      "What is it for?" asked Ada.
      "I don't know yet," said Widget. "We are asking everybody."

      It could not peel an apple. It could not carry a letter.
      In the glass garden Widget put it down.
      A small bird hopped onto the wheel, and it turned.
      Boing, went the spring. Ding, went the bell.
      The bird did it again, and again.
      "Oh," said Widget. "It is for that."`,
    scene: ["tree", "poplar", "cog", "@ada"],
  },
  {
    who: "gadget",
    kind: "Joey",
    says: "Cuddle-beep!",
    loves: "buttons",
    goodAt: "pressing them once more, to be sure",
    friend: "scoot",
    fact: "A koala has two thumbs on each hand. It can hold on very tight.",
    title: "The Button in the Hangar",
    story: `
      Gadget found a button on the hangar wall.
      It was round and yellow, so she pressed it.
      Nothing happened.
      She pressed it again, a little longer. She pressed it with her nose.
      She pressed it all afternoon, and nothing ever happened.

      On the other side of the city Gordon went to his front door for the twentieth time.
      He looked to the left, and he looked to the right.
      "How strange," said Gordon. "There is nobody here again."`,
    scene: ["hangar", "tree", "racer", "lantern"],
  },
  {
    who: "gizmo",
    kind: "Joey",
    says: "Cuddle-whirr!",
    loves: "the big gear in the park",
    goodAt: "walking without getting anywhere",
    friend: "whizz",
    fact: "Koalas eat hardly anything but eucalyptus leaves. That is why they smell a little like cough drops.",
    title: "The Way to the Ice Cream",
    story: `
      The big gear in the park turns slowly, and Gizmo was walking on it.
      "Where are you going?" asked Jett.
      "To get an ice cream," said Gizmo.
      "It is only over there," said Jett.
      "I know," said Gizmo. "I have been going there since lunch."

      He walked, and the gear turned, and they were both very good at it.
      Jett watched for a while.
      "Try standing still," she said.
      Gizmo stood still, and the ice cream came round to him.`,
    scene: ["poplar", "tree", "cog", "@jett"],
  },
  {
    who: "sprocket",
    kind: "Joey",
    says: "Cuddle-tick!",
    loves: "taking clocks apart",
    goodAt: "putting most of them back together",
    friend: "birch",
    fact: "A koala is not a bear. It is a cousin of the wombat, and it carries its baby in a pouch.",
    title: "A Cup Full of Screws",
    story: `
      Sprocket took the alarm clock apart and put it together again.
      One screw was left over. The clock went tick, tock.
      So he did it once more.
      Now there were two screws and a small wheel. Tick, tock.
      The third time there was a whole cup full.

      "If I go on like this," Sprocket told Ada, "I will have a clock with nothing in it at all."
      "There is such a thing," said Ada. "It is called a sundial."`,
    scene: ["workshop", "tree", "@ada", "coil"],
  },
  {
    who: "rivet",
    kind: "Joey",
    says: "Cuddle-clink!",
    loves: "good company",
    goodAt: "bowing",
    friend: "tinsel",
    fact: "When a baby koala is too big for the pouch, it rides on its mother's back for months.",
    title: "The Party in the Tower",
    story: `
      In the Tower of Mirrors Rivet met seven others.
      "How do you do?" he said, and bowed. They all bowed.
      Rivet had a cookie with him. So had everybody else.
      He broke it in two and held out one half, and they all held out one half.
      But nobody wanted to be first.
      So Rivet ate both halves, and then they were all full.

      "Where have you been?" asked Kora.
      "At a party," said Rivet. "Everybody there was so good-looking."`,
    scene: ["tower", "tree", "lantern", "@kora"],
  },
  {
    who: "jett",
    kind: "Lynx",
    says: "Mrrow, mrrow!",
    loves: "a racer in tune",
    goodAt: "hearing what is wrong with an engine",
    friend: "cosmo",
    fact: "A lynx has such big furry paws that it can walk on deep snow, as if it had snowshoes on.",
    title: "The Second Voice",
    story: `
      Jett's racer hums when it floats.
      One morning it hummed differently. There was a second note in it, a little higher.
      Jett opened the lid on the left. Everything was as it should be.
      She opened the lid on the right, and she tightened a screw that was tight already.

      Then she lay down on her back and looked underneath.
      There sat Barnaby, humming along.
      "I do like your song," said Barnaby.

      Now he comes on Fridays.
      People open their windows when those two go by.`,
    scene: ["hangar", "tree", "racer", "@barnaby"],
  },
  {
    who: "ada",
    kind: "Crow",
    says: "Caw, caw!",
    loves: "things that nearly work",
    goodAt: "starting again",
    friend: "hazel",
    fact: "Crows make tools. Some of them bend a wire into a hook and fish out their food with it.",
    title: "Prototype Number Four",
    story: `
      Ada wanted to build an alarm clock that wakes you up nicely.
      Prototype number one sang. That was too loud.
      Prototype number two tickled. That was too tickly.
      Prototype number three had a watering can. Nobody wants to talk about it.

      Prototype number four smelled of toast.
      Everybody on the street sat up in bed and smiled.
      "That is it!" cried Ada.

      Sprocket walked round it twice.
      "There is no clock in it," he said. "Ada, this is a toaster."
      "It is a prototype," said Ada, and buttered the toast.`,
    scene: ["workshop", "tree", "tock", "tick"],
  },
  {
    who: "gordon",
    kind: "Gorilla",
    says: "Hoom, hoom!",
    loves: "the sound of a hundred gears",
    goodAt: "small things, with very big hands",
    friend: "gilbert",
    fact: "A gorilla makes itself a new bed out of leaves every single evening.",
    title: "The Smallest Gear",
    story: `
      In the middle of all the big gears there is one as small as a button.
      "What does it do?" asked Gizmo.
      "Not much," said Gordon. "It turns."

      One morning the whole city stood still.
      The moving pavement stopped. The letters stopped in the tube.
      Gordon walked from gear to gear, and listened to each of them.
      There was a daisy petal in the teeth of the smallest one.
      He took it out with his smallest tweezers.
      "Hoom," said Gordon, and everything began to move.

      "Not much," said Gizmo. "Only everything."`,
    scene: ["gearWorks", "poplar", "cog", "@gizmo"],
  },
  {
    who: "greta",
    kind: "Gecko",
    says: "Geck-oh, geck-oh!",
    loves: "the moment when the street lights up",
    goodAt: "being patient with lamps",
    friend: "tulip",
    fact: "A gecko can run up a window and along the ceiling. There are thousands of tiny hairs on its toes.",
    title: "The Shy Lamp",
    story: `
      Every evening Greta switches on her lamps.
      The red one shines, and the yellow one, and the green one.
      The small one at the end does not.
      She looked at the wire. She changed the battery. She said please.

      "I think it is shy," said Greta.
      So she put out all the others and shut her eyes.
      It was quite dark. Then, very softly, something shone through her eyelids.

      That is how they do it now.
      Every evening the whole street shuts its eyes, and counts to three.`,
    scene: ["house", "lamp", "lantern", "battery"],
    night: true,
  },
  {
    who: "iris",
    kind: "Lemur",
    says: "Wah-oo, wah-oo!",
    loves: "light that goes round corners",
    goodAt: "putting a mirror in the right place",
    friend: "maggie",
    fact: "In the morning lemurs sit up and hold their arms out, so that the sun can warm their tummies.",
    title: "Sunshine for Number Nine",
    story: `
      At the end of the lane, at number nine, the sun never shone.
      A small plant stood there in a pot, and it was very pale.
      Iris put a mirror on the roof.
      She put one on the balcony across the street, and one on the corner.
      The light went zig, and it went zag, and then it lay on the pot like a yellow cat.
      "Wah-oo!" said Iris.

      On Friday the plant had a leaf.
      On Sunday it had a flower.
      And on Monday somebody had put a chair beside it.`,
    scene: ["house", "*sun", "*plant", "@greta"],
  },
  {
    who: "pascal",
    kind: "Platypus",
    says: "Paddle, paddle!",
    loves: "boxes with labels on them",
    goodAt: "being in between",
    friend: "otis",
    fact: "A platypus has fur, and it lays eggs. Hardly any other animal does both.",
    title: "The Third Box",
    story: `
      Pascal had built a machine that sorts everybody.
      If you have a beak, you go to the left. If you have fur, you go to the right.
      Penny went to the left. Kora went to the right.
      Then Pascal tried it himself.

      The machine looked at his bill and said, "Left."
      It looked at his fur and said, "Right."
      "Left," it said. "Right. Left." Then it began to hum, and something fell off.

      Pascal fetched some boards and built a third box.
      It is never full. But it has a cushion in it, and his name on the front.`,
    scene: ["sortingHouse", "tree", "@penny", "@kora"],
  },
]);
