# Friendship Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A huge open plain on which all 218 animals follow Milo as one cluster, gather round him, answer what he does, and open a flower picture as they run.

**Architecture:** A third stage `"field"` of the chapter. Pure rules under `src/game/chapter/` (ground, places, crowd, formations, flowers, stage), drawn by `FieldScene.tsx` with the crowd meshes, stock and shadows the party already has. Fast state (where everybody is, which flowers are open) lives in two objects of the scene; what words, buttons and the save need lives in the store.

**Tech Stack:** as in the project: Next.js, TypeScript, three, React Three Fiber, Rapier, Zustand, Vitest. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-25-friendship-field-design.md`

## Global Constraints

- "No violence or deaths. No stressful countdowns. No advertisements or in-app purchases. No personal data collection. Unlimited attempts at every puzzle."
- At most 150 draw calls and 400,000 triangles in any picture, high graphics, 1280×720.
- `src/game` never imports `src/components`; no test in `src/game` imports `three`.
- The camera never rolls and never turns faster than 180 degrees a second but for a cut.
- Tests first; every test seen to fail; a mistake put in on purpose that no test notices is a gap to close.

## Review Focus

1. Milo is steered into the thickest crowd, or stands in it: he is never held up, and nobody stands in him.
2. The page is left and opened again, or the menu is opened, in the middle of a shape, a hug, a line or a finished picture: nothing is lost and nobody is stuck in a shot of the camera.
3. A slow phone (12 pictures a second) and a fast one (144): the crowd neither shakes nor falls behind.
4. An old save, a save with a broken flower string, a save from after a picture was finished.
5. Families whose shapes are not ready for a long time: the field works with whoever is there.

### Task A: the place

**Files:** create `src/game/chapter/fieldGround.ts`, `src/game/chapter/fieldPlaces.ts` and their tests.

**Interfaces:** produces `fieldHeight(x, z)`, `fieldCoast(angle)`, `FIELD = { start, roam, flowers }`, `FIELD_WORLD: World`, `FIELD_START`, `FIELD_TREES`, `OBSTACLES: readonly { x, z, radius }[]`.

- [ ] Test: dry and nearly level (no slope over 10 degrees) everywhere within `FIELD.roam`; sea beyond the coast; nothing stands within 60 m of the middle but balloon and signpost; Milo reaches every part of the plain; the world keeps the id `airfield` and has no stars, friends, jobs or little ones.
- [ ] Make it pass. Commit.

### Task B: everybody follows

**Files:** create `src/game/chapter/fieldCrowd.ts`, `src/game/chapter/formations.ts` and their tests; `scripts` for pictures from above stay outside the repository.

**Interfaces:** produces `class FieldCrowd { figures; at(id); go(field, milo, dt) }` with `Follower { who, x, y, z, yaw, speed, hop, stride, lift, asleep, here }`; `RANKS`, `ringPlaces`, `SHAPES: Record<ShapeName, …>`, `rowsBehind`.

- [ ] Tests, with a pretend child who runs, turns, runs back, circles and stops at 12, 30, 60 and 144 pictures a second: after three seconds of straight running everybody is within 17 m of him and none is more than 4 m ahead; nobody stands in him; nobody overlaps a neighbour by more than a fifth of both; three and a half seconds after a stop everybody is in place, looks at him, and does not move more than 2 cm in a second; the clearing round him is free; on every side of him somebody stands; a step of 0.8 m moves nobody; nobody in the lane ahead of him; nobody in the sea, the balloon or a tree; line two by two on his own way; each shape has everybody in it and can be told from the others; a hug is closer than standing round; a dragonfly is above every head.
- [ ] Make it pass. Look at it from above. Commit.

### Task C: what happens there

**Files:** create `src/game/chapter/field.ts`, `src/game/chapter/flowers.ts`, `src/game/chapter/flowerPictures.ts`; change `chapter.ts`, `words.ts`, `gameStore.ts`, `events.ts`, `progression.ts`, `save.ts`, `balloonCard.ts`, `dialogs.ts`.

**Interfaces:** produces `FieldState`, `newField(now)`, `tickField(before, now, input) → { state, events }`, `callAll(field, call)`, `fieldShot(field, aspect, calm)`; `Meadow { open(x, z), share, pack(), bloom }`; `PICTURES`; `progress.chapter.field`.

- [ ] Tests: families come one after another when they are ready; the four calls and how each ends; naps and waking; whose name is said; a picture is finished once enough of it is open and the next one begins; packing and unpacking; old and broken saves; the ticket opens at the right time; the way back is always open.
- [ ] Make it pass. Commit.

### Task D: the picture

**Files:** create `FieldScene.tsx`, `fieldLook.ts`, `fieldFlowers.ts`, `fieldShown.ts`, `fieldThings.ts` under `src/components/canvas/chapter/`; change `ChapterScenes.tsx`, `chapterWork.ts`, `CameraRig.tsx`, `crowdMeshes.ts`, `pointer.ts`.

- [ ] Tests on geometry, sizes, draw calls, what is shown for each state; then the running game at phone sizes, looked at. Commit.

### Task E: the screen

**Files:** create `src/components/ui/chapter/FieldOverlay.tsx`, `fieldView.ts`, `src/styles/field.css`; change `GameUI.tsx`, `Hud.tsx`, `WorldPicker.tsx`, `TheEnd.tsx`, `StickerBook.tsx`, `Stickers.tsx`.

- [ ] Tests on what is on the screen when; then every window size of `SCREENS`. Commit.

### Task F: the sounds

**Files:** change `scripts/generate-sounds.mjs`, `chapterSounds.ts`, `director.ts`, `audio.ts`; add the files.

- [ ] Tests: every event has a sound that exists; the tune is in C major and loops without a gap. Commit.

### Task G: the end of it

- [ ] A play of the whole part in the running game (mouse, keys, touch; wide and upright), pictures looked at; the cost measured; mistakes put in on purpose; a fresh reader; README, ledger, both builds, main, the page, the zip.
