# Builder's Town (world 12): design

Approved in chat on 2026-12-19 ("do it"), on the proposal "Builder's Town (working name), world 12".

## Intent

A twelfth world that keeps the older-kid, hands-on, full-control feel asked for with Turbo Canyon: a
building site where the child works the machines. The research done for the eleventh world ranked a
building site with working machines as the most different setting and kind of play still unused, and it
covers the biggest learning gaps the island has left: measuring length and weight, building shapes from
parts, and pushes, pulls and slopes. Turbo Canyon already took maps, routes and bigger numbers.

## What the child meets

- A half-built town by a river, in safety yellow, orange and brick red, with cranes, diggers,
  scaffolding and a bridge that isn't finished yet.
- The mission: Bea the beaver's five kits have wandered round the site. Found, they ride in her kart
  in the Canyon Cup.
- Six games, six new friends; each game steps up a little each round, like the canyon's games:
  - Digger Dig (badger): drive a digger and fill each truck with exactly the number of scoops asked.
  - Crane Stack (pelican): big lever buttons swing the crane and lower its hook; build the tower in the
    picture with wobbly but forgiving blocks. What is built stays built.
  - Bridge Builder (woodpecker): measure the gap, choose planks of the right length, then drive across.
  - Weighbridge (pig): load the truck until the scale balances: heavier, lighter, the same.
  - Ramp Roll (hamster): set the ramp higher or lower so the barrel rolls to the target.
  - Pipe Tunnels (mole): turn pipe pieces so the water reaches the fountain.
- Free play: drive the digger anywhere on the site, with the same full controls as the kart.
- Like every world: stars, gems, helping jobs and a music box.
- The seven new friends join the Canyon Cup, which grows from 56 karts to 63 (two more grid rows).

## Non-goals

No changes to the other worlds' games, no new race tracks, and no gentler-world themes this time.

## Anti-goals (from the original brief and every world since)

No violence or harm (nothing falls on anyone, no crashes that hurt), no stressful countdowns or visible
timers, no ads, purchases or personal data, unlimited attempts, nothing lost, never telling a child they
are wrong, soft bumps only, soft machine sounds with nothing sudden or loud.

## Constraints

- Same stack and split: pure, tested rules in `src/game` (never importing `src/components`), drawing in
  `src/components`.
- Mid-range Android phones: shared geometry and materials, instancing, few physics bodies that sleep
  (Crane Stack), every graphics quality level honoured.
- Works in the plain-files build and in the viewer; README, pictures, source zip and the playable page
  are updated at the end.

## Approaches (chosen in chat)

1. A new world for older kids, with machines. Chosen: new kinds of play and learning, and the
   full-control driving carries over. The most work of the three.
2. A gentler world for the youngest (caring for animals, cooking, fair sharing, feelings). Fills a real
   gap, but steps back from what was asked for last time.
3. More racing: Cup tracks in the other worlds. Quickest fun, but nothing new to learn.

## Left to the builder

The other friends' names, the layout, how many rounds each game has and how it steps up, the exact
numbers (scoops, plank lengths, weights, ramp heights), how the digger handles next to the kart, the
world's tune, and the colours beyond the three named.
