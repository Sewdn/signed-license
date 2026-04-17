# signed-license (monorepo)

Internal workspace packages use the **`@signed-license/*`** scope (development only; not tied to your npm username). **Registry publication** uses **`@sewdn/signed-license`** and **`@sewdn/signed-license-cli`**, produced by a staging build under **`.npm-publish/`** — see below.

**End-user documentation** for npm installs is in the package READMEs (they describe **`@sewdn/...`** names):

- [`packages/sdk/README.md`](packages/sdk/README.md) — SDK consumers
- [`apps/cli/README.md`](apps/cli/README.md) — CLI operators

Do not treat this root README as product documentation for npm users.

## Prerequisites

- **Bun** (see root `package.json` `packageManager` for the pinned version)
- **Node.js** ≥ 20 (tooling / types; some packages assume modern runtimes)

## Getting started

From the repository root:

```bash
bun install
bun run build
bun run test
```

Use **`bun`** for installs and scripts (`bun run`, `bun test`, `bunx`), not `npm`/`npx`, unless you have a specific reason.

## Workspace layout

| Path                         | Purpose                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `packages/sdk`               | Library: workspace name **`@signed-license/sdk`**                                 |
| `packages/svc-config`        | Shared typed config scaffold (`@signed-license/svc-config`)                       |
| `packages/typescript-config` | Shared TS configs (`@workspace/typescript-config`)                                |
| `apps/cli`                   | CLI: workspace name **`@signed-license/cli`**; global binary **`signed-license`** |

Workspaces are declared in the root `package.json` (`packages/*`, `apps/*`).

## Publishing to npm (`@sewdn/...`)

Do **not** run `npm publish` from `packages/sdk` or `apps/cli` — those packages are **`private: true`** and use **`@signed-license/*`** names.

1. Align **`version`** in **`packages/sdk/package.json`** and **`apps/cli/package.json`** (they must match).
2. Run **`bun run build:npm`**. This compiles the SDK and CLI, then writes **`.npm-publish/signed-license/`** and **`.npm-publish/signed-license-cli/`** with **`name`**: `@sewdn/signed-license` and `@sewdn/signed-license-cli`, and rewrites CLI `dist` imports from `@signed-license/sdk` to `@sewdn/signed-license`.
3. From the repo root (after **`npm login`** for the **`@sewdn`** scope):
   - **`bun run publish:npm:sdk`** → `npm publish .npm-publish/signed-license --access public`
   - **`bun run publish:npm:cli`** → `npm publish .npm-publish/signed-license-cli --access public` (publish the SDK first so the CLI’s dependency resolves).

The **`.npm-publish/`** directory is gitignored; it is only a publish artifact.

## Common tasks

| Task                    | Command (from repo root)                                                          |
| ----------------------- | --------------------------------------------------------------------------------- |
| Build all packages      | `bun run build` (Turbo)                                                           |
| Build SDK + CLI only    | `bun run build:publishable`                                                       |
| Stage npm packages      | `bun run build:npm` → **`.npm-publish/signed-license`**, **`signed-license-cli`** |
| Pre-release smoke       | `bun run release:check` (build, test, typecheck, npm staging)                     |
| Publish SDK (npm)       | `bun run publish:npm:sdk`                                                         |
| Publish CLI (npm)       | `bun run publish:npm:cli`                                                         |
| SDK typecheck           | `bun run typecheck`                                                               |
| Tests                   | `bun run test`                                                                    |
| Format                  | `bun run format` / `bun run format:check`                                         |
| Lint                    | `bun run lint`                                                                    |
| Dora index (code intel) | `bun run dora:index`                                                              |

To exercise the CLI **without** a global install:

```bash
bun run --cwd apps/cli src/index.ts --help
```

The packaged **`signed-license`** entry loads **`apps/cli/dist/index.js`**; run `bun run build` (or Turbo) so `apps/cli/dist` exists before using `apps/cli/bin/run.js`.

## Turborepo

`turbo.json` defines pipeline tasks (`build`, `test`, `lint`, etc.). Prefer **`bun run build`** from the root so dependency order is respected.

## Contributing

- Follow **`skills/git-commits/SKILL.md`** (Conventional Commits–style messages) when preparing commits.
- Broader agent and stack conventions: **`AGENTS.md`** at the repo root.
