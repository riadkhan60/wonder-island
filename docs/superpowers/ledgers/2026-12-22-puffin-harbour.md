# Ledger: Puffin Harbour (world 14)

Plan: `docs/superpowers/plans/2026-12-22-puffin-harbour.md`

Setup: base is `main` at c4a0eb4; `npx tsc --noEmit -p .` gives the town's 17 errors and one for `LayoutProps`, a type Next writes when the game first runs.
Setup: Ruling: the bay is a closed rounded rectangle with a drawbridge over its mouth — the boat is kept in by a smooth edge it slides along, and Milo can walk the whole ring — if wrong, the map must be opened at one side.
Setup: Ruling: banks slope down to the water as stone or grass, with wooden wharves over them where games are played — the ground is a height map that cannot have a wall, and a wharf is a deck the game already understands — if wrong, the quays need meshes of their own.
Task 1: complete — `npx vitest run src/game/world/harbour` green.
Task 2: Ruling: a star that hangs over the water has `ride: "sailing"`, and the shared star tests leave those out of "above walkable ground" and check them by a test of their own — the harbour's three water stars are caught from the boat — if wrong, the three move ashore.
Task 2: Ruling: the shared "never out at sea" test looks at what Milo stands on, decks included, not the bare ground — the jetty stars hang over a deck over deep water — if wrong, those two stars move.
Task 2: complete but for one shared test ("gives the mission friend no play mat…"), which waits for the games' registration in Task 11 — `npx vitest run src/game/world`: 1795 passed, 1 failed (that one).
Task 3: Ruling: `Vehicle` has an optional `own` (its own tick and hop-out), used by the boat alone; a boat asked to let Milo out sails itself to the nearest landing — he cannot swim, and must never be set down in deep water — if wrong, only `freeSail.ts` changes.
Task 3: complete — boat, harbourSite and vehicles tests green; breaks caught (one gap, the footbridge, closed).
Task 4: Ruling: the rivals are three small boats, Teacup, Marigold and Thistle, each with a gull at the tiller, not the harbour's friends — the friends stay at their places on the quay — if wrong, only their pictures change.
Task 4: Ruling: every place finishes the round; the buoy that ends a lap is the last one, and either side of a buoy will do — if wrong, one test and `marked()`.
Task 4: complete — `npx vitest run src/game/logic/sailingGames.test.ts` green.
Task 5: Ruling: a stop counts only with the go pedal let go, so bumping along the rock is no wrong answer — if wrong, one condition.
Task 5: complete — same file, green; breaks caught.
Tasks 6–9: Ruling: what the four quay games share (turns, rest, help after two tries or 25 quiet seconds, always finished) is in one file, `quayGame.ts`, with one test file `quayGames.test.ts` — if wrong, it can be split.
Tasks 6–9: complete — `quayGames.test.ts` green; breaks caught (one gap, crates enough for one more each, closed).
Task 10: Ruling: all four quay games can be played with the arrows and Space alone as well as by tapping: left and right pick, up and down put and take back, Space is the big button — if wrong, only `actionInput.ts` and each game's `press…`.
Task 10: complete — `activities`, `harbourGames` and `gameStore` tests green.
Task 11: Ruling: the harbour's words are in a file of their own, `harbourWords.ts`, which `actionWords.ts` hands over to — so the other worlds' sessions and this one do not write in the same long switch — if wrong, they move.
Task 11: complete — `harbourGames`, `dialogs`, `narration`, `minigames`, `celebrations` green.
Task 12: Ruling: `cupField.joining.test.ts` counts every world on the island (`WORLD_IDS`) rather than the Cup's worlds plus one, for the harbour is on the island and has not joined the Cup — if wrong, one line.
Task 12: complete — `progression`, `save`, `about` green; breaks caught.
Task 13: Ruling: a red-and-white beacon stands on the Rock, so that the shut square of the chart is seen to be shut — if wrong, one landmark and one solid go.
Task 14: Ruling: the wharves are open on the land side and railed or kerbed towards the water with keep-in walls, and the jetties are railed all round, even by the boat, for Milo is set down in the boat and on the jetty rather than walking there — if wrong, one wall each.
Task 14: Ruling: the crane's crate hangs still — a moving load over a child's head would need its own rules — if wrong, one animated piece.
Tasks 13–15: complete — `landmarks.test.ts` 38 green; breaks rail and vane caught; looked at from eleven places at 1280×720; 82 draw calls and 238,132 triangles from the quay.
Tasks 16–17: complete — friend, job, chime and music box model tests green; the net in place was seen only from a distance so far.
Task 18: Ruling: a boat has a wheel on a post, not a tiller, so that Milo's paws, the steering buttons and the way it turns agree — if wrong, `boats.ts` alone.
Task 19: Ruling: the camera is higher and further back in Captain's Compass, so that the squares are seen from the boat — if wrong, one shot.
Task 20: Ruling: Flora's board and table always stand by the market; the coins, crates and boats of the other three games are there only while they are played — if wrong, `quayKit.ts`.
Task 20: Ruling: poles with ropes to the boat mark its two ends on the wharf, for the boat lies lower and further off than the crates and would look shorter than it is — if wrong, two kinds of piece go.
Tasks 18–20: complete — `boats.test.ts` 12, `quayKit.test.ts` 17 green; breaks floor, wake, lean, unit, spare, digit, band caught; looked at 1280×720, 844×390 (touch) and 360×640 (touch); at most 66 draw calls and 217,242 triangles while sailing.

