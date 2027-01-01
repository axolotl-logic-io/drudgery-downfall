import { expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { GoalsBrowse } from "@/web/features/goals/goals-browse.tsx";

const CREATED_AT = new Date("2026-06-01T12:00:00Z");

function goalEntry(name: string, status: GoalStatus): GoalListEntry {
  return {
    goal: {
      id: sampleGoalId(),
      name,
      createdAt: CREATED_AT,
      status,
      sharing: { kind: "private" },
    },
    lastActive: CREATED_AT,
    openTasks: 0,
    habitCount: 1,
    activity: "7 months ago",
  };
}

const ACTIVE = goalEntry("Garden", "active");
const COMPLETED = goalEntry("Save rent", "completed");
const POSTPONED = goalEntry("Learn Piano", "postponed");
const DELETED = goalEntry("Old Drafts", "deleted");

function goalLink({ goal }: GoalListEntry): Locator {
  return page.getByRole(...named("link", goal.name));
}

function hiddenSwitch(action: "hide" | "show"): Locator {
  return page.getByRole(...named("button", t(`goalsPage.${action}Hidden`)));
}

test("postponed and deleted goals are listed, with their status, only while the user asks for them", async () => {
  await render(
    <GoalsBrowse entries={[ACTIVE, POSTPONED, COMPLETED, DELETED]} savedPins={[]} folios={[]} />,
  );

  await expect.element(goalLink(ACTIVE)).toBeVisible();
  await expect.element(goalLink(COMPLETED)).toBeVisible();
  await expect.element(goalLink(POSTPONED)).not.toBeInTheDocument();
  await expect.element(goalLink(DELETED)).not.toBeInTheDocument();

  await hiddenSwitch("show").click();

  await expect.element(goalLink(POSTPONED)).toBeVisible();
  await expect.element(goalLink(DELETED)).toBeVisible();
  for (const status of ["postponed", "deleted"] as const) {
    await expect
      .element(page.getByText(t(`goalStatus.tags.${status}`), { exact: true }))
      .toBeVisible();
  }

  await hiddenSwitch("hide").click();

  await expect.element(goalLink(POSTPONED)).not.toBeInTheDocument();
  await expect.element(goalLink(DELETED)).not.toBeInTheDocument();
  await expect.element(goalLink(ACTIVE)).toBeVisible();
});

test("without a hidden goal, nothing offers to show any", async () => {
  await render(<GoalsBrowse entries={[ACTIVE, COMPLETED]} savedPins={[]} folios={[]} />);

  await expect.element(goalLink(ACTIVE)).toBeVisible();
  await expect.element(hiddenSwitch("show")).not.toBeInTheDocument();
});

test("when every goal is hidden, the list says so until they are shown", async () => {
  await render(<GoalsBrowse entries={[POSTPONED, DELETED]} savedPins={[]} folios={[]} />);
  const allHidden = page.getByText(
    t("goalsPage.allHidden", {
      show: t("goalsPage.showHidden"),
      button: t("newGoal.open"),
    }),
  );

  await expect.element(allHidden).toBeVisible();

  await hiddenSwitch("show").click();

  await expect.element(goalLink(POSTPONED)).toBeVisible();
  await expect.element(allHidden).not.toBeInTheDocument();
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
