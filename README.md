# Drudgery's Downfall

Drudgery's Downfall is a web app that turns doing tasks and brainstorming into an adventure. Production runs at <https://drudgery.fun>.

## Local development

Install mise and Docker with Compose, then start Docker. From the repository root, run:

```sh
mise trust
mise install
mise run setup
mise run dev
```

Run `mise run sign-in-link` in a second terminal in the same checkout and open the printed link to sign in. The developer account comes with an example garden grimoire that has one-off and recurring tasks, ideas, notes, tallies, and dates. Running the command again keeps your edits. The development server runs on port 3000. To use another port, set `PORT` or run `mise run dev -- --port PORT_NUMBER`, where `PORT_NUMBER` is the port you want. `sign-in-link` finds the port of the running server on its own.

Every checkout shares one development database, which `mise run dev` makes and migrates. If a branch's migrations differ from the database's, `db:migrate` resets it and its data is lost. `mise tasks` lists every task.

## Tests

```sh
mise run lint
mise run test
mise run test:e2e
```

`mise run lint` checks workflows with actionlint and zizmor, shell scripts with
ShellCheck, and repository and app code with Biome, ESLint, and TypeScript. It
also checks whether the site's tables need a migration. To generate one, run
`mise run //apps/web:db:generate` and include its output in the PR. Drizzle Kit
0.x uses the latest schema snapshot in `apps/web/drizzle/meta/` to generate the
next migration. The migrator uses the SQL files and `_journal.json`. Restore
pruned snapshots from Git if Drizzle's upgrade tooling asks for them.

GitHub also reviews dependency changes against the PR base.

The **Dependency audit** workflow checks the npm lockfile daily and on lockfile
changes pushed to `main`. It opens or updates an issue when
npm reports vulnerable dependencies. Run `mise run audit:dependencies` to
audit the lockfile locally.

`mise run lint` includes React Doctor. `mise run test` runs the script,
repository, server, UI integration and story tests. `mise run test:e2e` runs
the end-to-end Playwright tests: the Playwright helper tests, then the system
and acceptance tests against one site build. mise runs each task's suites in
parallel. The database
tests need the servers that `mise run setup` starts. To restart them, run
`mise run //apps/web:db:up`. Each database suite
uses its own test database.

If a suite fails, run the rerun command it prints. After fixing the
failures, run the task again.

GitHub Actions runs lint, repository tests, script tests, server tests, UI
integration tests, built-site tests, and migration upgrades in separate
workflows. The Built-site tests workflow runs system and acceptance tests
across two Playwright shards. The `test-built-site` check requires both shards
to pass.

Open an individual job for its test output. Download the `test-timings-*`
artifacts for JSON reports, including one report per Playwright shard.
Failed browser tests also publish a Playwright report per failed shard or
Vitest browser attachments. Actions keeps these artifacts for 30 days.

### Required checks

Open pull requests directly into `main`. Branch protection applies to everyone
and requires `lint`, `test-repository`, `test-scripts`, `test-server`,
`test-ui-integration`, `test-playwright-helpers`, `test-built-site`,
`migration-upgrade`, and `preview`.

CI runs the full suite.
For pull requests from branches in this repository, the `preview` job builds
and smoke-tests the proposed merge in Vercel's Preview environment. Pull
requests from forks run CI and skip the preview job.

A merge into `main` starts the production [Release workflow](.github/workflows/release.yml).
Follow the release from the repository's Actions tab.

For a new required job, update the required checks for `main`. If the job
lives in a new workflow, add the workflow to `scripts/ops/required-checks.ts`.
When replacing required checks, wait for the new checks to report on the
rollout pull request, then update branch protection before merging it.
To compare branch protection with the workflow jobs, run:

```sh
mise run ops:required-checks
```

## Production database

After signing in with `vercel login`, run these commands from the repository root:

```sh
mise run ops:link
mise run ops:env production
mise run ops:query production "select count(*) from quests"
```

`ops:link` links the local checkout to the `drudgery-downfall` Vercel project.
`ops:env` saves the environment variables to a private file outside the checkout.
`ops:query` uses that file to run one SQL statement in a read-only transaction and prints the rows as JSON.
`ops:env` and `ops:query` also accept `preview` and `development`.

The Vercel operations tasks use your local `vercel login` and Vercel project settings. GitHub Actions uses separate deployment credentials, stored in its GitHub deployment environments. The `ops:required-checks` task uses your local `gh` login to read the checks required on `main`.
