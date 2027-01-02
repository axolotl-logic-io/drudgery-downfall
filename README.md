# Drudgery's Downfall

A web app that turns goals and brainstorming into an adventure.

## Prerequisites

- Node.js 24. If you use [nvm](https://github.com/nvm-sh/nvm), `nvm install` reads the version from `.nvmrc`.
- Docker with Compose, running
- _Optional:_ [scc](https://github.com/boyter/scc), for `npx code-report`

## Start

From the repository root, run:

```sh
npm install
npm run dev
```

`npm run dev` starts the database server, migrates the checkout's database, and serves the site. The settings in `.env.development` are enough for local work. To override one, set it in `.env.local`.

The site runs at <http://localhost:3000>. To sign in, run `npx drudgery-db sign-in-link` in a second terminal and open the link it prints.

The first link for the developer account makes the account and fills it with sample data. The sample data has five active goals, and one each that is postponed, completed and retired. Each goal has repeatable and one-off subgoals, and a history that ends today. To change the sample data, edit `src/cli/drudgery-db/features/sign-in/sample/sample-goals.ts`. Later links leave the account as it is. To get fresh sample data, run `npx drudgery-db reset`, which erases everything in the checkout's database, then `npx drudgery-db sign-in-link`. To try signing up instead, run `npx drudgery-db sign-in-link EMAIL` with an address that has no account: `EMAIL` is that address.

## Preview the production site

To build the site and serve it as it runs in production, without the development tools, run:

```sh
npm run preview
```

It uses the checkout's development database, so `npx drudgery-db sign-in-link` works as it does with `npm run dev`. It serves the site on port 3000. To use another port, set `PORT` for both commands, as in `PORT=3001 npm run preview`. To see a change to the code, stop the preview and run it again.

Everything that checks or measures the running site uses a preview. `npm run preview -- --temporary` is for those programs: it serves an empty database on any free port, and drops the database when it stops. Within a checkout, only one preview can run at a time.

## Local databases

`compose.yaml` defines one database server, which every checkout shares. `npm run dev`, `npm run preview`, `npx measure-web-vitals`, and `npx run-bombadil` start it, and it keeps running afterwards. To start it yourself, run `docker compose up -d`. To stop it for every checkout, run `docker compose down`, which keeps the data.

Each checkout has its own development database. The main checkout uses `pb_dev`. Every other git worktree starts with an empty one.

`npm run dev`, `npm run preview`, and `npx drudgery-db sign-in-link` migrate the checkout's database first. The database can have a migration that the checkout lacks or has changed, for example after you switch branches. In a worktree, the command then erases the database and migrates it afresh. In the main checkout, the command stops and keeps the data. To erase the data yourself, run `npx drudgery-db reset`.

Each checkout also has its own database for temporary previews, which `npx measure-web-vitals` and `npx run-bombadil` use. Different worktrees can therefore run them at the same time.

To list the databases of worktrees that no longer exist, run `npx drudgery-db cleanup`. To drop them, run `npx drudgery-db cleanup --drop`.

To see every database command, such as the one that writes a migration, run `npx drudgery-db help`.

## Check your work

`npm run lint` runs every static check. It uses Docker to check the shell scripts and workflows.

## Measure the web vitals

Web vitals are measures of how fast a page loads and responds, and of how much it moves while it loads. `npx measure-web-vitals` starts a temporary preview and measures every page and the main interactions, on a slowed-down phone and on a desktop computer. It measures each one five times, and prints the medians. To install its browser first, run `npx playwright install chromium`.

The command uses Playwright to open the pages. A slow page never makes it fail, but a page that logs an error does.

To measure only some, name them:

```sh
npx measure-web-vitals --list
npx measure-web-vitals --page Goals /timer --interaction "go from Goals to a goal"
npx measure-web-vitals --page --profile phone
```

`--list` prints the names without measuring. `--page` and `--interaction` take a name, a page's address, or words that several names share. Without a name, each means all of its kind. A few pages only lead elsewhere or say that something is missing, so the command measures them only by name.

To see whether a change helps, measure before and after it:

1. Before the change, run `npx measure-web-vitals --save before`, with the pages and interactions that matter.
2. Make the change.
3. Run the command again with the same choices, and with `--save after --compare before`.

The comparison lists a metric as better or worse only when chance hardly explains the difference. That takes at least five runs. To find smaller changes, set a higher `--runs`.

The command saves its results in `web-vitals-runs/`, which Git ignores. Without `--save`, it replaces `last`. Other work on the computer slows the pages down, so leave the computer alone while it measures.

The times are for a warm server on the same computer. They can't show how long the deployed site takes to start after a quiet period.

| Metric         | Meaning                                                                  |
| -------------- | ------------------------------------------------------------------------ |
| TTFB           | Milliseconds until the first byte of the page arrives                    |
| FCP            | Milliseconds until the page first shows something                        |
| LCP            | Milliseconds until the page shows its largest part                       |
| CLS            | How much the page moves by itself, as a score                            |
| Blocking       | Milliseconds that long tasks keep the page from responding               |
| JS KB, HTML KB | Compressed download sizes                                                |
| Elements       | How many elements the page holds                                         |
| Rebuilt        | How many elements the page first showed and then replaced                |
| INP            | Milliseconds until the page shows a response to the slowest click or key |
| Input delay    | Milliseconds of INP before the page starts to respond                    |
| Done           | Milliseconds from the last click or key until the page stops changing    |

## Look for faults at random

[Bombadil](https://github.com/antithesishq/bombadil) clicks, types and scrolls at random, and checks after each action that nothing broke. `npx run-bombadil` starts a temporary preview, makes an account with sample data, and lets Bombadil use the site signed in to that account. It needs Google Chrome or Chromium. To use another copy of either, set `CHROME` to its program file.

The command runs for five minutes. To choose another time, use `--time-limit`, as in `npx run-bombadil --time-limit 30m`. To watch the browser, add `--headed`. To stop early, press Ctrl+C once, and wait for the command to drop its database.

The command fails if a page answers with an HTTP error, throws an exception, or logs an error. It also fails if a page is wider than the window, which it sometimes shrinks to 320 px, or if the loading bar stays on for more than three seconds. A slow computer can cause that last failure. It saves each run in `bombadil-runs/`, which Git ignores, and prints the command that shows the run step by step, with screenshots. It can't repeat a run, because the site's answers arrive at slightly different times and Bombadil then meets different pages. Each minute of a run takes about 40 MB, so delete the runs you no longer need.

`bombadil/specification.ts` says what Bombadil may do and what must always be true. It leaves out the buttons that sign out. Bombadil itself never follows a link to another site. To check a rule of the game, export another property from it.

## Review changed stories

To mark stories as needing review, run `npx needs-review NOTE STORY_ID...` in a checkout that has the stories. `NOTE` says what to look at. `STORY_ID` is the end of a story's address in Storybook, such as `pages-home--default`.

Storybook's sidebar then shows a question mark beside each of those stories. After you look at one, select **Mark as reviewed** above it. If the story changes again, run the command again.

The list and your marks are in `review-list/` in the repository's Git folder, outside version control. All the repository's worktrees share them, so they remain after a branch merges and its worktree is removed. Storybook leaves out stories that its checkout doesn't have.

To clear the list for every worktree, delete the folder:

```sh
rm -r "$(git rev-parse --git-common-dir)/review-list"
```

## Run other commands

The npm scripts are only `dev`, `build`, `preview`, `storybook`, and `lint`. `npm run storybook` shows the stories. Run everything else with `npx`, from any folder in the checkout. For example, `npx biome format --write` formats the code.

`tools/` holds the repository's own programs, such as `drudgery-db`. Most are symbolic links to their code. `npx` runs their current code, so a change to the code needs no install. To add a program, or to use one that somebody else added:

1. To add one, put a symbolic link to it in `tools/`, and name it under `bin` in that folder's `package.json`.
2. Run `npm rebuild @drudgery-downfall/tools`.

## Where code goes

A `features/` folder holds one folder per feature. A `shared/` folder holds code that no feature owns.

```text
src/
  app/              Next.js routes only
  actions/          Server Actions
  domain/           types and schemas
  rules/            the game's logic, as plain functions that every part can use
  data/             the game's data
  i18n/             next-intl setup

  cli/              the programs for a terminal
    base/           tables, commands, and help that know nothing about the app
    shared/         sign-in, requests, and reports that the programs share
    drudgery/       the drudgery command
      base/         code that knows nothing about the app
      features/     each feature's commands
      shared/       code that no feature owns
      main.ts
      program.ts    the list of every command
    drudgery-dashboard/
      base/         charts and lists that know nothing about the app
      features/
      main.ts
    drudgery-db/    the local databases
      features/     each feature's commands
      shared/       code that no feature owns
      main.ts
      program.ts    the list of every command
    drudgery-ops/   work on the deployed environments
      features/     each feature's commands
      shared/       code that no feature owns
      main.ts
      program.ts    the list of every command

  web/              components and hooks, for the browser
    base/           components and hooks that know nothing about the app
    features/       each feature's components and hooks
    shared/         hooks that no feature owns
      constants/
      features/     small plain functions for one feature
      utils/

  server/           database and email
    features/
    shared/         code that no feature owns

  shared/           small plain functions that every part can use
    constants/      limits and other fixed values
    features/

messages/           the words people read
preview/            npm run preview
measure/            everything that measures the site or the code
  web-vitals/       npx measure-web-vitals
    subjects/       the pages and interactions to measure
    browser/        helpers that use the pages, and record what the browser reports
    data/           what the measured accounts hold
    site/           the settings of the measured site
  code-report       npx code-report
bombadil/           npx run-bombadil

samples/            sample data and text, for the stories, the sample account, and the measurements
scripts/            small programs
lint/               checks that npm has no package for
tools/              the commands that npx runs, mostly links to src/cli/, measure/ and bombadil/
drizzle/            database migrations
storybook/          stories of each whole page, for design review
```

### Write a Server Action

1. Wrap the action in `userAction` from `src/actions/shared/user-action.ts`. If the action receives a form's `FormData`, use `userFormAction` from the same file.
2. Give it a name for the analytics, a Zod schema for the request, and the text to show when it fails. The wrapper checks the request, finds the signed-in user, and records what happened.
3. Return `{ kind: "saved" }`, with any details that the component needs. For a problem, return what `refuse` gives you.

To call the action from a component, use `useAction` from `src/web/shared/use-action.ts`. It sends the request, says whether it is busy, and shows the problem or the notice as a notification. A notification moves nothing on the page. If a change shows in place, and the same control can reverse it, leave the notice out. To show a problem beside its field instead, name the field in `fields`. If a form has to work before JavaScript loads, use `useFormAction` from `src/web/shared/use-form-action.ts` instead. Without JavaScript there are no notifications, so show its `formProblem` in the form.

If the form is in a dialog, use `useFormDialog` from `src/web/shared/use-form-dialog.ts`. It also opens the dialog, shows the problem as a notification in it, and closes it after a save. If the form saves through something other than a Server Action, use `useSavingDialog` from the same file.

### Write to the database

To change what a person has stored, use `saveChange` from `src/server/shared/db/save-change.ts`. It runs the work in one transaction, and then expires the cached reads that the change made outdated. Return `{ kind: "saved" }`, or another `kind` that names why the change was refused.

### Answer a request from an API route

If one of the site's own pages sends the request, wrap the handler in `answerThisSite` from `src/server/features/accounts/browser-access.ts`. It refuses other sites and anyone who is signed out, and it stops the browser from storing the answer. To refuse a request yourself, return the name of the refusal, such as `"invalid"`.

If the CLI sends the request, use `answerCli` from `src/server/features/cli/cli-access.ts` instead. To tell the CLI about a problem, return the name of the problem, such as `"not-found"`.

To answer with JSON, use `privateJson` from `src/shared/private-json.ts`, so that no cache keeps the answer.

## Use the command line

The `drudgery` command signs in to the site as you. Anyone with an account can use it.

To install it, run this in the main checkout:

```sh
mkdir -p ~/.local/bin
ln -s "$PWD/src/cli/drudgery/main.ts" ~/.local/bin/drudgery
```

The command then works in any folder, and runs the code in that checkout. It needs Node.js 24 or later, and `~/.local/bin` in your `PATH`. To run it without installing it, use `npx drudgery` in place of `drudgery`.

To see the commands, run `drudgery help`. To see the commands in a group, or the options of one command, put `help` last, such as `drudgery analytics help` or `drudgery analytics export help`.

To sign in, and save your own analytics records and the feedback that you sent, run:

```sh
drudgery login
drudgery analytics export
drudgery feedback export
```

Each export saves one JSON file. If you are an admin, add `--all` to save the records or feedback of every account. To read feedback in the terminal, newest first, run:

```sh
drudgery feedback read
```

It shows the latest 100 that you sent while signed in. If you are an admin, add `--all` to read everyone's. To start on a later day, add `--since` with a date or a number of days, such as `30d`.

After an update adds a command, you may need to run `drudgery login` again to allow it.

On a computer without a browser, run `drudgery login --device`. It shows a code to enter in a browser on another device.

To complete commands and options with the Tab key in zsh, add the completion script to your settings, and open a new terminal:

```sh
drudgery completion >> ~/.zshrc
```

The script needs zsh's own completion, so `compinit` must run before it in `~/.zshrc`. In bash, use `~/.bashrc` instead.

The command uses the live site. To use a local site, set `DRUDGERY_SITE` to its address, such as `http://localhost:3000`.

To add a feature, list its commands in `src/cli/drudgery/features/<feature>/commands.ts`, and add that list to `src/cli/drudgery/program.ts`. Give the feature its own permissions in `src/shared/constants/cli.ts`, and add them to the saved `drudgery-cli` client in a migration.

### Watch the analytics

If you are an admin, the `drudgery-dashboard` command shows the site's analytics and feedback in your terminal. It reads them again every minute.

To install it, run this in the main checkout:

```sh
ln -s "$PWD/src/cli/drudgery-dashboard/main.ts" ~/.local/bin/drudgery-dashboard
```

It needs the checkout's packages, so run `npm install` there first. To run it without installing it, use `npx drudgery-dashboard`.

To sign in, use `drudgery login`. Both commands share that sign-in, and both read `DRUDGERY_SITE`. Then run:

```sh
drudgery-dashboard
```

The dashboard opens on the last 7 days. To start with another time range, add `--since` with `1d`, `30d`, or `90d`. To count test accounts too, add `--include-tests`. To leave admins out, add `--exclude-admins`.

These keys work in the dashboard:

| Key                               | What it does                                   |
| --------------------------------- | ---------------------------------------------- |
| Left and Right, or 1 to 8         | Change the tab                                 |
| Up and Down                       | Choose a chart or a row, or scroll the details |
| Page Up, Page Down, Home, and End | Move further in a long list                    |
| Enter                             | Show the chosen error or feedback in full      |
| Esc                               | Go back to the list                            |
| S                                 | Change the time range                          |
| A                                 | Leave admins out, or count them                |
| T                                 | Count test accounts, or leave them out         |
| R                                 | Read the numbers again now                     |
| Q                                 | Quit                                           |

The overview charts have one bar for each day, or for each week in the 90-day range. Days and weeks start at midnight UTC.

## Manage the deployed site

The `drudgery-ops` command changes accounts and stored keys in a deployed environment. It needs access to the site's Vercel project. To see its commands, run `npx drudgery-ops help`.

Before you use it with an environment, save that environment's settings on your computer:

```sh
npx drudgery-ops env pull ENVIRONMENT
```

`ENVIRONMENT` is `production`, `preview`, or `development`. The settings are saved outside the checkout. Run this once for each environment, and again after a setting changes.

To add a command, list it in `src/cli/drudgery-ops/features/<feature>/commands.ts`, and add that list to `src/cli/drudgery-ops/program.ts`.

## Edit the text

`messages/en.json` holds the words people read, and [next-intl](https://next-intl.dev/docs/usage/translations) puts them on the page. To change a text, search this file for it and edit it there.

- `{name}` marks a value that the code fills in. Keep its name the same.
- `{count, plural, one {# subgoal} other {# subgoals}}` picks the form that fits the number, and `#` shows the number.
- `<link>words</link>` marks words that the code turns into a link or other element. Keep the tags.

To add a text, add a key to the file. Then read it with `useTranslations` in a component or hook, or with `getTranslations` in an async component or a Server Action. The type check in `npm run lint` reports a key that doesn't exist, but it doesn't check the values passed to a message.

Stories that need the site's text read it by its key, with `t` from `samples/site-text.ts`, and never repeat the words.
