# Drudgery's Downfall web app

## Lint

Run `mise run //apps/web:lint` to check the web app and its tests with Biome,
ESLint, TypeScript, and React Doctor, and to check for schema drift. The root
`mise run lint` runs this task alongside the repository checks.

## Storybook

Run `mise run //apps/web:storybook` to start Storybook on a port derived from
the checkout so it can run beside the Next.js development server.

Run `mise run //apps/web:storybook:build` to build the static Storybook site
into `apps/web/build/storybook/`. The required lint workflow runs this build
check to keep story imports and the Vite/Tailwind setup working.

Stories live under `apps/web/storybook/` and mirror the component paths under
`src/`. For example, the stories for `src/client/features/passages/spell-row.tsx`
live in `storybook/client/features/passages/spell-row.stories.tsx`. Each story
file covers every component that its source file exports. Shared story data
lives in `storybook/fixtures/`, and the component review stories live in
`storybook/audit/`. The Storybook preview wraps stories in the
shared theme, notification, and header panel providers, and the Vite plugin in
`.storybook/server-actions-plugin.ts` replaces `"use server"` modules under
`src/actions/` with `storybook/test` mocks so feature components can render in
isolation without bundling server-only code.

### Story tests

Run `mise run //apps/web:test:stories` to render every story in Chromium as a
Vitest test, in the default theme. A story fails when it throws, when its
`play` function fails, or when axe-core finds an accessibility violation in it.
`mise run //apps/web:test` and the UI integration workflow run this task. The
Accessibility panel in Storybook shows the same axe-core results for the open
story, and the panel's Run tests button runs the story tests on demand.
`mise run //apps/web:storybook:build` doesn't run them.

To leave one axe-core rule out of a story, set it in the story's parameters and
say why beside it:

```tsx
parameters: {
  a11y: { config: { rules: [{ id: "RULE_ID", enabled: false }] } },
},
```

`RULE_ID` is the axe-core rule's ID, such as `color-contrast`.

### Component review

Storybook has two views for reviewing how components fit together. Both point
out shapes worth a human look; neither fails a build.

The **Audit/Components** story lists every component under `src/` and the
findings for each. The Vite plugin in
`.storybook/component-tree/component-audit-plugin.ts` builds the audit when
Storybook starts or builds, and rebuilds it when a source file changes. It
reads the source with the TypeScript compiler API, so it follows what each
component renders, not just what it imports. The audit reports these findings:

| Finding | Reported when |
| --- | --- |
| Unused | No component, route, or story renders the component. |
| Only in stories | Only stories render the component. |
| Pass-through wrapper | The component renders one other component and passes it only its own props. |
| Prop passed down | A prop passes unchanged through 4 or more components. |
| Near-duplicate | Two components with 8 or more elements are at least 85% alike in markup. |
| Same name | Two components in different files share a name. |
| Deep markup | The component nests its own markup more than 8 elements deep. |
| Large | The component renders more than 30 elements itself. |
| Many props | The component takes more than 10 props. |
| React Doctor | React Doctor reports a diagnostic in the component's file. |

The plugin runs React Doctor for the last finding. It takes about 45 seconds on
a cold cache and under a second on a warm one. If React Doctor fails, the page
says why and shows the other findings. To change a limit, edit `AUDIT_LIMITS`
in `.storybook/component-tree/component-audit.ts`.

The **Render tree** panel, beside Controls and Actions, shows the components
React rendered for the current story, with their source files and DOM element
counts. Library components and contexts are hidden until you choose to show
them. The panel reports these findings for the story:

- Deep nesting: more than 10 of the site's components on one path.
- Pass-through: a component renders only one other and passes it nothing but
  its own props.
- Prop passed down: one value passes unchanged through 3 or more components.
- Repeated provider: a context provider appears inside a tree that already
  provides it.

To mark a finding's components in the tree, select **Highlight in tree**.

## Tests

### Test a PostgreSQL upgrade

When a pull request changes `drizzle/`, CI applies the base branch's
migrations to a scratch database, seeds accounts, grimoires and tasks, then runs
the candidate's Release migration command. It checks the saved records and
reads the account through the application store.

With the [test database server](compose.test-db.yml) running, use the
candidate checkout to run the same check against a local base revision.

```sh
MIGRATION_BASE="$(git merge-base HEAD origin/integration)" mise run //apps/web:test:migration-upgrade
```

For a stacked pull request, use its target branch in place of
`origin/integration`. Update the fixture for any intended data transformation.
The seed SQL must work with the base revision's schema.

