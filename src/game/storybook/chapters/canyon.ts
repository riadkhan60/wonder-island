import { chapter } from "../types";

export const CANYON = chapter("canyon", [
  {
    who: "juno",
    kind: "Fennec Fox",
    says: "Yap, yap!",
    loves: "the canyon when everybody is asleep",
    goodAt: "hearing what nobody says",
    friend: "finn",
    fact: "The fennec is the smallest fox in the world, and for its size it has the biggest ears.",
    title: "What Juno Hears",
    story: `
      Juno can hear a beetle walking on the sand.
      She can hear Humphrey thinking about his supper.

      At night, when the karts are quiet, she lies in the den and listens.
      The wind is humming round the rocks.
      Far away Daisy is talking in her sleep about parking.
      Four small foxes are breathing in and out.
      Four? There should be five.

      "Bolt," says Juno, without opening her eyes.
      "How did you know?" asks Bolt. "I was as quiet as anything!"
      "I can hear you smiling," says Juno.`,
    scene: ["den", "saguaro", "@bolt", "@dash", "@whizz"],
    night: true,
  },
  {
    who: "dash",
    kind: "Kit",
    says: "Yip! Go!",
    loves: "running to the palm trees",
    goodAt: "choosing the right time for a race",
    friend: "zoom",
    fact: "A fennec fox's big ears keep it cool. The heat goes out through them.",
    title: "Racing with a Shadow",
    story: `
      In the morning Dash raced his shadow to the palm trees.
      The shadow was very long, and it ran in front of him all the way.
      The shadow won.

      At noon they raced again.
      Now it was short, and it stayed right under his feet.
      Nobody won.

      In the evening they raced once more, and the shadow came along behind.
      "First!" shouted Dash.
      "You only have to know when to do it," he told Juno.`,
    scene: ["palm", "saguaro", "pricklyPear", "@juno"],
  },
  {
    who: "scoot",
    kind: "Kit",
    says: "Yip! Off you go!",
    loves: "things that roll",
    goodAt: "giving a small push",
    friend: "gadget",
    fact: "A fennec fox can hear a beetle that is walking around under the sand.",
    title: "The Tire That Knew the Way",
    story: `
      Scoot gave an old tire a push, only a small one.
      It rolled past the garage and round the big cactus.
      It rolled between Daisy's karts and through the finish.
      "Good morning," said everybody, because it seemed to know where it was going.

      In the evening the tire came back from the other side, and lay down beside her.
      "Was it nice?" asked Scoot.
      There was a flower in the middle of it.`,
    scene: ["garage", "saguaro", "tyres", "@daisy"],
  },
  {
    who: "rally",
    kind: "Kit",
    says: "Yip! Follow me!",
    loves: "arrows",
    goodAt: "getting everybody to come",
    friend: "alder",
    fact: "Fennec foxes hardly ever have to drink. There is enough water in what they eat.",
    title: "One More Arrow",
    story: `
      There are big white arrows all the way round the track.
      Rally thought that there was one missing.
      So one night he painted it himself, a small one, a little crooked.

      When the race was over the next day, all the drivers followed the arrow.
      Twelve karts stopped in front of the foxes' den.
      "Does it go on from here?" asked Zola.
      "No," said Juno, and tied on her apron.
      "This is where it stops. There are pancakes."`,
    scene: ["den", "gantry", "@zola", "@juno", "*pan"],
  },
  {
    who: "bolt",
    kind: "Kit",
    says: "Yip! I know!",
    loves: "bringing the news",
    goodAt: "leaving early",
    friend: "zap",
    fact: "Fennec foxes dig themselves a home under the sand, with more than one front door.",
    title: "Tell Zola That",
    story: `
      "Tell Zola that," said Juno, and Bolt was gone.
      "Mother says that!" he told Zola.
      "That what?" asked Zola.
      Bolt ran all the way back. "That what?" he asked.

      "That lunch," said Juno, and Bolt was gone.
      "That lunch!" he told Zola.
      "What about it?" asked Zola.
      Bolt ran all the way back.
      This time Juno held on to his tail.
      "Is ready," she said.`,
    scene: ["arch", "saguaro", "@zola", "@juno"],
  },
  {
    who: "whizz",
    kind: "Kit",
    says: "Yip! Yip! Yip!",
    loves: "the big bouncy tire",
    goodAt: "smelling a sandwich from above",
    friend: "gizmo",
    fact: "A fennec fox is smaller than a cat, but it can jump about as far as you are tall.",
    title: "Up, Down and Lunch",
    story: `
      Whizz was bouncing on the big tire when lunch was ready.
      "Come down!" called Juno.
      "I am coming down!" called Whizz.
      And so he was. But then he went up again.

      So Juno held up his sandwich.
      He smelled it on the way up, and he smelled it on the way down.
      Then he sat quite still and ate it.
      "And who is going to wash the dishes?" asked Juno.
      Boing! "I can't hear you up here!" called Whizz.`,
    scene: ["palm", "saguaro", "tyres", "@juno"],
  },
  {
    who: "zola",
    kind: "Cheetah",
    says: "Vroom, vroom!",
    loves: "the finish, and somebody to wave to on the way",
    goodAt: "being fast, and now and then slow",
    friend: "yuki",
    fact: "A cheetah is the fastest runner on land. It steers with its long tail.",
    title: "The Slowest Lap",
    story: `
      Zola has raced round the canyon a thousand times.
      "What do you like best on the way?" asked Monty.
      "The end," said Zola at once.

      So Monty took her along in his kart, and Monty is in no hurry.
      On the third bend sat a lizard, and it waved to them.
      The giant cactus had pink flowers.
      Behind the arch it smelled of fresh bread.
      "Was all this here yesterday?" asked Zola.

      The next day she was as fast as ever.
      But on the third bend she waved.`,
    scene: ["arch", "saguaro", "kart", "@monty"],
  },
  {
    who: "skip",
    kind: "Jackrabbit",
    says: "Hop to it!",
    loves: "his blue helmet with room for his ears",
    goodAt: "staying awake",
    friend: "monty",
    fact: "A jackrabbit is really a hare. Baby hares are born with fur on, and with their eyes open.",
    title: "The Hare and the Tortoise",
    story: `
      Everybody knows the old story about the hare who raced a tortoise.
      He lay down under a tree for a nap, and the tortoise won.
      "That was my great-grandfather," said Skip.
      "She was my great-grandmother," said Monty.
      "And she always wished that she had woken him up."

      So when Skip and Monty race, Monty stops at the big tree and honks.
      "Are you awake?" he calls.
      "Yes!" shouts Skip.
      "Good," says Monty, and then they drive on.`,
    scene: ["palm", "gantry", "@monty", "hay"],
  },
  {
    who: "pepper",
    kind: "Meerkat",
    says: "Here I come!",
    loves: "a good view of the road",
    goodAt: "landing in hay",
    friend: "posy",
    fact: "Meerkats have dark fur round their eyes. It works like a pair of sunglasses.",
    title: "Five Cushions",
    story: `
      Pepper could not see over the wheel, so she put a cushion on her seat.
      Now she could see the road.
      With two cushions she could see the next bend.
      With three she could see the finish.
      With four she could see over the canyon wall.
      With five she could see the whole island, and the sea all round it.
      But now she could not reach the wheel.

      "Where am I going?" she called down.
      "Into the hay!" called Daisy.
      It was very soft, with five cushions.

      Pepper took four of them out again.`,
    scene: ["garage", "saguaro", "hay", "@daisy"],
  },
  {
    who: "monty",
    kind: "Tortoise",
    says: "No rush!",
    loves: "rain on the roof",
    goodAt: "being at home wherever he is",
    friend: "skip",
    fact: "Some tortoises live for more than a hundred and fifty years.",
    title: "Is Anybody In?",
    story: `
      In the middle of the race it began to rain.
      Zola ran to the garage, and Pepper ran under the arch.
      Monty pulled in his head and his feet, and was at home.

      Knock, knock.
      "Is anybody in?" asked Skip.
      "I will take a look," said Monty. It took a while. "Yes," he said.
      "Can I come in too?"
      "It is a house for one," said Monty. "But we can talk at the door."

      So Skip fetched an umbrella, and they talked until the sun came out.`,
    scene: ["arch", "*rain", "@skip", "barrelCactus"],
  },
  {
    who: "ozzie",
    kind: "Ostrich",
    says: "Boom, boom!",
    loves: "shoes that match",
    goodAt: "adding up on the run",
    friend: "kiri",
    fact: "Ostriches lay the biggest eggs in the world. One of them weighs as much as two dozen chicken eggs.",
    title: "Two Left Shoes",
    story: `
      One morning Ozzie put on his running shoes in the dark.
      He ran toward the big cactus, and came to the garage.
      He ran toward the pool, and came to the garage.
      He ran straight on for a very long time, and there was the garage again.
      "The world is round," said Ozzie. "I always thought so."

      "It is your shoes," said Daisy. "They are both left ones."

      The right one was under his bed.
      He still puts on two left shoes now and then, when he wants to be home early.`,
    scene: ["garage", "saguaro", "@daisy", "podium"],
  },
  {
    who: "roxy",
    kind: "Kangaroo",
    says: "Boing, boing!",
    loves: "long jumps with company",
    goodAt: "finding what she packed",
    friend: "quinn",
    fact: "A baby kangaroo is no bigger than a bean when it is born. It grows up in its mother's pouch.",
    title: "Somebody Laughed",
    story: `
      Roxy flew off the ramp, and when she came down, somebody laughed.
      There was nobody there.
      She jumped again, a little higher.
      "Wheee!" said her pouch.

      "Who is in there?" asked Roxy.
      "Nobody," said the pouch.
      "That is a very happy nobody," said Roxy, and put her paw in.
      Out came Dash, and Scoot, and Rally, and half a sandwich.
      "We were only looking for the sandwich," said Dash.

      Roxy cut it into four pieces.
      Then the pouch filled up again, and they all jumped once more.`,
    scene: ["palm", "arch", "@dash", "@scoot", "@rally"],
  },
  {
    who: "humphrey",
    kind: "Camel",
    says: "Harrumph! Post!",
    loves: "a stamp put on straight",
    goodAt: "finding the right door",
    friend: "stefan",
    fact: "There is no water in a camel's hump. It is full of fat, and the camel lives on that when it is hungry.",
    title: "A Letter Without a Name",
    story: `
      Humphrey brings everybody's letters, but there had never been one for him.
      One day the last letter in his bag had no name on it.
      "Harrumph," said Humphrey.
      He carried it to all eight houses.
      "Is this yours?" he asked.
      "No," they said, every one of them, and smiled.

      "Then I will have to open it," said Humphrey, and he read it out.
      "Dear Humphrey, thank you for all the letters. Please come to tea. From all eight houses."

      He looked up.
      The table was already set.`,
    scene: ["postOffice", "saguaro", "mailbox", "@juno", "parcel"],
  },
  {
    who: "daisy",
    kind: "Donkey",
    says: "Hee-haw!",
    loves: "karts that stay between the lines",
    goodAt: "waving karts into tight places",
    friend: "gus",
    fact: "A donkey has a very good memory. It still knows a place, or a friend, after many years.",
    title: "The Last Space",
    story: `
      Daisy goes to bed when the parking lot is full.
      Zola was in, and Pepper was in, and Ozzie was nearly in.
      But one space was still empty.
      Daisy waited until supper. She waited until the stars came out.

      Then the moon rose over the canyon wall.
      It shone down, and there was a big bright light on the ground.
      Daisy went up to it on tiptoe.
      "A little to the left," she whispered. "A little more. Stop!"

      Now it lay just between the two white lines.
      The parking lot was full, and Daisy went to bed.`,
    scene: ["garage", "*moon", "kart", "barrelCactus"],
    night: true,
  },
  {
    who: "arlo",
    kind: "Armadillo",
    says: "Roly-poly!",
    loves: "the clack of ten skittles",
    goodAt: "rolling in a straight line",
    friend: "paco",
    fact: "Only two kinds of armadillo can roll themselves up into a ball. The others run away, or dig.",
    title: "The Tenth Skittle",
    story: `
      Arlo rolled down the lane. Clack, clack, clack!
      Nine skittles fell over, and the tenth one stayed where it was.
      He rolled again, and it still stood there.

      Arlo went up to it and took a close look.
      It had two very large ears.
      "Do skittles have ears?" asked Arlo.
      "No," said the tenth skittle.
      "Then everything is all right," said Arlo.

      He straightened his bow tie and rolled once more, very slowly.
      This time the tenth skittle fell over all by itself.
      It was laughing too much to stand.`,
    scene: ["palm", "saguaro", "skittle", "@rally"],
  },
]);
