import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  FERN,
  SKETCH,
  SKETCH_ID,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { TaskRanking } from "@/client/features/priorities/task-ranking.tsx";
import type { RankedTask } from "@/domain/features/priorities/priority-pair.ts";

const TOP: RankedTask = {
  ...FERN,
  id: SKETCH_ID,
  taskNumber: 2,
  text: SKETCH,
  recurring: true,
  rating: 1907.4,
  volatility: 0.089_975,
};
const NEXT: RankedTask = { ...FERN, rating: 1093.1, volatility: 0.090_03 };
const ADDRESS = {
  grimoireId: FERN.grimoire.id,
  passageId: FERN.passage.id,
} as const;
const SAVED = savedWithHistory(ADDRESS.grimoireId, ADDRESS.passageId, 1);

function checkbox(text: string): Locator {
  const label = t("passages.toggle", { text, checkedOff: "false" });
  return page.getByRole(...named("checkbox", label));
}

function checkedBox(text: string): Locator {
  const label = t("passages.toggle", { text, checkedOff: "true" });
  return page.getByRole(...named("checkbox", label));
}

function row(text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

function heading(): Locator {
  return page.getByRole(...named("heading", t("priorities.rankingHeading")));
}

describe("the ranking on the Prioritize page", () => {
  test.for([
    { text: SKETCH, shown: ["1", "1,907", "0.089975"] },
    { text: FERN.text, shown: ["2", "1,093", "0.090030"] },
  ])(
    "shows the place, rating and volatility of “$text”",
    async ({ text, shown }) => {
      await renderInSite(<TaskRanking tasks={[TOP, NEXT]} />);

      await Promise.all(
        shown.map((value) =>
          expect
            .element(row(text).getByText(value, { exact: true }))
            .toBeVisible(),
        ),
      );
    },
  );

  test("checking off a task shows it checked at once, and saves it in its own passage", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<TaskRanking tasks={[TOP, NEXT]} />);
    await checkbox(SKETCH).click();

    await expect.element(checkedBox(SKETCH)).toBeChecked();
    await expect(check.called).resolves.toStrictEqual([
      { ...ADDRESS, change: { kind: "check", id: TOP.id, checkedOff: true } },
    ]);

    check.answer(SAVED);

    // The held change ends when its task shows unchecked, as the test's tasks never change.
    await expect.element(checkbox(SKETCH)).not.toBeChecked();
  });

  test("a recurring task that is already checked off can be unchecked", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<TaskRanking tasks={[{ ...TOP, checkedOff: true }]} />);
    await checkedBox(SKETCH).click();

    await expect(check.called).resolves.toStrictEqual([
      { ...ADDRESS, change: { kind: "check", id: TOP.id, checkedOff: false } },
    ]);

    check.answer(SAVED);
  });

  test("when a checked-off task leaves the list, the focus moves to the next checkbox, then to the heading", async () => {
    vi.mocked(changeTaskAction).mockResolvedValue(SAVED);
    const { rerender } = await renderInSite(
      <TaskRanking tasks={[NEXT, TOP]} />,
    );
    await checkbox(FERN.text).click();
    await rerender(<TaskRanking tasks={[TOP]} />);

    await expect.element(checkbox(SKETCH)).toHaveFocus();

    await checkbox(SKETCH).click();
    await rerender(<TaskRanking tasks={[]} />);

    await expect
      .element(page.getByText(t("priorities.rankingEmpty")))
      .toBeVisible();
    await expect.element(heading()).toHaveFocus();
  });

  test("a check-off that can't be saved says so and unchecks the task", async () => {
    vi.mocked(changeTaskAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await renderInSite(<TaskRanking tasks={[NEXT]} />);
    await checkbox(FERN.text).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("passages.changeFailed"));
    await expect.element(checkbox(FERN.text)).not.toBeChecked();
  });

  test("selecting a task's text edits it", async () => {
    await renderInSite(<TaskRanking tasks={[NEXT]} />);
    const label = t("taskWords.editTask");
    await page
      .getByRole(
        ...named("button", t("taskEdit.edit", { label, text: FERN.text })),
      )
      .click();

    await expect
      .element(page.getByRole(...named("dialog", label)))
      .toBeVisible();
  });

  test("every control in a row is large enough to tap", async () => {
    await renderInSite(<TaskRanking tasks={[TOP, NEXT]} />);

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });
});
