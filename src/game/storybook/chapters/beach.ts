import { chapter } from "../types";

export const BEACH = chapter("beach", [
  {
    who: "tilly",
    kind: "Turtle",
    says: "Hello! What a lovely day!",
    loves: "a slow walk when the tide is out",
    goodAt: "waiting",
    friend: "sasha",
    fact: "A mother sea turtle often comes back to the very beach where she hatched, to lay her own eggs.",
    title: "The Sea Writes Back",
    story: `
      Every morning Tilly writes a word in the sand.
      On Monday she wrote HELLO.
      A wave came up, read it and took it away.
      On Tuesday she wrote HOW ARE YOU. The wave took that as well.
      "It never answers," said Bubble.
      "Wait," said Tilly.

      On Wednesday the tide went out, and there was something new on the sand.
      It was a long, curly line of shells, with a starfish at the end.
      "What does it say?" asked Bubble.
      "It says hello," said Tilly.`,
    scene: ["lighthouse", "tallPalm", "@bubble", "rock", "*starfish"],
  },
  {
    who: "bubble",
    kind: "Baby Turtle",
    says: "Blip!",
    loves: "castles with more than one tower",
    goodAt: "being the queen",
    friend: "fizz",
    fact: "Baby sea turtles hatch under the sand, and all dig their way up together.",
    title: "More Door Than Castle",
    story: `
      Bubble built a castle with four towers.
      She was the queen, and there was no room for anybody else.
      It was very quiet in there.

      So she made the door a little wider, and in came Pebble.
      She made it wider still, and in came Ripple.
      Then all the towers fell down, because now there was more door than castle.
      "This is a much better castle," said the queen.`,
    scene: ["lighthouse", "parasol", "@pebble", "sandcastle", "@ripple"],
  },
  {
    who: "pebble",
    kind: "Baby Turtle",
    says: "Ahoy-oy!",
    loves: "being the captain",
    goodAt: "finding land again and again",
    friend: "cockle",
    fact: "When a sea turtle sleeps under water, it can hold its breath for hours.",
    title: "Captain Pebble",
    story: `
      Pebble climbed into the little boat and was the captain.
      "Faster!" he said. The boat was tied to a post.
      "Turn left!" he said. The boat was tied to a post.
      "Look out, a whale!" A small wave went plip.

      At noon Captain Pebble climbed out again, and the beach was still there.
      "Land!" he cried. "We have found land!"`,
    scene: ["lighthouse", "tallPalm", "rowboat", "ball"],
  },
  {
    who: "ripple",
    kind: "Baby Turtle",
    says: "Yawn-peep!",
    loves: "a cool patch of shade",
    goodAt: "moving house in his sleep",
    friend: "sploosh",
    fact: "A turtle cannot climb out of its shell. The shell has grown together with its back.",
    title: "The Shadow That Went for a Walk",
    story: `
      Ripple lay down in the shadow of the parasol and shut his eyes.
      When he opened them, his toes were in the sun. He moved over.
      When he opened them again, his tail was in the sun. He moved over again.
      All day long the shadow walked round the parasol, and Ripple went with it.

      "What did you do today?" asked Tilly.
      "I went for a long walk," said Ripple, and yawned.`,
    scene: ["*sun", "hut", "parasol", "sandcastle"],
  },
  {
    who: "coral",
    kind: "Crab",
    says: "Click, clack!",
    loves: "shell, star, shell, star, shell, star",
    goodAt: "going sideways through narrow doors",
    friend: "lottie",
    fact: "When its shell gets too tight, a crab climbs out of it. There is a new one underneath.",
    title: "And Then a Coconut",
    story: `
      Coral laid a row on the sand.
      Shell, star, shell, star, shell, star.
      Then she went to lunch, sideways.

      When she came back, there was a coconut at the end of the row.
      Coral looked at it from the left, and then from the right.
      "I see," she said. "So that is how it goes on."
      Shell, star, coconut. Shell, star, coconut. Shell, star.

      At the very end sat Mango, as still as he could, with his eyes shut and his knees pulled up.
      "Coconut," said Coral, and patted him on the head.`,
    scene: ["bentPalm", "sailboat", "@mango", "reef/shell", "*starfish"],
  },
  {
    who: "mango",
    kind: "Monkey",
    says: "Ooh-ooh!",
    loves: "a chat with somebody who listens",
    goodAt: "peeling a banana with his feet",
    friend: "toby",
    fact: "Some monkeys can hang by their tail alone. It is as useful as a fifth hand.",
    title: "What the Coconut Said",
    story: `
      Mango knocked on a coconut. Tock, tock.
      Something inside said slosh.
      "Good morning!" said Mango.

      They talked all morning.
      Mango told it about the pier and the lighthouse, and about the crab who walks sideways.
      Slosh, said the coconut. It was a very good listener.

      Then Toby flew by and asked what was for lunch.
      Mango looked at the coconut. He looked at Toby.
      "Bananas," he said.
      And he tucked his friend up in the sand, with a leaf on top.`,
    scene: ["tallPalm", "hut", "jungle/banana", "@toby"],
  },
]);
