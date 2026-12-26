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

A `features/` folder holds one folder per feature. A `shared/` folder holds code that no feature owns.

```text
src/
  app/              Next.js routes only
  actions/          Server Actions
  domain/           types and schemas
  rules/            the game's logic, as plain functions
  data/             the game's data
  i18n/             next-intl setup

  client/           components and hooks, for the browser
    base/           components that know nothing about the app
    features/       each feature's components and hooks
    shared/         hooks that no feature owns
      constants/
      features/     small plain functions for one feature
      utils/

  server/           database, email, and Zotero
    constants/
    features/
    shared/         code that no feature owns

  shared/           small plain functions that client and server both use
    constants/      limits and other fixed values
    features/

messages/           the words people read
scripts/            commands behind the mise tasks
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

## Edit the text

`messages/en.json` holds the words people read, and [next-intl](https://next-intl.dev/docs/usage/translations) puts them on the page. To change a text, search this file for it and edit it there.

- `{name}` marks a value that the code fills in. Keep its name the same.
- `{count, plural, one {# task} other {# tasks}}` picks the form that fits the number, and `#` shows the number.
- `<link>words</link>` marks words that the code turns into a link or other element. Keep the tags.

To add a text, add a key to the file. Then read it with `useTranslations` in a component or hook, or with `getTranslations` in an async component or a Server Action. The type check in `mise run lint` reports a key that doesn't exist, but it doesn't check the values passed to a message.
