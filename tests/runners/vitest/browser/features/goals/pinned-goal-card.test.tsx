import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { GoalsBrowse } from "@/web/features/goals/goals-browse.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";

const CREATED_AT = new Date("2026-06-01T12:00:00Z");

function entryOf(id: GoalId, name: string): GoalListEntry {
  return {
    goal: {
      id,
      name,
      createdAt: CREATED_AT,
      status: "active",
      sharing: { kind: "private" },
    },
    lastActive: CREATED_AT,
    openTasks: 2,
    habitCount: 3,
    activity: "3 days ago",
    resting: false,
  };
}

const LIFE = entryOf(sampleGoalId(), "Life");
const GARDEN = entryOf(sampleGoalId(), "Garden");

function collection(type: "habit" | "task"): PassageSummary {
  const passage = samplePassage({ id: samplePassageId(), name: null, type });
  return {
    passage,
    content: {
      kind: "list",
      contents: [sampleTask({ id: sampleTaskId(), text: `The first ${type}` })],
    },
    href: goalPath(LIFE.goal.id, passage.id),
  };
}

const PASSAGES = [collection("habit"), collection("task")];

async function renderPins(): Promise<void> {
  await renderInSite(
    <GoalsBrowse
      entries={[LIFE, GARDEN]}
      savedPins={[LIFE, GARDEN].map(({ goal: { id } }) => ({
        id,
        row: null,
        shownPassageIds: null,
      }))}
      folios={[
        {
          id: LIFE.goal.id,
          passages: PASSAGES,
          defaultPassages: PASSAGES.map(({ passage }) => passage.id),
          tallies: undefined,
          labels: [],
        },
      ]}
    />,
  );
}

describe("a pinned goal's card", () => {
  test.for(PASSAGES)(
    "puts an add button at the foot of the collection of $passage.type",
    async ({ passage }) => {
      const name = passageName(t, passage);
      await renderPins();
      const section = page.getByRole(
        ...named(
          "region",
          t("goalsPage.collectionIn", {
            collection: name,
            goal: LIFE.goal.name,
          }),
        ),
      );

      await expect
        .element(section.getByRole(...named("button", t("goalsPage.addTo", { name }))))
        .toBeVisible();
    },
  );

  test("lists only the goal's collections in the Shows menu", async () => {
    await renderPins();
    await page
      .getByRole(
        ...named(
          "button",
          t("goalsPage.showing", {
            names: PASSAGES.map(({ passage }) => passageName(t, passage)).join(", "),
          }),
        ),
      )
      .click();

    await expect
      .element(page.getByRole(...named("menuitemcheckbox", t("passages.kinds.task"))))
      .toBeChecked();
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((item) => item.textContent),
    ).toStrictEqual(PASSAGES.map(({ passage }) => passageName(t, passage)));
  });

  test("opens the placement picker when the pointer moves a little during the click", async () => {
    await renderPins();
    const handle = page.getByRole(
      ...named("button", t("reorder.reorder", { text: LIFE.goal.name })),
    );

    await userEvent.dragAndDrop(handle, handle, {
      sourcePosition: { x: 8, y: 8 },
      targetPosition: { x: 16, y: 12 },
    });

    await expect
      .element(page.getByRole(...named("combobox", t("reorder.relativeTo"))))
      .toBeVisible();
  });
});
