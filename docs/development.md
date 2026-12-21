# Development

Run every command from the repository root. To list every task, run `mise tasks --all`.

## Development server

To use a port other than 3000, set `PORT` or run `mise run dev -- --port PORT_NUMBER`, where `PORT_NUMBER` is the port you want. `mise run sign-in-link` finds the running server's port on its own.

Every checkout shares one development database, which `mise run dev` makes and migrates. If a branch's migrations differ from the database's, `db:migrate` resets the database and its data is lost.

## Tests

```sh
mise run lint
mise run test
mise run test:e2e
```

- `lint` checks workflows with actionlint and zizmor, shell scripts with ShellCheck, and code with Biome, ESLint, TypeScript and React Doctor. It also checks whether the site's tables need a migration.
- `test` runs the script, repository, server, UI integration and story tests.
- `test:e2e` runs the Playwright helper tests, then the system and acceptance tests against one site build.

mise runs each task's suites in parallel. To run one suite, prefix its task with `//apps/web:`, such as `mise run //apps/web:test:server`. Every browser test runs in Chromium only.

The database tests need the servers that `mise run setup` starts. To restart them, run `mise run //apps/web:db:up`. Each database suite uses its own test database.

Each Playwright run keeps its diagnostics, including a trace of each failing test, under `apps/web/playwright-runs/RUN_ID/results/`, where `RUN_ID` names the run. To rerun only the failed tests of a run, pass `--last-failed --last-failed-file` followed by that run's `results/.last-run.json`.

## Migrations

To generate a migration after changing the tables in `apps/web/src/server/infrastructure/db/tables/`, run:

```sh
mise run //apps/web:db:generate
```

Include its output in the pull request. Don't change a migration that `main` already has: every merge into `main` applies its migrations to production, and the release refuses to migrate when an applied file or its `_journal.json` entry changes. The `lint` check fails a pull request that changes one. To restore a migration to what production applied, label the pull request `applied-migration-repair`.

Drizzle Kit generates the next migration from the latest schema snapshot in `apps/web/drizzle/meta/`. The migrator uses the SQL files and `_journal.json`. If Drizzle's upgrade tooling asks for pruned snapshots, restore them from Git.

## Storybook

To start Storybook on port 6006, run `mise run //apps/web:storybook`. To build the static site into `apps/web/build/storybook/`, run `mise run //apps/web:storybook:build`; the lint workflow runs this build.

Stories live under `apps/web/storybook/` and mirror the component paths under `src/`. Each story file covers every component that its source file exports. Shared story data lives in `storybook/fixtures/`. The Vite plugin in `.storybook/server-actions-plugin.ts` replaces the `"use server"` modules under `src/actions/` with mocks.

`mise run //apps/web:test:stories` renders every story in Chromium. A story fails when it throws, when its `play` function fails, or when axe-core finds an accessibility violation. To leave one axe-core rule out of a story, set it in the story's parameters and say why beside it:

```tsx
parameters: {
  a11y: { config: { rules: [{ id: "RULE_ID", enabled: false }] } },
},
```

`RULE_ID` is the axe-core rule's ID, such as `color-contrast`.

## Continuous integration

Open pull requests directly into `main`. Branch protection requires `lint`, `test-repository`, `test-scripts`, `test-server`, `test-ui-integration`, `test-playwright-helpers`, `test-built-site` and `preview`. The built-site tests run in two Playwright shards, and `test-built-site` passes only when both pass.

For pull requests from branches in this repository, the `preview` job builds the proposed merge and smoke-tests it in Vercel's Preview environment. Pull requests from forks skip it. A merge into `main` starts the [Release workflow](../.github/workflows/release.yml).

Test jobs upload `test-timings-*` artifacts, and failed browser test jobs also upload a Playwright report. GitHub Actions keeps these artifacts for 30 days.

To add a required job, update the required checks for `main`. If the job lives in a new workflow, also add the workflow to `scripts/ops/required-checks.ts`. To compare branch protection with the workflow jobs, run:

```sh
mise run ops:required-checks
```

## Dependency audit

The Dependency audit workflow checks the npm lockfile daily and when a lockfile change reaches `main`. It opens or updates an issue when npm reports a vulnerable dependency. GitHub also reviews dependency changes in each pull request. To audit the lockfile locally, run `mise run audit:dependencies`.

## Production database

To query production, sign in with `vercel login`, then run:

```sh
mise run ops:link
mise run ops:env production
mise run ops:query production "select count(*) from quests"
```

- `ops:link` links the checkout to the `drudgery-downfall` Vercel project.
- `ops:env` saves the environment's variables to a private file outside the checkout.
- `ops:query` runs one SQL statement in a read-only transaction and prints the rows as JSON.

`ops:env` and `ops:query` also accept `preview` and `development`. These tasks use your own Vercel login. GitHub Actions uses separate credentials in its deployment environments.