## Phase C: the screen over the games

Task 22 (first part): done — `npx vitest run src/components/ui src/components/canvas/worlds/harbour`: all pass; breaks light, way, flip, home and short caught. Seen in the running game at 1280×720, 844×390, 640×360 and 360×640.
Task 22: Ruling: the rules of the harbour's buttons, cards and chart are in `harbourPad.ts`, their drawing in `HarbourPads.tsx` and their look in `src/styles/harbour.css`, so the shared overlay only gains one entry for each — if wrong, three files move into three others.
Task 22: Ruling: the words of the two boat games ride low, by the steering, as at Sum Gates, to keep the number over the next buoy clear — if wrong, one line in `talkByButtons`.
Task 22: Ruling: the regatta's card names the compass way to the next buoy ("Buoy 1: east!") beside the arrow, so that Captain's Compass finds the words already heard — if wrong, one line of words.
Task 22: Ruling: on a phone held sideways the quay's buttons are smaller (never under 54 pixels) and in one row, and the friend's words sit close under the plate, so that the boats are seen — if wrong, one block of CSS.
Task 22: Ruling: tapping a boat at Fair Shares puts a crate in it, besides the buttons — if wrong, one hidden mesh goes.
Task 21: done — drawn on one sheet and looked at: seven faces, twelve badges, the puffling, six game pictures, the net, three icons. `npx vitest run src/components/ui`: all pass.
Task 21: Ruling: the harbour's portraits and pictures are in files of their own (`harbourFaces.tsx`, `harbourArt.tsx`), and the shared records gain one line each — if wrong, they are pasted in.

## Phase D: sound

Merged `origin/main` (962d873) at the start: no clashes.
Task 23: done — `npx vitest run src/game/audio`: all pass; breaks clink, cross, putter and settle caught (settle only after a test was added for it). Every sound file that was there before came out byte for byte the same.
Task 23: Ruling: the harbour's sounds are worked out in `harbourSounds.ts`, and the director only hands over to it — if wrong, one function moves.
Task 23: Ruling: the tune is a jig in F on a tin whistle and plucked strings, 24 seconds long, as loud as the other tunes (mean -19 dB, as theirs) — if wrong, one function in the generator.
Task 23: Ruling: Milo's boat has the kart's own hum, played lower and softer, rather than a file of its own — if wrong, one line and a file.
