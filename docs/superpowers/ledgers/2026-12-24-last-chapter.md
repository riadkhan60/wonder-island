# Ledger: The Last Chapter: The Big Rescue

Plan: `docs/superpowers/plans/2026-12-24-last-chapter.md`. Design: `docs/superpowers/specs/2026-12-24-last-chapter-design.md`.

- Before the first task. The request was: "and aftert that there will the last chapter that he saves every single animals and brings to the plain land".
  Ruling: "the plain land" is read as the plane island, Skylark Airfield, which came right before in the same conversation as "a plane world" — if wrong, only where the party is changes (`Destination`, `party.ts`); this reading was told to the person who asked.
  Ruling: a chapter of its own and not a twentieth island: no stars, gems or games of its own — it is to be the end, and it asks for what the nineteen islands have taught — if wrong, the counts of worlds stay as they are and nothing has to be taken back.
  Ruling: nobody is in danger; what the animals are saved from is a sleepy cloud on every island, which nobody can see out from under — the game is for children of four to eight and has no harm in it anywhere — if wrong, the words are in `words.ts`.
  Ruling: from the seventh island on a cloud has four snores and from the thirteenth three, since everybody who is aboard helps to wake it — eighteen times the same five would be long for a small child — if wrong, `snoresOf` in `snores.ts`.
  Ruling: the sea is small enough that two neighbouring islands are five seconds apart (rings of 130 and 245 m, not 150 and 290 as in the first sketch) — an empty sea is dull to fly over — if wrong, `RINGS` in `sea.ts`.
  Ruling: what is saved is kept in `progress.chapter`, not `progress.rescue` — the saving rules know a save from before the second island by a field called `rescue`.