### Run Lighthouse

With the [test database server](compose.test-db.yml)
running and Playwright Chromium installed, run Lighthouse against the built site.

```sh
mise run //apps/web:lighthouse
mise run //apps/web:lighthouse --page library --samples 1
```

Playwright system tests and Lighthouse runs share the checkout's system test database
and build. Their launcher uses Perl to hold a lock while it resets the database,
builds the site, and serves it. If another launch reports that a run is already
active, retry after that run stops.

The full run measures performance, accessibility, best practices, and search
engine optimization (SEO). To select one category, use its task.

```sh
mise run //apps/web:lighthouse:performance
mise run //apps/web:lighthouse:accessibility --page login
mise run //apps/web:lighthouse:best-practices --page library
mise run //apps/web:lighthouse:seo
```

SEO runs on the signed-out pages `login`, `signup`, and `credits`. The SEO
task rejects any other page. Page runs cover cold and warm loads, a
client-side page change, and a snapshot of the loaded page or an open dialog.
Lighthouse scores accessibility and SEO on loads and snapshots. Those category
tasks still record local page-change timings and layout shifts. The performance
task skips snapshots and also measures actions when no page is specified.

Use `--profile phone|desktop` to select one device profile and `--samples N` to
change the sample count per page and profile. The default is three for the
full run and one for the performance task. The other category tasks default
to three. The command prints
medians and min–max ranges and writes `summary.json` and Lighthouse JSON reports
to the temporary directory it names. Use `--compare DIR` with a previous run's
directory to see changes against that run. Changes smaller than the previous
range are marked as noise.

## Measure performance

With the same test database server and Chromium, run this command for a
performance summary:

```sh
mise run //apps/web:lighthouse:performance
```

The command measures each page and action once on phone and desktop
profiles. It reports Largest Contentful Paint (LCP) on cold and warm page loads,
Interaction to Next Paint (INP) on clicks, and Cumulative Layout Shift (CLS).
Navigation rows include the time until the destination content appears.
Product action rows include the approximate time until the browser displays
the expected result. A dash means Lighthouse returned no INP for that click.
The measurements come from a local Chromium run.

To shorten an optimization loop, select a page or action and one device
profile. For a baseline, collect more samples and keep the path printed under
`Lighthouse JSON`. Pass that directory to `--compare` on a later run with the same
filters.

```sh
mise run //apps/web:lighthouse:performance --page library --profile phone
mise run //apps/web:lighthouse:performance --action increment-tally --profile phone --samples 3
mise run //apps/web:lighthouse:performance --action increment-tally --profile phone --samples 3 --compare BASELINE_DIR
mise run //apps/web:lighthouse:performance --help
```

`BASELINE_DIR` is the directory from the earlier run. Each run writes
`summary.json` with medians, ranges and sample counts, plus the raw Lighthouse
reports.

## Test output

Each Playwright system test or Lighthouse run keeps its diagnostics under
`apps/web/playwright-runs/<run-id>/results/`, including a trace of each
failing system test. On CI, the system tests also
write an HTML report in the same run's `report/` folder. CI uploads both
folders when the test job fails. Each server test, system test, or Lighthouse run
starts with a fresh outbox under `apps/web/test-email-outbox/`. CI's
diagnostic upload excludes that directory.

System and acceptance tests run in Chromium. Tests tagged `@cross-browser`
also run in WebKit and Firefox, such as signing in, Back and Forward, and
forms without JavaScript. Firefox is the Kindle's only browser
(`apps/kindle/`). To select a
Playwright engine, pass `--project=chromium`, `--project=firefox`, or
`--project=webkit`.

UI integration tests run in Chromium. The files that `CROSS_BROWSER_TESTS` in
`vitest.config.mts` lists also run in WebKit and Firefox. To select one engine,
run:

```sh
mise run //apps/web:test:ui-integration -- --project 'ui-integration (webkit)'
```

Each stage of `mise run //apps/web:test` prints its wall time. The built-site
tests also print how long the site's build took and how long the tests ran
once the web servers were ready. To list the 15 slowest tests and spec files
too, run the built-site tests with the durations reporter:

```sh
mise run //apps/web:test:built-site -- --reporter=list,./scripts/test-env/playwright-durations.ts
```

That list replaces the run's usual reporters, so a failure prints no rerun
command.

To rerun only the failed tests from an earlier Playwright run, pass
`--last-failed --last-failed-file` followed by the path to that run's
`results/.last-run.json`.
