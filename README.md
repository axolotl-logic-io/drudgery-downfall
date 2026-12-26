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

  cli/              the drudgery command
    base/           tables, options, and help that know nothing about the app
    features/       each feature's commands
    shared/         sign-in and requests to the site
    main.ts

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

## Use the command line

The `drudgery` command signs in to the site as you. Anyone with an account can use it.

To see every command, run `mise run drudgery`. To see the options of one command, put `help` first, such as `mise run drudgery help analytics export`.

To sign in, and save your own analytics records and the feedback that you sent, run:

```sh
mise run drudgery login
mise run drudgery analytics export
mise run drudgery feedback export
```

Each export saves one JSON file. If you are an admin, add `--all` to save the records or feedback of every account. After an update adds a command, you may need to run `mise run drudgery login` again to allow it.

On a computer without a browser, run `mise run drudgery login --device`. It shows a code to enter in a browser on another device.

The command uses the live site. To use a local site, set `DRUDGERY_SITE` to its address, such as `http://localhost:3000`.

To add a feature, list its commands in `src/cli/features/<feature>/commands.ts`, and add that list to `src/cli/main.ts`. Give the feature its own permissions in `src/shared/constants/cli.ts`, and add them to the saved `drudgery-cli` client in a migration.

## Edit the text

`messages/en.json` holds the words people read, and [next-intl](https://next-intl.dev/docs/usage/translations) puts them on the page. To change a text, search this file for it and edit it there.

- `{name}` marks a value that the code fills in. Keep its name the same.
- `{count, plural, one {# task} other {# tasks}}` picks the form that fits the number, and `#` shows the number.
- `<link>words</link>` marks words that the code turns into a link or other element. Keep the tags.

To add a text, add a key to the file. Then read it with `useTranslations` in a component or hook, or with `getTranslations` in an async component or a Server Action. The type check in `mise run lint` reports a key that doesn't exist, but it doesn't check the values passed to a message.

A change to the wording never needs a change to a test. Tests and stories that check the site's text read it by its key, with `t` from `tests/shared/site-text.ts`, and never repeat the words. The _Reworded text tests_ workflow rewords every message and then runs all the suites, so a test that repeats the words fails there.

To find such a test on your computer:

1. Commit your changes to `messages/en.json`.
2. Run `mise run test:reword`.
3. Run the tests.
4. Run `git checkout -- messages/en.json` to get the original text back.
