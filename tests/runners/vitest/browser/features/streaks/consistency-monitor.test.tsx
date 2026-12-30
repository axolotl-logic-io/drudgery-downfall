import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  STREAK_GRIMOIRE,
  STRETCH,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { TaskConsistency } from "@/domain/features/streaks/consistency.ts";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";

const RISING: TaskConsistency = {
  grimoire: STREAK_GRIMOIRE.grimoire,
  number: 1,
  text: STRETCH,
  cadence: "daily",
  weekdays: [40, 0, 52, 1, 1, 1, 1].map((done) => ({ done, of: 52 })),
  average: 4.44,
  line: [0.4, 0.5, 0.6],
  change: 1.4,
};
const FALLING: TaskConsistency = {
  ...RISING,
  number: 2,
  text: "Send the note",
  cadence: "weekly",
  average: 3,
  change: -1.1,
};
const NEW: TaskConsistency = {
  ...RISING,
  number: 3,
  text: "Back up the library",
  cadence: "monthly",
  average: undefined,
  line: [],
  change: undefined,
};

test("shows how often each task is done, and on which days", async () => {
  await render(inPageFrame(<ConsistencyMonitor tasks={[RISING, FALLING, NEW]} />));
  const daily = page.getByRole(...named("table", t("cadence.daily.heading")));
  const weekly = page.getByRole(...named("table", t("cadence.weekly.heading")));

  await expect
    .element(
      daily.getByRole(
        ...named(
          "img",
          t("consistency.daily.circle", { task: STRETCH, done: 40, of: 52, weekday: "Monday" }),
        ),
      ),
    )
    .toBeVisible();
  await expect.element(daily.getByText("4.4×")).toBeVisible();
  await expect.element(daily.getByText(t("consistency.up", { amount: "1.4" }))).toBeVisible();
  await expect
    .element(
      weekly.getByRole(
        ...named(
          "img",
          t("consistency.weekly.circle", {
            task: FALLING.text,
            done: 0,
            of: 52,
            weekday: "Tuesday",
          }),
        ),
      ),
    )
    .toBeVisible();
  await expect.element(weekly.getByText(t("consistency.down", { amount: "1.1" }))).toBeVisible();
  await expect.element(page.getByText(t("consistency.monthly.tooNew", { count: 3 }))).toBeVisible();
});

test("fits a phone", async () => {
  await setViewport(PHONE_VIEWPORT);
  await render(inPageFrame(<ConsistencyMonitor tasks={[RISING, FALLING, NEW]} />));
  const table = await page.getByRole(...named("table", t("cadence.daily.heading"))).findElement();

  expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth);
});

test("says how to add a task when none repeats", async () => {
  await render(<ConsistencyMonitor tasks={[]} />);

  await expect
    .element(page.getByText(t("consistency.noTasks", { widget: t("home.widgets.recurring.name") })))
    .toBeVisible();
});
