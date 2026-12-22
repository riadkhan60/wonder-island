# Wonder Island

An original 3D browser game for children aged 4 to 8: a bunny called Milo explores an island of
worlds, each with friends to meet, little ones to bring home, stars and gems to find, helping jobs,
a music box and learning games. Next.js, TypeScript, Three.js through React Three Fiber, Zustand,
Tailwind, Howler. `README.md` describes the whole game; `AGENTS.md` has a warning about this
version of Next.js that applies to every change.

If you were asked to build a new world, read `docs/builders/BRIEF.md` next, then the file for your
world in `docs/builders/worlds/`.

## Rules that never bend

- Child safety: no violence or deaths, nothing that hurts or frightens, no stressful countdowns or
  visible timers, no advertisements or purchases, no personal data, no requests to any other site.
  Unlimited attempts at everything; nothing a child has earned is ever lost; a child is never told
  they are wrong (say what happened and what to try); a child can always leave a game and is never
  trapped anywhere. Sounds are soft, with nothing sudden or loud.
- Everything is original: no recreation of an existing game, character, tune or look.
- Never say or write that real children tested the game.
- Made for mid-range Android phones: reuse geometry and materials, merge and instance, write
  per-frame changes through refs in `useFrame` (never React state per frame), honour the graphics
  quality setting.

## How the code is organised

- `src/game/**` is the game's rules and data: plain TypeScript, no React, no Three.js scene code.
  It never imports from `src/components/**`.
- `src/components/canvas/**` draws the 3D scene; `src/components/ui/**` is the interface on top.
- One folder per world: `src/game/world/<id>/` (data) and `src/components/canvas/worlds/<id>/`
  (scene). Rules of the games are in `src/game/logic/`.
- Two files in one folder may not have names that differ only in capital letters (a test checks).

## How to work here

- Test first, always: write the test, watch it fail for the right reason, make it pass. Then break
  the new code on purpose (`tools/breaks/break.py`) to prove the test notices; a break no test
  catches is a gap to close.
- Tests are Vitest in a node environment (`src/test/setup.ts`); helpers for models, colours and
  places are in `src/test/`. A long scan passes its own time limit as the last argument.
- Look at what you build in the running game (`tools/README.md`), at phone sizes and with touch,
  and look at the pictures yourself before saying anything works.
- Comments are plain and descriptive: what a thing is and why, in everyday words. British spelling,
  as the rest of the code.
- TypeScript is strict. No `.at()`, no `findLastIndex`, no regular-expression `s` flag, no hooks
  called conditionally, never change a value a hook returned. No Prettier: match the file you are
  in. Lines in `README.md` wrap at about 100 characters.
- No new dependencies. Playwright and its browser come with the cloud container: never install them.

## Commands

```bash
pnpm install                              # once, in a fresh checkout
pnpm dev                                  # the game at http://localhost:3000 (test hooks are on)
npx vitest run <path>                     # some tests
npx vitest run --maxWorkers=3             # every test (a few minutes)
npx eslint .                              # lint: must be clean
npx tsc --noEmit -p .                     # types: see the brief for the count the base starts with
node tools/play/play.js <scenario> 1280 720   # play the running game and take pictures
```
