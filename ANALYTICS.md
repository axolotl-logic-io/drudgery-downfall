# Analytics and error tracking

**Status:** built on 2026-12-25. None of this is live yet. Update this file in the same pull request as any change to what the site records.

## Purpose

Drudgery's Downfall mainly uses this data to learn which features people do and don't use, so that we can ask the right questions when we improve the app.

The data also shows what breaks or runs slowly, and patterns such as the time of day when people check off tasks.

The data is never used for advertising, and it is never sold.

## Where the data goes

The browser sends and downloads this data only through the site's own endpoints:

- `/api/analytics` receives page views, page speed, and a few browser events.
- `/api/errors` receives browser errors.
- `/api/analytics/export` sends a person their own records, or sends an admin everyone's.

The `drudgery` command line reads the same data through `/api/cli/`, after the person signs in and allows it. See [Command line](#command-line).

The server saves everything in the site's own Postgres database. The site already runs on Vercel and keeps its database with Neon, so this adds no new company.

Two open source packages run inside the site:

- `analytics` collects page views and browser events. It has no server of its own.
- `@sentry/browser` collects browser errors. It is set to send them to `/api/errors`, so nothing reaches Sentry.

The site's content security policy also stops the browser from sending data to any other server.

## Link to an account

Every action, page view, and page speed row has the account ID of the person who was signed in. The server reads the ID from the session. The browser can't choose it.

The account ID makes it possible to find and delete one person's data. It also means that this data is not anonymous.

## Choice to turn analytics off

Analytics is on by default. Anyone can turn it off in the **Analytics** section of Settings, which also explains how the data is used.

When analytics is off for an account:

- The site saves no new actions, page views, or page speed rows for it, so its use from then on isn't counted in the totals.
- The site still saves errors with the account ID, so that they can be fixed. It leaves out the steps that came before the error.
- Earlier rows stay until they are 90 days old, unless the person asks for them to be deleted.

## Use while signed out

When nobody is signed in:

- The site saves no usage rows. It only adds to the totals, such as how many sign-in links were requested or how often someone sent feedback. Requests for a sign-in link always count here, even from a browser that is signed in.
- The site still saves errors, so that a broken sign-in page gets noticed. These rows have no account ID and no page load ID, so nothing links them to a person.

The site doesn't save a tracking cookie or a visitor ID in the browser.

## What the site records

### Actions

Each row has the action's name, the account ID, the time, how long it took, and the result: saved, refused, failed, or abandoned. A refused action also has a short reason code. Where they apply, a row has the goal ID and the ID of the part of the goal: the Repeatable, One-off, or Tallies collection, an essay, or a Zotero list.

Repeated essay autosaves and tally taps share one row with a count.

- **Account:** request a sign-in link, send its email, finish signup, sign in, change name, change time zone, sign out, sign out everywhere.
- **Feedback:** send feedback. The row never holds the text. See [Feedback](#feedback).
- **Command line:** allow or cancel a sign-in, allow a sign-in with a code. What the command reads afterward is not recorded.
- **Goals:** create, change the name or why, change status, choose goals on the review page, invite someone, answer an invitation, remove a member, pin, unpin, move a pin, choose which collections its card shows.
- **Collections, essays, and Zotero lists:** pin, unpin, move a pin on the goal's page.
- **Labels:** rename, remove.
- **Tasks:** add, quick add, edit, split, check off, undo a check-off, move, reorder, remove, undo a change, snooze, end all snoozes, mark a day of a repeatable task, change the day a one-off task was finished. An edit can also make a one-off task repeatable, or the reverse. Snoozing an essay or a Zotero list is recorded under the same name as snoozing a task.
- **Essays:** create, change the name, word target, or days, move to another goal, change the outline, save a paragraph, save a note, remove an essay.
- **Tallies:** add to a tally, undo an addition, set a day's tally.
- **Fights:** start, flee, undo fleeing.
- **Timer:** start, stop.
- **Home page:** pin, unpin, move a pin.
- **Zotero:** connect, finish connecting, disconnect, add a list, change a list's settings or days, move a list to another goal, sync, mark a reference, bury a reference, move a reference, remove a list.
- **Browser only:** quick add or another form closed, or its page left, with typed text that nobody saved. The text itself is not recorded. The goal ID is the one in the page's address.

### Page views

Each row has the account ID, the time, the page's route, the goal ID where there is one, the kind of device (phone, tablet, or desktop), and an ID for that page load. A route is a pattern, such as `/goals/[goalId]`.

The site sends page views, page speed, and closed forms in small groups. Activity is lost when the browser is offline or a group fails to send.

### Fights

Each action and page view also records the state of the account's fight:

- the current monster and its health;
- the player's health;
- how the latest fight ended, and when.

### Page speed

Each row has the account ID, the route, the kind of device, and one of these measurements:

- **LCP** (Largest Contentful Paint): how long the main content takes to appear.
- **INP** (Interaction to Next Paint): how quickly the page responds to a person.
- **CLS** (Cumulative Layout Shift): how much the page moves while it loads.
- **FCP** (First Contentful Paint): how long the first content takes to appear.
- **TTFB** (Time to First Byte): how long the server takes to start its answer.

### Errors

Each row has the account ID when someone is signed in, the time, the error's name, its cleaned message, where in the code it happened, the route where there is one, the browser, and the kind of device. Where they apply, it also has the goal ID, a random ID for that load of the site when someone is signed in, and the code that Next.js gives an error to match it with the server's.

A browser error also has up to 20 steps that came before it: a page change, a request with its status, or a click. A click only says which kind of page it was on, not what was clicked.

A server error also has the kind of failure and the errors that caused it. A database error has its code, its table, the database rule that it broke, and the query without the values in it.

Some server errors have no account ID even when someone is signed in, because the code that failed doesn't know the account. A failed request to Zotero is one example.

The site doesn't save every error:

- When the site can't reach the database, the error only goes to the server's log.
- While one save runs, up to 50 different errors from browsers and 50 from the server wait for the next one. The site drops the rest, and the server's log says how many.
- After 20 rows in a day for the same error and account, the last row's count goes up instead.
- After 200 new kinds of error in a day from browsers, or 200 from the server, the site leaves out more new kinds.

### Release

Each action, page view, page speed row, and error records which release of the site was running.

## What the site never records

- Task, essay, note, tally, or feedback text, or the names of goals, labels, essays, and Zotero lists.
- Names or email addresses.
- Sign-in links, session tokens, or Zotero keys.
- IP addresses or locations. The rate limits keep a coded form of the network address for a short time, apart from this data.
- Full page addresses, page titles, or the site that someone came from.

The server cleans each error before it saves it. It removes quoted text, web and email addresses, network addresses, places in time zone names, IDs, and long codes from messages.

## How long the data stays

- **Actions, page views, page speed, and errors:** 90 days.
- **Daily, weekly, and monthly totals:** indefinitely. A total holds a period and its first date, a name such as `task.check-off`, a result, a count, and a number of accounts. It holds no account IDs.

Totals leave out test accounts, which have `is_test_account` set in the `users` table. Totals from more than 90 days ago don't change when an account is marked.

Unmarking a test account puts its rows back in the totals. Rows that were deleted while it was marked can't be counted again, so those totals stay lower.

Error totals include errors from signed-out visitors and from accounts with analytics turned off.

## Export of a person's records

Anyone who is signed in can select **Export** in the **Analytics** section of Settings. The site downloads one JSON file with the actions, page views, page speed rows, and errors that it recorded for that account in the last 90 days.

The export holds everything that the analytics tables have about the person, including the technical details of errors. It leaves out two facts about each shared problem, because they can be about other people: the code that groups the same error, and when the error first and last happened to anyone. It doesn't include tasks, essays, goals, or account details.

An account can run one export at a time, and five in an hour. When too many people export at once, the site asks the next person to try again in a minute.

The export still works when analytics is off.

## Access for admins

An admin is an account with `is_admin` set in the `users` table. Only the `npx drudgery-ops accounts admin` command can set it.

Admins can select **Export all users** to download everyone's analytics records, the errors from signed-out visitors, and the totals. The file shows account IDs, but no names or email addresses.

Admins can also read reports on the command line:

```sh
npx drudgery analytics health
npx drudgery analytics error GROUP_ID
npx drudgery analytics usage --since 30d --period week
```

- `health` shows errors, failed actions, and slow pages.
- `error` shows one error, with its latest five occurrences and their account IDs. `GROUP_ID` is the ID that `health` shows.
- `usage` shows active accounts, actions, pages, and fights.

The `drudgery-dashboard` command shows the same reports on one screen, and reads them again every minute. See [Watch the analytics](README.md#watch-the-analytics).

Reports leave out test accounts unless the admin adds `--include-tests`. They count admins unless the admin adds `--exclude-admins`. The saved totals always count admins.

Being an admin gives no access to anyone's goals, tasks, or essays.

## Command line

Anyone with an account can sign in to the `drudgery` command. The person signs in on the site, which asks them to allow the command and lists what it can read.

- `drudgery analytics export` saves the person's own records. Only an admin can add `--all`.
- `drudgery feedback export` saves the feedback that the person sent while signed in, and `drudgery feedback read` shows it. Only an admin can add `--all`.
- The site checks on every request whether the account is an admin, so someone who stops being an admin loses that access at once.
- The command can't change anything on the site, and its sign-in doesn't work for the site's pages.

The sign-in ends after 30 days without use, or when the person runs `drudgery logout` or selects **Sign out everywhere** in Settings. The database keeps only coded forms of its tokens. The command keeps the tokens in a file that only the person's computer account can read.

## Feedback

Anyone can select **Send Feedback** in the site panel, signed in or not. The site keeps the feedback in its own `feedback` table, apart from the analytics tables:

- Each row has the text, the time, and the account ID of the person who was signed in. The server reads the ID from the session. When nobody was signed in, the row has no account ID, and nothing links it to a person.
- The site keeps feedback when analytics is off, because the person chose to send it.
- An account can send feedback 10 times in an hour. Signed-out visitors share that limit with others on the same network.
- Feedback has no 90-day limit. It stays until the account is deleted. Feedback from signed-out visitors stays indefinitely.

`drudgery feedback export` saves a JSON file that is organized like the analytics export. With `--all`, an admin's file also has everyone's account IDs and the feedback from signed-out visitors, but no names or email addresses. An account can run five feedback exports in an hour.

`drudgery feedback read` shows the latest 100 in the terminal. With `--all`, it leaves out feedback from test accounts unless the admin adds `--include-tests`. The admin can also leave out feedback from admins with `--exclude-admins`. The **Feedback** tab of `drudgery-dashboard` shows the same list for its time range.

## How the data gets deleted

### After 90 days

A scheduled task runs once a day. It saves the totals for each finished day, week, and month, then deletes the rows of whole days that are more than 90 days old. Days start and end in UTC (Coordinated Universal Time). If a run fails, the next one does the missed work.

### When a person asks

To delete one person's tracking data and keep their account, run:

```sh
npx drudgery-ops env pull ENVIRONMENT
npx drudgery-ops accounts delete-tracking ENVIRONMENT EMAIL
```

- `ENVIRONMENT` is `production`, `preview`, or `development`.
- `EMAIL` is the address of the person's account.

The first command saves the environment's settings on your computer, outside the checkout. The second shows how many rows it found and asks before it deletes them. It deletes the account's actions, page views, page speed rows, and errors. It also deletes any error description that no other row uses.

The command doesn't delete feedback that the person sent.

Settings has no way to delete this data, so a person has to ask.

If analytics is still on for the account, new rows start from the person's next action. To stop that, the person turns analytics off in Settings first.

### When an account is deleted

The database deletes all of the account's tracking rows with it, and the feedback that the person sent while signed in.

### What stays after a deletion

- **Totals** stay, because they don't show which accounts they counted. A week or month that hasn't finished yet is counted later, without the deleted rows, so its total can be lower than the sum of its days.
- **Errors from when the person was signed out** stay for up to 90 days, because nothing links them to the person.
- **Database restore history** can hold deleted rows until Neon's restore period ends.
- **Vercel's server logs** hold server errors until Vercel removes them. The site doesn't write account IDs with these errors.
