# Ledger: Storybook Castle (world 17)

Plan: `docs/superpowers/plans/2026-12-23-storybook-castle.md`

Setup: base is bf52c0b (`claude/worlds-13-15-joined`); `origin/main` had nothing newer.
Setup: Ruling: Royal Orders is played on the pony in a riding meadow, not at a table in the hall — older children want more games with full control, and doing what a sentence says with the reins in hand is the reading itself; the hall holds the tapestry — if wrong, one rules file and one camera.
Setup: Ruling: words that join are on the shutters of the helping job, not a game — six games is what a world has — if wrong, the words come off the shutters.
Setup: Ruling: the friends in the race move along the course and do not ride by the pony's full rules — they can never be stuck or crash, and they can wait — if wrong, `gallopRace.ts` alone.
Task 1: complete — the ground of the castle: moat, ford, course, brooks, hill; 12 tests; breaks 2 of 2 caught.
Task 2: complete — everything placed by hand, the scenery, and the castle in the lists of worlds; 28 tests more; breaks 17 of 17 caught. `origin/main` had nothing newer at the start of phase A.
Task 2: Ruling: the moat is the same width all round, with its inner corners rounded less than the plan said — with rounder ones the castle's corner towers would have stood on the bank — if wrong, one number in `sites.ts`.
Task 2: Ruling: the brooks rise at springs of their own in the park and run to the sea — the moat lies lower than the park, so no brook could run out of it — if wrong, the two lines in `sites.ts`.
Task 2: Ruling: the stepping stones are always three rows of three, and a pair of letters that make one sound is one stone — every word is then three hops — if wrong, the rows in `layout.ts`.
Task 2: Ruling: the giant books to climb stand by the east wall of the courtyard, not in the library — there they would hide the game's shelf — if wrong, one site.
Task 2: Ruling: the library is the castle's fourth corner tower, and it and the great hall are open to the south — the camera follows from the south and must see in — if wrong, their walls.
Task 2: Ruling: the orchard's fifteen apple trees are placed by hand and nothing else grows on the hill — its top is a place to look out from and to land on — if wrong, one list.
Task 3: complete — Domino's own rules (`logic/pony.ts`): four gaits, turning, stepping back, leaps asked for in good time or late, stepping over; 30 tests; breaks 22 of 22 caught.
Task 3: Ruling: every press before the very edge of a jump gives a leap, a late one without the burst of speed (the plan had "later than 0.24 s is too late") — a press is never a dead button — if wrong, `PONY.late` and the rule for a clean leap.
Task 3: Ruling: the ford is wider, with its stones in the south half and an open lane for the pony, and the west gate, north gate and small bridge are wider — she needs room of her own beside the stones — if wrong, `sites.ts`.
Task 3: Ruling: she never stands on top of a jump and will not step back over one — a pony balancing on a hedge looks wrong and could be stuck there — if wrong, two rules in `pony.ts`.
Task 4: complete — the castle as a place to ride (`logic/castleSite.ts`), riding free (`logic/freeRide.ts`), Domino as the castle's vehicle, her events in the store; 22 tests; breaks 25 of 25 caught (3 of them after the tests were made to notice).
Task 4: Ruling: the brooks can be leapt anywhere along them, not only where the course crosses — a child who rides freely meets them everywhere — if wrong, `FREE_HURDLES` in `layout.ts`.
Task 4: Ruling: she waits beside the stables looking along the way round, not at the stable doors — a child who only holds Go then joins the course in its own direction, and it keeps the shared test that every vehicle has thirty-five clear metres ahead — if wrong, `PONY_SITE`.
Task 4: Ruling: the three stars over hedges hang 10 cm lower than planned — so that a leap at every gait, asked early or late, reaches them — if wrong, `HEDGE_STAR` in `layout.ts`.
Task 4: Note: that a friend's talk brings her to a stand is tested here with the settings open; the friends have no words until task 14, and the same test with a talking friend belongs there.
Task 5: complete — the Castle Gallop (`logic/gallopRace.ts`), arches with a pace word over the course, pretend riders (`test/castleGames.ts`); 20 tests; breaks 28 of 28 caught (4 of them after the tests were made to notice).
Task 5: Ruling: nine arches stand over the course, one with a golden shoe at the start and eight with "canter" or "gallop" on a banner before and after the sharpest bends — reading them is worth something, because flat out she runs wide of those bends — if wrong, `ARCHES` in `layout.ts`.
Task 5: Ruling: at a gallop she turns in a circle of twenty metres, where the plan had thirteen — with the tighter one nothing was ever gained by easing off — if wrong, `PONY.turn.gallop`.
Task 5: Ruling: the friends ride at shares of the child's own pace, never faster than their best, wait when they are well ahead and make way for Domino — good riding wins, a steady canter comes second to fourth, and a child at a tenth of the speed or standing still half the time comes first at least once in three races (measured with pretend riders) — if wrong, `GALLOP`.
Task 5: Ruling: there is no count of tries and no rematch: any place finishes the round and is cheered — the hub has no number of tries to give, and the help is in how the friends ride — if wrong, one field.
Task 5: Ruling: Domino eases in right behind another pony instead of riding into it, and a friend in her place moves over — nobody bumps and nobody is pushed — if wrong, `easedIn` and `apartFrom`.
Task 5: Note: the commit of the Gallop had two failing tests in `castleStore.test.ts` (the first arch's post stood in the way a pony takes from the stables); put right in the commit after it, with the first arch eight metres nearer the start.
Task 6: complete — Royal Orders (`logic/royalOrders.ts`), and what the castle's word games share (`logic/castleGame.ts`: told again every twelve seconds); 25 tests; breaks 23 of 23 caught (4 of them after the tests were made to notice, and one rule taken out because nothing needed it).
Task 6: Ruling: what is shared by the word games is built here, not in task 7, and uses the clockwork of the harbour's quay games (`quayGame.ts`) — it is the same: turns, rests, help after two tries or 25 seconds — if wrong, one small file.
Task 6: Ruling: jumping a fence on the way to a place, and standing still before a jump, are not answers at all — a child may play in the meadow and may stop to read — if wrong, one line in `did`.
Task 6: Ruling: where two places share ground (next to the barrel, in front of the shed) either is right when it is the one asked for — both are true — if wrong, the boxes in `ORDER_PLACES`.
Task 6: Ruling: she begins at the south edge of the meadow looking north, not beside Tabitha — everything an order can name is then before her — if wrong, `ORDERS_START`.
