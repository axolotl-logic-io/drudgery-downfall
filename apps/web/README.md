# Drudgery's Downfall web app

## Lint

Run `mise run //apps/web:lint` to check the web app and its tests with Biome,
ESLint, TypeScript, and React Doctor, and to check for schema drift. The root
`mise run lint` runs this task alongside the repository checks.

## Storybook

Run `mise run //apps/web:storybook` to start Storybook on port 6006, beside
the Next.js development server.

Run `mise run //apps/web:storybook:build` to build the static Storybook site
into `apps/web/build/storybook/`. The required lint workflow runs this build
check to keep story imports and the Vite/Tailwind setup working.

Stories live under `apps/web/storybook/` and mirror the component paths under
`src/`. For example, the stories for `src/client/features/passages/spell-row.tsx`
live in `storybook/client/features/passages/spell-row.stories.tsx`. Each story
file covers every component that its source file exports. Shared story data
lives in `storybook/fixtures/`. The Storybook preview wraps stories in the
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

## Test output

Each Playwright system test run keeps its diagnostics under
`apps/web/playwright-runs/<run-id>/results/`, including a trace of each
failing system test. On CI, the system tests also
write an HTML report in the same run's `report/` folder. CI uploads both
folders when the test job fails. Each server test or system test run
starts with a fresh outbox under `apps/web/test-email-outbox/`. CI's
diagnostic upload excludes that directory.

Every Playwright and Vitest browser test runs in Chromium only.

The built-site tests print how long the site's build took and how long the
tests ran once the web servers were ready. To list the 15 slowest tests and spec files
too, run the built-site tests with the durations reporter:

```sh
mise run //apps/web:test:built-site -- --reporter=list,./scripts/test-env/playwright-durations.ts
```

That list replaces the run's usual reporters, so a failure prints no rerun
command.

To rerun only the failed tests from an earlier Playwright run, pass
`--last-failed --last-failed-file` followed by the path to that run's
`results/.last-run.json`.
