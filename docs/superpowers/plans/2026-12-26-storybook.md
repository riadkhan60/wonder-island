# Everybody's Storybook: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan
> task by task.

**Goal:** a storybook inside the game with a page for every animal: picture, profile and story.

**Architecture:** words and rules in `src/game/storybook` (plain data, tested without a browser); the
pop-up picture in `src/components/canvas/storybook` (a small second R3F canvas, on demand); the book's
screen in `src/components/ui/storybook` (loaded when it is first opened; the ledger says why that was
given up). What has been read is kept in
the progress store beside the progress.

**Tech stack:** as the game; nothing new is installed.

**Spec:** `docs/superpowers/specs/2026-12-26-storybook-design.md`

## Global constraints

As in `CLAUDE.md` and the design's rules. Test first; every rule gets a deliberate break.

## Review focus

- A device without a voice, or with "Read aloud" switched off: the page has no button that does
  nothing.
- A browser that refuses the second WebGL context: the page still has a picture and all its words.
- The book closed, the page turned or the tab hidden while a page is being read, or while the picture
  is still being made: nothing goes on talking, nothing is left behind, no error.
- A save with ids of pages that do not exist, or no storybook in it at all.
- Short, narrow and very wide windows, large text sizes: every word can be reached, no button hangs
  over the edge.

## Tasks

### Task 1: what a page is

`src/game/storybook/types.ts`, `pages.ts` (order, `pageOf(who)`, `nextPage`, `previousPage`),
`family.ts` (`familyOf(who)`), `spoken.ts` (`spokenPieces(page)`), `marks.ts` (what has been read and
where the book was closed; `sanitizeMarks`), `things.ts` (the names of what can stand in a picture),
and the first chapter, `chapters/forest.ts`, with Milo.
Tests: everybody of a finished chapter once and in order; every name in a picture, every best friend
exists; lengths; every fact and title once; pieces in reading order; marks survive anything.

### Task 2: reading a page aloud

`voice.read(pieces, { onPiece, onEnd })`: one utterance after another, with the on-device voice;
`stop()` ends it; a browser that never says "ended" does not hang it; whoever speaks meanwhile ends it.

### Task 3: the picture

The forest's and the snow's own models move into `models.ts` files. `canvas/storybook/`:
`things.ts` (a builder for every name), `cutOuts.ts` (paper cut-outs of the castle's word pictures),
`figures.ts` (everybody and Milo, at a size for the page), `scene.ts` (where everything stands, how it
rises, what the camera sees, all plain numbers), `Stage.tsx`.
Look at every page's picture.

### Task 4: all the other chapters

`chapters/<island>.ts` for the other eighteen, with the tests of Task 1 over all of them, and a test
that nobody is missing.

### Task 5: the book

`ui/storybook/Storybook.tsx` (window, keys, swipe), `Contents.tsx`, `Page.tsx`, `Profile.tsx`,
`useReading.ts`; `styles/storybook.css`; panel `"storybook"` in the store, buttons on the title screen
and the pause card; sounds; the island rests while the book is open; `book` in the progress store.

### Task 6: finish

Plays on phones and desktop and in the strict frame, deliberate breaks, a fresh reviewer and one fix
pass, README with pictures and numbers, whole suite, both builds, push, the playable page, the zip.
