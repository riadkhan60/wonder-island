import { chapter } from "../types";

export const TOWN = chapter("town", [
  {
    who: "bea",
    kind: "Beaver",
    says: "Slap, slap!",
    loves: "a stick that somebody brought her",
    goodAt: "building one more room",
    friend: "lulu",
    fact: "A beaver's front teeth are orange. There is iron in them, and that makes them strong.",
    title: "The House That Is Never Finished",
    story: `
      "When will your house be finished?" asked Milo.
      "Soon," said Bea, and put a stick on the left.
      Now the right side was too low, so she put one on the right.

      Then Birch came home with a stick. Willow brought two.
      Rowan brought one with a leaf still on it.
      "If somebody brings you a stick, you cannot throw it away," said Bea.
      The house has eleven rooms now, and a tower.

      "And when will it be finished?"
      "When nobody brings me anything any more," said Bea.
      "I hope it takes a long time."`,
    scene: ["lodge", "tallTree", "@birch", "@willow", "@rowan"],
  },
  {
    who: "birch",
    kind: "Kit",
    says: "Slap-slap-brrm!",
    loves: "the digger, when it is asleep",
    goodAt: "brushing teeth that are not his",
    friend: "sprocket",
    fact: "When a beaver is worried, it slaps the water with its flat tail. Then the others know.",
    title: "Open Wide",
    story: `
      The digger had been eating mud all day.
      So before bedtime Birch brushed its teeth.
      He took a broom and a bucket of water.
      "Open wide," said Birch, and Digby pulled a lever.
      Birch brushed them up and down, from the front and from behind.
      "Five teeth," he told Digby, "and not one of them is loose."

      Then he put the broom away and went home, very tired.
      Bea was waiting with a small brush.
      "Open wide," said Bea.`,
    scene: ["shed", "tree", "digger", "@digby", "*brush"],
  },
  {
    who: "willow",
    kind: "Kit",
    says: "Slap-slap-shhh!",
    loves: "sand between her toes",
    goodAt: "moving a hill, a little at a time",
    friend: "wisp",
    fact: "The front door of a beaver's house is under water.",
    title: "The Hill Moves House",
    story: `
      All day long Willow plays on the big sand pile.
      In the evening Bea takes off her daughter's boots and empties them behind the house.
      It is never much. There is a handful in the left one and a handful in the right.

      When summer was over, there was a small hill behind the house.
      The big sand pile was a little smaller than before.
      "Who did that?" asked Digby.
      "I did," said Willow. "In my boots."`,
    scene: ["lodge", "tree", "sandPile", "@bea"],
  },
  {
    who: "rowan",
    kind: "Kit",
    says: "Slap-slap-la!",
    loves: "singing where it echoes",
    goodAt: "making friends with pipes",
    friend: "biscuit",
    fact: "Beavers have a second pair of eyelids that they can see through. They use them like goggles.",
    title: "A Pipe Called Wilf",
    story: `
      Rowan sang into the end of a long pipe. "Good morning!"
      "Good morning!" sang the pipe, a little lower.
      Rowan jumped. Then he tried it again.
      "What is your name?" he sang.
      "Wilf," sang the pipe.
      "Do you like cheese?"
      "Very much," sang the pipe.

      Rowan ran home as fast as he could.
      "I have met a pipe," he told Bea. "It is called Wilf, just like the mole.
      Can it come to supper?"`,
    scene: ["tallTree", "house", "pipes", "@wilf"],
  },
  {
    who: "alder",
    kind: "Kit",
    says: "Slap-slap-hey!",
    loves: "lying on his tummy and looking",
    goodAt: "seeing who was there first",
    friend: "rally",
    fact: "When beavers build a dam, a pond grows behind it. Frogs, fish and ducks move in.",
    title: "The First One on the New Road",
    story: `
      Hazel's new road was finished.
      Everybody stood there with flags, to see who would be the first one on it.
      "There is somebody on it already," said Alder, who was lying on his tummy.

      It was a snail.
      It had started when the road was still a meadow, and now it was nearly across.
      So they all waited with their flags.
      At a quarter past four the snail reached the other side, and you should have heard them cheer.`,
    scene: ["house", "tree", "cone", "@hazel", "*snail"],
  },
  {
    who: "acorn",
    kind: "Kit",
    says: "Slap-slap-crunch!",
    loves: "sums you can eat",
    goodAt: "sitting still on the scale",
    friend: "nutmeg",
    fact: "Young beavers stay at home for two years and help to look after the babies.",
    title: "One Acorn More",
    story: `
      Acorn sat down on one side of the big scale.
      Mabel put acorns on the other side until it was level.
      "You weigh two hundred acorns," she said.
      "May I have one?" asked Acorn, and ate it.

      Now there were only a hundred and ninety-nine, and Acorn was a little heavier.
      The scale went down on his side.
      Mabel scratched her ear.
      "I had better weigh you again," she said. "Would you like another one?"`,
    scene: ["cabin", "tree", "@mabel", "sack"],
  },
  {
    who: "digby",
    kind: "Badger",
    says: "Dig, dig!",
    loves: "his diary, and a fresh pencil",
    goodAt: "holes",
    friend: "rosie",
    fact: "Badgers are tidy. They carry their beds outside to air, and bring in fresh grass.",
    title: "Digby's Diary",
    story: `
      Monday. Dug a hole. It is a good hole.
      Tuesday. Dug deeper. Found a spoon.
      Wednesday. Found a cup, and then another cup with a blue rim.
      Thursday. Found a teapot. It was still warm.

      Friday. Found Wilf.
      He was sitting at a table, and he had a slice of toast in his paw.
      It seems that this is his kitchen.

      Saturday. Put everything back, and the roof on top.
      Sunday. No digging today. Wilf has invited me to tea.
      I have the cup with the blue rim.`,
    scene: ["shed", "tallTree", "digger", "@wilf", "*mug"],
  },
  {
    who: "nell",
    kind: "Pelican",
    says: "Gulp, gulp!",
    loves: "lunch at the top of the crane",
    goodAt: "lifting things gently",
    friend: "sylvie",
    fact: "A pelican's beak can hold more than its tummy can.",
    title: "Mmf!",
    story: `
      Nell sat high up in her crane with a whole melon in her beak.
      "Mmf!" she called down.
      "What did she say?" asked Hazel.
      "Left," said Sprout. So they moved the window to the left.
      "Mmmf!" called Nell.
      "Higher," said Wilf. So they moved it higher.
      "MMMF!" called Nell, and waved both wings.
      "Round," said Mabel. So they put in a round one.

      Nell swallowed.
      "Lunch!" she called. "I said, there is enough for everybody!"

      They looked at the house.
      It was the prettiest one in the street.`,
    scene: ["crane", "house", "@hazel", "@sprout"],
  },
  {
    who: "hazel",
    kind: "Woodpecker",
    says: "Rat-a-tat!",
    loves: "a plank with a good sound",
    goodAt: "waking up a street",
    friend: "ada",
    fact: "A woodpecker's tongue is so long that it goes round the back of its head.",
    title: "Did Somebody Knock?",
    story: `
      Rat-a-tat, went Hazel on a plank, early in the morning.
      "Come in!" called Wilf. Nobody came in.
      Rat-a-tat.
      "Come in!" called Mabel. Nobody came in there either.
      Rat-a-tat-tat!

      All along the street they opened their doors.
      There was nobody outside but the others, in their slippers.
      "Good morning," said Wilf.
      "Now that we are all here," said Mabel, "we could have breakfast together."

      High up on her ladder Hazel stopped and looked down.
      "Did somebody knock?" she asked.`,
    scene: ["house", "tallTree", "@mabel", "@wilf", "bricks"],
  },
  {
    who: "mabel",
    kind: "Pig",
    says: "Oink, oink!",
    loves: "a scale that is perfectly level",
    goodAt: "proving it",
    friend: "nova",
    fact: "Pigs can hardly sweat. They roll in the mud to cool down.",
    title: "A Pound of Feathers",
    story: `
      "What is heavier," asked Mabel, "a pound of stones or a pound of feathers?"
      "Stones!" said everybody.

      So Mabel tried it. She put one stone on the left. That was a pound.
      She put feathers on the right, a hundred, and then a thousand.
      She put on a whole pillow, and then another one.
      Everybody held their breath. The scale was level.
      "A pound is a pound," said Mabel.

      She was so pleased that she breathed in deeply, through her nose.
      "Aah," said Mabel. "Aaah."
      That was the day it snowed in July.`,
    scene: ["cabin", "tree", "sack", "@nell"],
  },
  {
    who: "sprout",
    kind: "Hamster",
    says: "Whirr, whirr!",
    loves: "thinking on her feet",
    goodAt: "getting barrels up ramps",
    friend: "anton",
    fact: "A hamster carries its food home in its cheeks. When they are full, its head looks twice as big.",
    title: "Sprout Thinks It Over",
    story: `
      The barrel had to go up the ramp.
      Sprout pushed it from behind, and it rolled back.
      Sprout pulled it from the front, and it rolled back.

      So she climbed inside to think it over.
      When Sprout thinks, she walks. Step, step, step.
      The barrel began to turn. Step, step, step.
      Sprout did not notice. She was thinking much too hard.

      At last she put her head out.
      "I have it!" she said. "We must build a machine that rolls it up."
      Then she looked round. She was at the top.`,
    scene: ["house", "tree", "barrel", "@bea"],
  },
  {
    who: "wilf",
    kind: "Mole",
    says: "Sniff, sniff!",
    loves: "tunnels with a surprise at the end",
    goodAt: "coming up in the wrong place",
    friend: "ember",
    fact: "A mole's fur lies flat both ways. So it can walk backward through its tunnel without getting stuck.",
    title: "Is This the Fountain?",
    story: `
      Wilf wanted to see the new fountain, and a mole goes by tunnel.
      He came up under a rug. "Is this the fountain?" he asked.
      "No," said Milo. "This is my living room."
      He dug on, and came up in a flowerpot.
      "No," said Bea.

      He dug a little to the right and a little uphill, and now it was wet, with foam on top.
      "At last!" cried Wilf.
      "No," said Digby. "This is my bath."

      But he gave Wilf a towel, and walked there with him.
      It was a lovely fountain.
      "And what is under it?" asked Wilf.`,
    scene: ["fountain", "tree", "@digby", "@bea", "*rug"],
  },
]);
