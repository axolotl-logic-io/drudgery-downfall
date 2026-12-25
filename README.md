# Drudgery's Downfall

A web app that turns doing tasks and brainstorming into an adventure.

## Prerequisites

- [mise](https://mise.jdx.dev/)
- Docker with Compose, running

## Set up

From the repository root, run:

```sh
mise trust
mise install
mise run setup
```

## Start

```sh
mise run dev
```

The site runs at <http://localhost:3000>. To sign in, run `mise run sign-in-link` in a second terminal and open the link it prints.

## Development databases

Each checkout has its own development database. The main checkout uses `pb_dev`. Every other git worktree starts with an empty one.

`mise run setup`, `mise run dev` and `mise run sign-in-link` migrate the checkout's database first. The database can have a migration that the checkout lacks or has changed, for example after you switch branches. In a worktree, the task then erases the database and migrates it afresh. In the main checkout, the task stops and keeps the data. To erase the data yourself, run `mise run db:reset`.

To list the databases of worktrees that no longer exist, run `mise run db:cleanup`. To drop them, run `mise run db:cleanup --drop`.

## Where code goes

A `features/` folder holds one folder per feature. A feature has the same name everywhere.

```text
src/
  app/              Next.js routes only
  components/
    base/           components that know nothing about the app
    features/
  {folder}/         each folder below can have these:
    features/
    shared/         code that no feature owns

  actions/          Server Actions
  hooks/            React hooks
  server/           database, email, and Zotero
  rules/            the game's logic, as plain functions
  data/             the game's data
  domain/           types and schemas
  copy/             the words people read
  constants/        limits and other fixed values
  util/             small plain functions

scripts/            commands behind the mise tasks
lint/               this project's own Biome rules
drizzle/            database migrations
storybook/          stories, for design review

tests/
  runners/
    {folder}/       each folder below can have these:
      features/
      global/       tests that no feature owns
      shared/       helpers for these tests

    vitest/node/    plain functions
    vitest/server/  server code, with a real database
    vitest/browser/ interaction with components
    vitest/shared/  helpers for more than one of the three
    playwright/     what only the built site can show
    shell/          the shell scripts
  shared/           helpers for every runner
```

## Import a module

Never start an import with `../`. The linter reports it. Use one of these paths instead:

- `./` for a file in the same folder or below it.
- `@/` for a file in `src/`, such as `@/rules/features/health/battle.ts`.
- `#` for a path from the repository root, such as `#tests/shared/scratch-directory.mts`.

Node, Next's config, Playwright's config and drizzle-kit can't read `@/`. A module that one of them loads, such as a script, imports from `src/` with `#src/`.
