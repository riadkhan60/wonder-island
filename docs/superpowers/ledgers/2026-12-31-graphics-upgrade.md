# Ledger: the new look

Design: `docs/superpowers/specs/2026-12-31-graphics-upgrade-design.md`. Base is 9bff1b7 (`main`, the finished polish), work on the
branch `graphics-upgrade`.

Setup: Ruling: the ten upgrades live on a branch and a page of their own, and nothing of them goes to `main` — asked for in so many words: the version everybody plays must not get any trouble from them first — if wrong, one merge.
Setup: Ruling: Low graphics stay exactly as they are — they are for phones that can only just keep up, and every upgrade costs something — if wrong, a phone on Low sees no difference between the two versions; one column in `graphics.ts`.
Setup: Ruling: the new look is on at first in this version, and one switch turns all of it off — whoever opens this page wants to see it — if wrong, one word in `save.ts`.

## The switches

Switches: Ruling: an upgrade writes its part into the shader a material has already, after what that shader does by itself, instead of every material getting a new shader — then "all off" is the very text from before, under the very name — if wrong, the ten parts move into the materials' own files.
Switches: Ruling: every shader of a kind is handed the uniforms of all the upgrades of its kind, also of those that are off — three keeps a material's shaders and takes an old one up again without asking, with the uniforms of the last one — if wrong, a switch turned back on would show nothing.
Switches: Ruling: eight lit materials are not dressed (the bed of the sea, the gems and the star, the storybook's paints, the clouds, soap bubbles, the falls, the sleds in their race), each with its reason in `dressed.test.ts` — they are see-through, or a picture in a book, or have a light of their own — if wrong, one word each.
Switches: Ruling: on Low the card shows the one switch and says that the new look begins with Medium, instead of hiding it — whoever looks for it finds out why nothing changes — if wrong, one condition in `NewLook.tsx`.
Switches: Ruling: `tools/play/steady.js` stops the page's own clock and hands it frames of 16 ms — a play that is to come out the same twice cannot go by how fast this machine draws — if wrong, nothing: it is a check, not the game.
Switches: checked: with everything off, ten seconds on foot in Rainbow Forest, in a kart in the Canyon Cup and swimming at Lagoon Reef came out the same as in the finished polish (9bff1b7) to the last of 3,338, 66,048 and 3,038 numbers on High, the race on Low as well; and of 129,600 dots of the picture at the end of each, none differs.
