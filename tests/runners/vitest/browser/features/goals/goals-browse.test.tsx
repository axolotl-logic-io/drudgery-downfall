import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import { GoalsBrowse } from "@/web/features/goals/goals-browse.tsx";

const CREATED_AT = new Date("2026-06-01T12:00:00Z");
const DELETED: GoalListEntry = {
  goal: {
    id: sampleGoalId(),
    name: "Old Drafts",
    createdAt: CREATED_AT,
    status: "deleted",
    sharing: { kind: "private" },
  },
  lastActive: CREATED_AT,
  openTasks: 0,
  habitCount: 1,
  activity: "7 months ago",
  resting: true,
};

test("a deleted goal is listed once the user asks for the deleted ones", async () => {
  await render(<GoalsBrowse entries={[DELETED]} savedPins={[]} folios={[]} />);
  const link = page.getByRole(...named("link", DELETED.goal.name));

  await expect.element(page.getByRole(...named("heading", t("goalsPage.all")))).toBeVisible();
  await expect.element(link).not.toBeInTheDocument();

  await page.getByRole(...named("button", t("goalsPage.showDeleted"))).click();

  await expect.element(link).toBeVisible();
});

test("a goal just pinned doesn't say that it shows no collections before they load", async () => {
  const { id } = DELETED.goal;
  await render(
    <GoalsBrowse
      entries={[DELETED]}
      savedPins={[{ id, row: null, shownPassageIds: null }]}
      folios={[]}
    />,
  );

  await expect.element(page.getByRole(...named("heading", DELETED.goal.name))).toBeVisible();
  await expect
    .element(page.getByText(t("goalsPage.noneShown", { menu: t("goalsPage.shows") })))
    .not.toBeInTheDocument();
});
