import { chapter } from "../types";

export const VALLEY = chapter("valley", [
  {
    who: "tessa",
    kind: "Triceratops",
    says: "Honk, honk!",
    loves: "all five of her children in one nest",
    goodAt: "carrying three things at once",
    friend: "esme",
    fact: "Triceratops means three-horned face.",
    title: "Three Horns, Five Towels",
    story: `
      Tessa has three horns and five children.
      After the swim there were five wet towels.
      Zig's went on the left horn, Zag's on the right horn and Zip's on the short one in the middle.
      Zap and Zoom stood there with their towels and looked at her.

      Tessa thought about it. Then she called Stella.
      Stella has a whole row of plates on her back.
      "Come and sit in the sun with us," said Tessa. "Sit very still."

      Now, whenever it is a good day for swimming, Stella comes for a walk past the nest, just in case.`,
    scene: ["palm", "giantFern", "@stella", "nest", "@zoom"],
  },
  {
    who: "zig",
    kind: "Baby Triceratops",
    says: "Honk-a-hoo!",
    loves: "going the long way round",
    goodAt: "seeing what the others walk past",
    friend: "peanut",
    fact: "A triceratops had hundreds of teeth. When one wore out, a new one was waiting under it.",
    title: "The Long Way to the Lake",
    story: `
      Zag walks to the lake in a hundred steps.
      Zig goes left, then right, then left again, and needs three hundred.

      "You are late," said Zag.
      "I saw a snail," said Zig. "I saw an egg with pink spots. I saw a fern that looks like Rory."
      Zag looked back along his own straight line.
      "I saw the lake," he said.
      The next day they both went left.`,
    scene: ["arch", "giantFern", "@zag", "egg", "*snail"],
  },
  {
    who: "zag",
    kind: "Baby Triceratops",
    says: "Honk-a-hum!",
    loves: "the stone with the lowest note",
    goodAt: "being quiet for somebody else",
    friend: "echo",
    fact: "When a triceratops was young, its long horns bent backward. Later they turned round and pointed forward.",
    title: "The Stone That Was Asleep",
    story: `
      Seven stones sang when Zag stepped on them, and one did not.
      "Shh," said Zag to the seven. "This one is asleep."
      He laid a fern leaf over it for a blanket, and sat down to wait.

      The sun went down, and the seven stones grew tired.
      Then the last one sang, very low and very soft.
      "I see," whispered Zag. "You are the one for the night."
      And he fell asleep on it.`,
    scene: ["giantFern", "palm", "pillar", "boulder"],
    night: true,
  },
  {
    who: "zip",
    kind: "Baby Triceratops",
    says: "Honk-a-splash!",
    loves: "water in the wrong place",
    goodAt: "saying sorry and meaning it",
    friend: "splish",
    fact: "Some dinosaurs walked through mud, and the mud turned to stone. You can still see their footprints.",
    title: "How to Make a Splash",
    story: `
      You need one lake, one Zip and one mother who has said yes.
      First, take ten steps back.
      Next, look at the lake as if you were not going to do anything.
      Then run, and shout, "Look out!"
      Jump, and pull your knees up.

      When you come up again, say sorry to Stella.
      Dry her off with a big leaf, one plate after another.
      Then take ten steps back.`,
    scene: ["palm", "cycad", "reeds", "@stella"],
  },
  {
    who: "zap",
    kind: "Baby Triceratops",
    says: "Honk-a-BOO!",
    loves: "jumping out of ferns",
    goodAt: "keeping a giggle in",
    friend: "bolt",
    fact: "The first dinosaurs never saw a flower. There were no flowers on Earth yet.",
    title: "The Slowest Surprise",
    story: `
      Zap hid in the ferns until a big blue foot came by.
      "Boo!" shouted Zap, and jumped out.
      Nothing happened. The foot stood there, and high up somebody was munching.
      "Boo," said Zap again, and went home a little sad.

      The next morning a very long neck came down to the nest.
      "Oh!" said Benny. "You gave me such a surprise!
      It only takes a while to get all the way up."`,
    scene: ["giantFern", "pine", "fern", "@benny"],
  },
  {
    who: "zoom",
    kind: "Baby Triceratops",
    says: "Honk-a-zoom!",
    loves: "having somebody at the end of the run",
    goodAt: "turning corners on two legs",
    friend: "dash",
    fact: "Not all dinosaurs were big. Some were no bigger than a crow.",
    title: "Too Fast to See",
    story: `
      Zoom ran to the end of the beach and back.
      "Did you see me?" he asked.
      "No," said Tessa, who was tying her bow.
      "Then I was too fast to see!" said Zoom.

      He ran again, and this time Tessa watched him with both eyes.
      "I saw you," she said. "You were wonderful."
      Zoom thought about it.
      It was even better than being too fast to see.`,
    scene: ["palm", "arch", "@tessa", "egg"],
  },
  {
    who: "stella",
    kind: "Stegosaurus",
    says: "Swish, swish!",
    loves: "two halves that fit",
    goodAt: "finding what belongs together",
    friend: "percy",
    fact: "A stegosaurus was as heavy as an elephant, but its brain was no bigger than a lemon.",
    title: "The Half with the Yellow Stripes",
    story: `
      Stella puts eggshells together, blue to blue and spots to spots.
      One evening half a shell was left over. It had yellow stripes.
      Where was the other half?

      She looked behind the pillars. She swished through all the ferns.
      At last she found it under the arch, full of rain.
      A small bird was taking a bath in it.
      Stella did not say, "That is mine."
      She set her own half down beside it and waited until it had rained again.

      Now two birds can take a bath at the same time.
      "There," said Stella. "They do belong together."`,
    scene: ["arch", "giantFern", "egg", "flower"],
  },
  {
    who: "rory",
    kind: "Rex",
    says: "Rawr! That means hello!",
    loves: "a hug, if somebody else does the arms",
    goodAt: "guessing who a shadow belongs to",
    friend: "opal",
    fact: "The biggest teeth of a Tyrannosaurus rex were as long as bananas.",
    title: "Ten Arms",
    story: `
      Rory wanted to give Tessa a hug, but his arms only reached as far as her nose.
      He tried Stella, and got a plate.
      He tried Benny, and got a toe.

      Then Opal came to visit from the reef.
      Opal has eight arms, and she was not using any of them.
      She put two round Rory, two round Tessa and two round Stella, and one went all the way up round Benny.
      "And what is the last one for?" asked Rory.
      "For waving," said Opal. "Somebody else might come along."`,
    scene: ["palm", "giantFern", "@opal", "@tessa"],
  },
  {
    who: "benny",
    kind: "Brontosaurus",
    says: "Munch, munch!",
    loves: "leaves from the very top",
    goodAt: "looking over things",
    friend: "gigi",
    fact: "A brontosaurus never chewed its food. It swallowed its leaves whole.",
    title: "Good Morning, Said the Leaf",
    story: `
      There were five leaves on the branch. Munch.
      There were four leaves on the branch. Munch.
      There were three, and then there were two. Munch, munch.
      Benny opened his mouth for the last one.
      "Good morning," said the leaf.

      It was a butterfly, folded up like a leaf, and it had been asleep.
      Benny shut his mouth again, very slowly.
      He held the branch still until the butterfly had finished yawning.

      Since that day Benny always keeps one leaf in his mouth for a while.
      He wants to be sure that it has nothing to say.`,
    scene: ["palm", "giantFern", "*butterfly", "fern"],
  },
  {
    who: "annie",
    kind: "Ankylosaurus",
    says: "Thump, thump!",
    loves: "yellow and blue, just before they turn green",
    goodAt: "painting dots",
    friend: "bert",
    fact: "An ankylosaurus had a club of solid bone at the end of its tail.",
    title: "The Biggest Brush in the Valley",
    story: `
      Annie mixed red and yellow, and got a beautiful orange.
      She took a step back to look at it. Thump!
      Her tail had landed in the paint pot.

      There was orange on the rock, orange on the fern and orange on Zoom.
      "Sorry!" said Annie.
      "Again!" said Zoom.

      So Annie dipped her tail into the pot once more.
      It is the biggest brush in the valley, and it can paint only one thing, and that is dots.
      Did you ever wonder who put the spots on the giant eggs?
      Now you know.`,
    scene: ["palm", "house", "@zoom", "egg"],
  },
]);
