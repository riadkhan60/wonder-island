import { chapter } from "../types";

export const HARBOUR = chapter("harbour", [
  {
    who: "marnie",
    kind: "Puffin",
    says: "Arr, arr!",
    loves: "fish biscuits, and knowing where everybody is",
    goodAt: "knitting in the wind",
    friend: "simon",
    fact: "A puffin's beak is colorful only in summer. In winter it is much paler.",
    title: "One Scarf for Five",
    story: `
      Marnie knitted a scarf for Sprat, and it came out a little too long.
      So Minnow took hold of the other end, and Marnie knitted on.
      She knitted all winter.
      Now it is very long, and five pufflings hold on to it, all in a row.

      If one of them wants to go left and one wants to go right, they have to talk about it first.
      "That must have been a mistake," said Sylvie.
      "Not at all," said Marnie, and tied a knot at the end.
      "When I can see one of them, I know where the others are."`,
    scene: ["burrow", "tree", "@sprat", "@minnow", "@shrimp"],
  },
  {
    who: "sprat",
    kind: "Puffling",
    says: "Arr! Good morning!",
    loves: "getting up before the sun",
    goodAt: "keeping half of everything for somebody",
    friend: "dusky",
    fact: "A baby puffin is called a puffling.",
    title: "Good Morning, Good Night",
    story: `
      Sprat gets up before the sun does.
      On the roof of the harbor office sits Dusky the bat, on his way home to bed.
      "Good morning," says Sprat.
      "Good night," says Dusky.

      Then they share a fish biscuit.
      For Sprat it is breakfast, and for Dusky it is supper.
      "What was the night like?" asks Sprat.
      "Quiet," says Dusky. "And what will the day be like?"
      "I will tell you tomorrow," says Sprat.`,
    scene: ["office", "pine", "@dusky", "crate"],
  },
  {
    who: "minnow",
    kind: "Puffling",
    says: "Arr-la-la!",
    loves: "songs from far away",
    goodAt: "sending things by sea",
    friend: "wiggle",
    fact: "A puffin can carry ten little fish in its beak at once, and sometimes many more.",
    title: "The Song in the Glass",
    story: `
      Minnow found a glass ball on the beach, still wet from the sea.
      She tapped it, and it sang a song that she did not know.
      But Gulliver knew it, because he has been everywhere.
      "They sing that on the other side of the world," he said, "when the boats come home."

      So Minnow taught the glass ball one of our songs.
      Then she rolled it back into the sea.
      "Now they will know what we sing," she said.`,
    scene: ["beacon", "pine", "@gulliver", "buoy"],
  },
  {
    who: "shrimp",
    kind: "Puffling",
    says: "Arr! Land!",
    loves: "Sylvie's big sea chart",
    goodAt: "finding islands",
    friend: "fleck",
    fact: "When a puffin flies, it beats its wings up to four hundred times a minute.",
    title: "A New Island",
    story: `
      Shrimp found a new island on Sylvie's chart.
      It was small and round and brown, just north of Puffin Rock.
      "It has no name yet," he said. "I will call it Shrimp Island."

      Sylvie took off her glasses, and put them on again.
      "Shrimp," she said, "where did you have your breakfast?"
      "Here," said Shrimp.
      He looked at the island once more.
      "It is a crumb," said Sylvie.
      "It is my island," said Shrimp, and ate it.`,
    scene: ["chartRoom", "tree", "@sylvie", "barrel"],
  },
  {
    who: "winkle",
    kind: "Puffling",
    says: "Arr! Look at me!",
    loves: "pretending to be a teapot",
    goodAt: "sitting quite still, for a while",
    friend: "lamb-blue-3",
    fact: "Puffins dig themselves a tunnel in the ground and lay their egg at the end of it.",
    title: "Between Two Teapots",
    story: `
      Winkle sat down in the window of Lottie's shop, between two teapots.
      "What does this one cost?" asked Hector.
      Lottie looked in her big book.
      "Too much for you," she said. "Too much for anybody."
      Winkle sat up very straight.

      At six o'clock Marnie came in.
      "I will take this one," she said. "But I have only a kiss with me."
      "What luck," said Lottie. "That is just what it costs."`,
    scene: ["shop", "tree", "@lottie", "@marnie"],
  },
  {
    who: "cockle",
    kind: "Puffling",
    says: "Arr! Up she goes!",
    loves: "the drawbridge going up",
    goodAt: "seeing small boats",
    friend: "pebble",
    fact: "Pufflings leave home at night. They find the sea by the light of the moon.",
    title: "Up for a Leaf",
    story: `
      The drawbridge goes up for tall ships.
      Cockle always shouts, "Up!" and somebody pulls the lever.

      One morning a leaf came floating down to the bridge.
      "Up!" shouted Cockle.
      "For a leaf?" asked Hector.
      "There is somebody on it," said Cockle.
      So the big bridge went up, with all its chains and all its bells.
      The leaf sailed through, right in the middle.
      On it sat a small beetle, and he lifted his hat.`,
    scene: ["lightship", "crane", "boat", "@hector"],
  },
  {
    who: "gulliver",
    kind: "Albatross",
    says: "Ahoy, ahoy!",
    loves: "a full sail and a full plate",
    goodAt: "naming boats",
    friend: "della",
    fact: "An albatross can glide over the sea for hours without beating its wings once.",
    title: "A Name for a Boat",
    story: `
      There was a new boat in the harbor, and it needed a name.
      "Storm Queen!" said Hector.
      "Lightning!" said Sprat.
      Gulliver shook his head.
      "A boat should be named after something you are really fond of," he said.
      That is why the other three are called Teacup, Custard and Plum.

      They waited until noon.
      Lottie brought out Gulliver's lunch, and everybody watched him eat it.
      When he had finished, he looked at his plate for a while.
      Then he held it out again.

      And so the new boat is called Second Helping. It is very fast.`,
    scene: ["lightship", "clockTower", "boat", "@lottie"],
  },
  {
    who: "sylvie",
    kind: "Heron",
    says: "Kraak, kraak!",
    loves: "the white parts of the map",
    goodAt: "going to see for herself",
    friend: "nell",
    fact: "A heron can stand so still, and for so long, that the fish swim right up to its legs.",
    title: "The Edge of the Map",
    story: `
      At the edge of an old sea chart there is always a monster.
      It is there because nobody has been so far out yet.
      Sylvie drew one too, with a great many teeth.
      "Does it really live there?" asked Shrimp.
      "I don't know," said Sylvie. "Let us go and see."

      They sailed for a whole day, right up to the edge.
      There sat a small yellow duck.
      "Good evening," it said.

      Sylvie erased the monster and drew the duck.
      It is a very good picture.
      "And what is behind the duck?" asked Shrimp.`,
    scene: ["beacon", "pine", "@shrimp", "@puddle"],
  },
  {
    who: "lottie",
    kind: "Lobster",
    says: "Snip, snap!",
    loves: "a customer who knows what she wants",
    goodAt: "cutting things exactly in half",
    friend: "coral",
    fact: "Lobsters taste with their feet.",
    title: "Half a Hat",
    story: `
      Coral came into Lottie's shop, sideways.
      "I would like half a hat, please," she said.
      "Which half?" asked Lottie, who is never surprised.
      "The left one," said Coral. "I came along the beach sideways, and the sun was on my left the whole way."

      Snip, went Lottie. It was a neat half, with half a ribbon.
      Coral paid half the price and put it on.
      "Shall I throw the other half away?" she asked.
      "Oh no," said Lottie. "You will need it to go home."`,
    scene: ["market", "tree", "@coral", "*hat"],
  },
  {
    who: "winnie",
    kind: "Manatee",
    says: "Mmmm, mmmm!",
    loves: "giving everybody the same",
    goodAt: "having something left over",
    friend: "hugo",
    fact: "A manatee is a cousin of the elephant. It even has fingernails on its flippers.",
    title: "One Bun Left Over",
    story: `
      Winnie had seven buns and three guests.
      Two for Hector, two for Flora and two for Shrimp. That left one.
      "I am the biggest," said Hector.
      "I am the smallest," said Shrimp. "I still have to grow."
      "I brought the flowers," said Flora.

      "Mmmm," said Winnie.
      She put the bun on the windowsill, so that she could think about it.
      When she looked again, it was gone.
      Outside sat a gull with crumbs on its beak.

      "That is fair," said Winnie. "It had not had any."
      And she set another place.`,
    scene: ["cottage", "@flora", "@hector", "@shrimp"],
  },
  {
    who: "hector",
    kind: "Seal",
    says: "Arf, arf!",
    loves: "his notebook, with a string on the pencil",
    goodAt: "measuring anything that lies still",
    friend: "wally",
    fact: "Seals can sleep in the water. They come up to breathe without waking up.",
    title: "Two Hectors Long",
    story: `
      Hector measures everything.
      The jetty is forty steps long. The clock tower is nine ladders high.
      When Wally came to visit, Hector lay down next to him, and then once more.
      "You are two Hectors long," he said, and wrote it down.
      "And how long are you?" asked Wally.

      Nobody had ever asked him that.
      Wally lay down beside him, and there was a lot of Wally left over.
      "You are half a Wally," said Wally.
      Hector was a little quiet after that.

      "But it is the better half," said Wally. "It has the hat on."`,
    scene: ["boatyard", "tree", "@wally", "rope"],
  },
  {
    who: "flora",
    kind: "Flamingo",
    says: "Tra-la-la!",
    loves: "every fifth mark, the one that goes across",
    goodAt: "noticing nice things",
    friend: "cordelia",
    fact: "Flamingos get their pink color from what they eat. Their chicks are gray.",
    title: "The Fifth Mark",
    story: `
      Flora makes a mark for every nice thing in the day.
      One for the sunrise. One for the smell of bread.
      One for Hector's hat. One for a boat with a red sail.
      The fifth mark goes across, and then the bundle is full.

      One Tuesday there were only four.
      Flora waited on the jetty until it grew cold, and then she went home.
      Somebody came running behind her, out of breath.
      "You forgot your pencil!" said Shrimp.

      Flora took it, and put a long line across the other four.`,
    scene: ["market", "tree", "@shrimp", "*pen"],
  },
]);
