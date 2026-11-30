# geometry_editor

Computational-geometry editor / visualizer for competitive programming (React + Vite + TypeScript + Tailwind + Canvas). Sister project of `graph_editor` (D:\PTHung\Programming\Projects\graph_editor), from which the stack, theme, undo history and share-link ideas are borrowed.

Paste a test case (points, segments, polygons, circles), see it on the plane, run an algorithm, drag shapes, and copy it back out.

## Commands
- `npm run dev` — dev server
- `npm test` — Vitest (run before every commit)
- `npm run build` — `tsc -b && vite build`
- `npm run lint`

## Design rules
- **The input text is the single source of truth.** The scene is always parsed from the text; dragging rewrites the matching line of the text; undo/redo stores text snapshots. Never keep a second copy of shapes in state.
- World coordinates have **y pointing up**; only `canvas/viewport.ts` converts to screen space.
- Prefer exact integer arithmetic (`cross`, `dist2`) when coordinates are integers; use `EPS` from `geometry/vec.ts` only for non-integer input.
- Algorithms are described as data in `algorithms/algoRegistry.ts` (name, keywords, gate + reason, `run(scene) → Overlay`), help text in `algoInfo.ts`.

## Workflow
- Remote: `origin` = https://github.com/hungg261/geometry-editor.git. Work on a branch and open a PR into `main`; never push straight to `main`.
- One branch and one PR per feature group, with its tests and README changes in the same PR; merge before starting the next group.
- Commit messages: `feat:` / `fix:` / `docs:` / `test:` / `chore:` / `refactor:` prefixes.
- Run `npm test`, `npm run lint` and `npm run build` before committing (lint is clean; keep it that way).

## CI
`.github/workflows/ci.yml` runs lint, test and build on every push and PR to `main`. `.gitattributes` keeps LF line endings in the repository.

## Docs must ship with the feature
A user-visible change is not done until `README.md` matches it, in the same commit/PR. Strings in the README must match the UI labels (`algoRegistry.ts`, `algoInfo.ts`). Only reference screenshots that exist in `screenshots/`.

## Language
UI and docs are English only. No translations, no language toggle.
