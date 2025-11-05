# Repository Guidelines

## Project Structure & Module Organization
- Root `packages/` contains TypeScript source; key subpackages: `reactivity`, `runtime-core`, `runtime-dom`, and `shared`, each exposing its public API via `src/index.ts`.
- `scripts/dev.js` wraps esbuild to bundle individual packages and emits builds to `packages/<target>/dist`.
- Workspace dependencies are managed once at the root via `pnpm-workspace.yaml`; per-package `package.json` files add build metadata when needed.

## Build, Test, and Development Commands
- `pnpm install` syncs workspace dependencies (`pnpm@10.x` recommended to match the lockfile).
- `pnpm dev runtime-dom -f esm` launches the esbuild watcher for the `runtime-dom` package; swap `runtime-dom` for any package name and `-f` for `esm`, `cjs`, or `iife`.
- After bundling, load `packages/<target>/dist/<target>.js` in your sandbox or example page to validate emitted behaviour.

## Coding Style & Naming Conventions
- Author modules in TypeScript with ES imports/exports, 2-space indentation, and trailing semicolons as seen across `packages/reactivity/src`.
- Use `camelCase` for functions and helpers, `PascalCase` for components or factory creators, and `UPPER_CASE` for shared constants and flag maps.
- Maintain the existing bilingual commentary style: update Chinese notes for clarity rather than removing them, and add concise English summaries when introducing new concepts.

## Testing Guidelines
- Co-locate unit tests under `packages/<target>/__tests__/*.spec.ts`, mirroring the module name in the spec filename.
- Adopt Vitest (or an equivalent runner) and expose it through a root `pnpm test` script before merging; until automation exists, document manual verification performed with the dev watcher.
- Prioritise coverage for reactivity tracking paths, renderer patch branches, and DOM-specific modules to catch regressions early.

## Commit & Pull Request Guidelines
- Follow the conventional commit pattern (`type(scope): summary`) already present, keeping multi-step explanations in the body in either English or Chinese.
- Keep commits scoped to a single package or feature slice and mention any regenerated bundles (`packages/<target>/dist`) in the message body.
- Pull requests should link related notes or issues, list impacted packages, and enumerate commands executed (for example `pnpm dev runtime-core -f esm` plus any manual checks or tests).

"Always respond in Chinese-simplified"