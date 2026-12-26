import { chapter } from "../types";

export const AIRFIELD = chapter("airfield", [
  {
    who: "suki",
    kind: "Sugar Glider",
    says: "Whee-chirrup!",
    loves: "counting noses at bedtime",
    goodAt: "long jumps and short goodbyes",
    friend: "sadie",
    fact: "A sugar glider can sail half as far as a soccer field, from one tree to another.",
    title: "Letting Go",
    story: `
      For a sugar glider, the highest branch of the tallest pine is a very good place to start.
      "First you look," said Suki. "Then you spread your arms. Then you let go."
      Puff looked. Gust looked. Flit had looked already and was gone.
      Breeze spread her arms, and the wind did the rest.
      Drift thought about it for a while, and then he fell off quite calmly, and flew.

      Now the branch was empty.
      Suki looked. She spread her arms.
      "What was the last thing?" she asked herself.
      It took her a moment.
      Then she let go too.`,
    scene: ["nestTree", "pine", "@puff", "@breeze", "@drift"],
  },
  {
    who: "puff",
    kind: "Glider",
    says: "Whee! Pff!",
    loves: "dandelions and the windmill",
    goodAt: "making a small wind",
    friend: "lamb-yellow-2",
    fact: "A sugar glider has a fold of skin from its hands to its feet. When it spreads its arms, it is a kite.",
    title: "Who Turns the Windmill?",
    story: `
      The windmill stood still, because there was no wind.
      "I will do it," said Puff, and blew.
      He blew until his cheeks were as round as apples.
      Nothing moved.
      So he had to sit down.

      Just then the wind woke up, and the big sails began to turn.
      "I did that!" cried Puff.
      "Well done," said the wind.
      Now they take turns.
      Puff does it when it is calm, and the wind does it when it is windy.`,
    scene: ["windmill", "birch", "pinwheel", "@suki"],
  },
  {
    who: "gust",
    kind: "Glider",
    says: "Whee! Watch out!",
    loves: "the very end of the runway",
    goodAt: "arriving",
    friend: "flap",
    fact: "Sugar gliders love sweet things. They drink the juice of flowers and trees.",
    title: "Ready for Landing",
    story: `
      "Glider to tower," said Gust into a banana. "Ready for landing!"
      Up in the tower Yasmin heard him.
      "Tower to Glider," she said. "Runway one is free. How big is your plane?"
      "I am the plane," said Gust.
      Yasmin put on all the lights, left and right.
      Gust came sailing in over the terminal.
      He landed on the white line, and took up one inch of it.

      "Welcome," said Yasmin. "Please keep your seat belt on."
      Gust ate the banana.`,
    scene: ["tower", "terminal", "@yasmin", "windsock"],
  },
  {
    who: "breeze",
    kind: "Glider",
    says: "Whee! Whee!",
    loves: "sleeping planes",
    goodAt: "tucking people in",
    friend: "heather",
    fact: "Sugar gliders sleep in a hollow tree, all in one heap, so that nobody gets cold.",
    title: "Buttercup's Blanket",
    story: `
      At night it gets cool in the hangar.
      So Breeze brought Milo's yellow plane a blanket.
      It was a pillowcase, and it covered the tip of one wing.
      She fetched every pillowcase on the airfield, and Marco's towel with the parrots.
      Then all of Buttercup was warm, from the propeller to the tail.

      "And what do we do for pillows?" asked Suki.
      They looked at each other.
      That night they all slept in the hangar, under one yellow wing.`,
    scene: ["hangar", "*moon", "plane", "@suki"],
    night: true,
  },
  {
    who: "flit",
    kind: "Glider",
    says: "Whee! Over here!",
    loves: "the fields, one after another",
    goodAt: "being in two places, nearly",
    friend: "flip",
    fact: "A sugar glider steers with its tail.",
    title: "The Patchwork Quilt",
    story: `
      From above, the fields look like a quilt.
      There is a yellow patch, a green patch and one with stripes.
      Flit thought that one corner was loose.
      So she landed there, and patted it flat.
      Then the other corner looked loose.
      She patted that too, and all along the edge, until it was dark.

      High above, somebody was looking down.
      "How nice," said the moon. "Somebody has tucked in the island."
      And it turned its light down a little.`,
    scene: ["birch", "*moon", "tent", "pinwheel"],
    night: true,
  },
  {
    who: "drift",
    kind: "Glider",
    says: "Whee. No hurry.",
    loves: "crates that have come a long way",
    goodAt: "getting there in the end",
    friend: "lamb-blue-1",
    fact: "A baby sugar glider rides on its mother's back while she sails from tree to tree.",
    title: "The Crate from Far Away",
    story: `
      A big crate had come from the other side of the world.
      "Skates!" said Gust. "Bananas!" said Flit.
      Drift put his ear against it, and then his nose.
      "Air," he said.
      The others laughed, and Rufus lifted off the lid.
      There was nothing in it at all.

      "Air," said Drift again, and breathed in.
      It smelled of snow, and a little of pepper, and of a sea that they did not know.
      Then they all wanted a turn.`,
    scene: ["hangar", "pine", "crate", "@rufus"],
  },
  {
    who: "amelia",
    kind: "Goose",
    says: "A-honk, a-honk!",
    loves: "leather goggles and an early start",
    goodAt: "flying in front, and letting others do it",
    friend: "skye",
    fact: "Geese fly in the shape of a V. The one in front works the hardest, so they take turns.",
    title: "The One in Front",
    story: `
      When geese fly south, one of them flies in front.
      That is the hard place, because there you have to push the wind aside.
      Amelia flew in front all morning.
      "Shall I do it for a while?" asked a young goose.
      "You?" said Amelia. "It is your first time."
      "That is why," said the young goose.

      So Amelia went to the back.
      There was no wind there at all.
      She could see all of them in front of her, going up and down like one big wing.
      "A-honk," said Amelia softly.
      In all those years she had never seen that.`,
    scene: ["tower", "pine", "plane", "@suki"],
  },
  {
    who: "marco",
    kind: "Macaw",
    says: "Ara, ara!",
    loves: "a sky with nothing in it yet",
    goodAt: "drawing with a plane",
    friend: "cleo",
    fact: "Macaws can live for sixty years or more. Many of them stay with the same friend all their lives.",
    title: "The Picture in the Sky",
    story: `
      Marco wanted to draw a horse in the sky.
      He flew up for the neck, and round for the back, and down four times for the legs.
      The smoke was blue and pink and yellow.
      Then he landed and looked up.
      The wind had been drawing too.
      The legs had floated off, and the neck was longer now, and there was a kind of hump.

      "What a beautiful camel!" said Humphrey.
      Marco opened his beak. Then he shut it again.
      "Yes," he said. "It is called Humphrey."`,
    scene: ["terminal", "oak", "@humphrey", "plane"],
  },
  {
    who: "stefan",
    kind: "Stork",
    says: "Clatter, clatter!",
    loves: "parcels with a lot of stamps",
    goodAt: "finding the right continent",
    friend: "humphrey",
    fact: "Storks have hardly any voice. They say hello by clattering with their beaks.",
    title: "Dear Humphrey",
    story: `
      Dear Humphrey, today I had a parcel for the South Pole, and it was a refrigerator.
      I did ask twice.
      It turned out that the penguins keep their soup warm in it.

      Then I took an umbrella to the desert.
      They were so pleased that it rained.

      The last parcel was very light, and there was only one word on it. Somebody.
      I carried it around all day.
      In the evening I opened it. There was a cookie in it, and a note.
      It said, You look tired. Love, Suki.

      How are things with you?
      Your friend, Stefan.`,
    scene: ["lighthouse", "pine", "parcel", "@humphrey"],
  },
  {
    who: "quinn",
    kind: "Quokka",
    says: "Skippity-hop!",
    loves: "faces that do not know they are smiling",
    goodAt: "pressing the button a little later",
    friend: "roxy",
    fact: "A quokka always looks as if it were smiling. It is a small cousin of the kangaroo.",
    title: "Say Cheese",
    story: `
      "Say cheese!" said Quinn, and they all said it.
      Gust blinked. Rufus sneezed. Stefan looked at his shoes.
      "Once more," said Quinn.
      Now Suki was talking, and Drift had walked out of the picture.
      They tried it seven times, and then they gave up.
      "It does not matter," said Yasmin, and brought out the tea.

      Somebody told a joke, and somebody spilled the milk.
      Everybody laughed so much that they had to hold on to each other.
      Click.
      "Thank you," said Quinn. "That was the one."`,
    scene: ["terminal", "oak", "camera", "@yasmin", "@gust"],
  },
  {
    who: "yasmin",
    kind: "Yak",
    says: "Hrumm, hrumm!",
    loves: "a sky where everybody has room",
    goodAt: "talking calmly to planes",
    friend: "mika",
    fact: "A yak's coat hangs down almost to the ground. Yaks live higher up than nearly any other big animal.",
    title: "Tower to Cloud",
    story: `
      A small cloud hung over the runway, and nobody could land.
      "Tower to cloud," said Yasmin. "Would you please go a little to the left?"
      The cloud did not answer.
      "Tower to cloud. Is everything all right?"
      One drop fell. Then another one.

      Yasmin took off her headset and climbed up to the roof with a pot of tea.
      She sat there for a while, with the cloud beside her.
      It did not say much. It only wanted to be asked.
      Then it blew its nose and floated on, much lighter.
      "Thank you, cloud," said Yasmin. "Have a good flight."`,
    scene: ["tower", "birch", "windsock", "@amelia"],
  },
  {
    who: "rufus",
    kind: "Rhino",
    says: "Snort, snort!",
    loves: "a plane with the same weight on both sides",
    goodAt: "very small steps",
    friend: "angus",
    fact: "A rhino's horn is made of the same stuff as your hair and your fingernails.",
    title: "The Heaviest One of All",
    story: `
      The big plane was loaded, four crates in front and four behind, and it was perfectly level.
      Rufus breathed out.
      Then a butterfly sat down on the tail.
      Very slowly the whole plane tipped back.

      "Excuse me," said Rufus. "You are too heavy there."
      "Me?" said the butterfly. She had never heard that before.
      She sat up straight, and folded her wings like somebody important.
      Rufus showed her a place right in the middle.
      The plane came level again.

      She flew with them as far as Africa.
      She tells everybody about it.`,
    scene: ["hangar", "*butterfly", "crate", "@angus"],
  },
]);
