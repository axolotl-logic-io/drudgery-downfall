import { usePathname } from "next/navigation";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import {
  FRIDAY,
  HABITS_ID,
  OTHER_GOAL,
  openQuickAdd,
  type QuickAddInputs,
  type QuickAddResult,
  quickAddHeader,
  SATURDAY,
  TASKS_ID,
  UNDOABLE,
} from "./quick-add-test-kit.tsx";

describe("the Quick Add dialog", () => {
  describe("adding an item", () => {
    test("asks for the text, then the goal, then the collection, and starts again once saved", async () => {
      vi.mocked(usePathname).mockReturnValue(`/goals/${FOX_GOAL.id}`);
      const reply = Promise.withResolvers<QuickAddResult>();
      const saveAction = vi.fn<QuickAddInputs["saveAction"]>().mockReturnValueOnce(reply.promise);
      await openQuickAdd({ saveAction });

      const dialog = quickAdd.dialog();
      const text = quickAdd.text();

      await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
      await expect.element(text).toHaveFocus();
      await expect.element(dialog.getByText(t("passages.taskDefinition"))).toBeVisible();
      await expect.element(quickAdd.goal(FOX_GOAL.name)).not.toBeInTheDocument();

      await quickAdd.toGoalButton().click();

      await expect
        .element(text)
        .toHaveAccessibleDescription(
          containing(t("quickAdd.problem", { problem: "missing", max: TASK_LINE_MAX })),
        );
      await expect.element(text).toHaveFocus();

      await text.fill("Glaze the blue bowl");
      await userEvent.keyboard("{Enter}");

      const goal = quickAdd.goal(FOX_GOAL.name);

      await expect.element(goal).toBeChecked();
      await expect.element(goal).toHaveFocus();
      await expect.element(text).not.toBeInTheDocument();

      await userEvent.keyboard("{Enter}");

      await expect.element(quickAdd.collection("task")).toHaveFocus();

      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", t("quickAdd.saving"))))
        .toBeDisabled();
      await expect.element(quickAdd.backButton("collection")).toBeDisabled();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();

      reply.resolve({ kind: "saved" });

      await expect
        .element(dialog.getByRole(...named("status", "")))
        .toHaveTextContent(
          t("quickAdd.saved", { collection: t("passages.kinds.task"), goal: FOX_GOAL.name }),
        );
      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        goalId: FOX_GOAL.id,
        passageId: TASKS_ID,
        text: "Glaze the blue bowl",
        schedule: { days: [SATURDAY] },
      });
      await expect.element(text).toHaveValue("");
      await expect.element(text).toHaveFocus();

      await quickAdd.toCollections("Fire on Friday");

      await expect.element(quickAdd.collection("task")).toBeChecked();

      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(sitePanel.trigger()).toHaveFocus();
    });

    test("each step can go back to the one before it without losing the text", async () => {
      await openQuickAdd();
      await quickAdd.toCollections("Glaze the blue bowl");
      await quickAdd.backButton("collection").click();

      const kiln = quickAdd.goal(OTHER_GOAL.name);

      await expect.element(kiln).toBeChecked();
      await expect.element(kiln).toHaveFocus();

      await quickAdd.backButton("goal").click();

      await expect.element(quickAdd.text()).toHaveValue("Glaze the blue bowl");
      await expect.element(quickAdd.text()).toHaveFocus();
      await expect.element(quickAdd.backButton("goal")).not.toBeInTheDocument();
    });

    test("a habit has an aim, and the next one starts at once a day", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({ saveAction });
      await quickAdd.toCollections("Sweep the studio");

      await expect.element(quickAdd.collection("task")).toBeChecked();
      await expect.element(quickAdd.howOften("daily")).not.toBeInTheDocument();

      await quickAdd.collection("habit").click();

      await expect.element(quickAdd.howOften("daily")).toBeChecked();

      await quickAdd.howOften("weekly").click();
      await quickAdd.submitButton().click();
      await quickAdd.savedTo("habit", OTHER_GOAL.name);

      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        goalId: OTHER_GOAL.id,
        passageId: HABITS_ID,
        text: "Sweep the studio",
        schedule: { days: [FRIDAY], aim: { times: 1, cadence: "weekly" } },
      });

      await quickAdd.toCollections("Wedge the clay");

      await expect.element(quickAdd.collection("habit")).toBeChecked();
      await expect.element(quickAdd.howOften("daily")).toBeChecked();
    });

    test("starts with only today chosen, in either collection", async () => {
      await openQuickAdd();
      await quickAdd.toCollections("Sweep the studio");
      await quickAdd.hasDays([FRIDAY]);
      await quickAdd.collection("habit").click();

      await expect.element(quickAdd.howOften("daily")).toBeVisible();
      await quickAdd.hasDays([FRIDAY]);
    });

    test("until someone chooses days, today follows the chosen goal", async () => {
      await openQuickAdd();
      await quickAdd.toCollections("Sweep the studio");
      await quickAdd.collection("habit").click();
      await quickAdd.howOften("weekly").click();
      await quickAdd.backButton("collection").click();
      await quickAdd.goal(FOX_GOAL.name).click();
      await quickAdd.toCollectionButton().click();

      await quickAdd.hasDays([SATURDAY]);
      await expect.element(quickAdd.howOften("weekly")).toBeChecked();
    });

    test("chosen days stay with another collection and goal, until the item is saved", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({ saveAction });
      await quickAdd.toCollections("Sweep the studio");
      await quickAdd.day(FRIDAY).click();
      await quickAdd.day(1).click();
      await quickAdd.collection("habit").click();
      await quickAdd.hasDays([1]);
      await quickAdd.backButton("collection").click();
      await quickAdd.goal(FOX_GOAL.name).click();
      await quickAdd.toCollectionButton().click();
      await quickAdd.hasDays([1]);
      await quickAdd.submitButton().click();
      await quickAdd.savedTo("habit", FOX_GOAL.name);

      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        goalId: FOX_GOAL.id,
        passageId: HABITS_ID,
        text: "Sweep the studio",
        schedule: { days: [1], aim: { times: 1, cadence: "daily" } },
      });

      await quickAdd.toCollections("Wedge the clay");
      await quickAdd.hasDays([SATURDAY]);
    });

    test("an item can be added checked off, and the next one starts unchecked", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({ saveAction });
      const checkbox = quickAdd
        .dialog()
        .getByRole(...named("checkbox", t("quickAdd.checkedOffLabel")));
      await quickAdd.toCollections("Sweep the studio");
      await checkbox.click();
      await quickAdd.submitButton().click();

      await expect.element(quickAdd.dialog().getByRole("status")).toHaveTextContent(
        t("quickAdd.savedCheckedOff", {
          collection: t("passages.kinds.task"),
          goal: OTHER_GOAL.name,
        }),
      );
      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        goalId: OTHER_GOAL.id,
        passageId: TASKS_ID,
        text: "Sweep the studio",
        checkedOff: true,
        schedule: { days: [FRIDAY] },
      });

      await quickAdd.toCollections("Wedge the clay");

      await expect.element(checkbox).not.toBeChecked();
    });

    test("a saved task can be undone in the dialog", async () => {
      vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({
        saveAction: async () => UNDOABLE,
      });
      const dialog = quickAdd.dialog();
      await quickAdd.toCollections("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await quickAdd.savedTo("task", OTHER_GOAL.name);

      await dialog.getByRole(...named("button", t("passages.undo"))).click();

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(t("passages.undoneChange"));
      expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith(UNDOABLE.historyRequest);
    });

    test("the notice of a saved task goes as the next one saves", async () => {
      const next = Promise.withResolvers<QuickAddResult>();
      onTestFinished(() => {
        next.resolve({ kind: "saved" });
      });
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce(UNDOABLE)
        .mockReturnValueOnce(next.promise);
      await openQuickAdd({ saveAction });
      const dialog = quickAdd.dialog();
      await quickAdd.toCollections("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await quickAdd.savedTo("task", OTHER_GOAL.name);

      await quickAdd.toCollections("Fire on Friday");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", t("quickAdd.saving"))))
        .toBeDisabled();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();
    });

    test("a dropped request to open it is explained without the dialog", async () => {
      await renderInSite(
        quickAddHeader({ loadAction: () => Promise.reject(new TypeError("Failed to fetch")) }),
      );
      await sitePanel.open();
      await quickAdd.trigger().click();

      await expect.element(page.getByRole("alert")).toHaveTextContent(t("quickAdd.loadFailed"));
      await expect.element(quickAdd.dialog()).not.toBeInTheDocument();
      await expect.element(quickAdd.trigger()).toHaveFocus();
    });

    test("focus starts on Close when there are no goals to add to", async () => {
      await openQuickAdd({
        loadAction: () => Promise.resolve({ kind: "saved", goals: [] }),
      });

      await expect.element(quickAdd.closeButton()).toHaveFocus();
    });

    test("the dialog can't be closed until its save is answered", async () => {
      const reply = Promise.withResolvers<QuickAddResult>();
      await openQuickAdd({ saveAction: () => reply.promise });
      await quickAdd.toCollections("Glaze the blue bowl");
      await quickAdd.submitButton().click();
      const close = quickAdd.closeButton();

      await expect.element(close).toBeDisabled();

      reply.resolve({ kind: "saved" });

      await expect.element(close).toBeEnabled();
    });

    test("a refusal keeps the task and its place, ready for a keyboard retry", async () => {
      const retry = Promise.withResolvers<QuickAddResult>();
      await setViewport(PHONE_VIEWPORT);
      await openQuickAdd({
        saveAction: vi
          .fn<QuickAddInputs["saveAction"]>()
          .mockResolvedValueOnce({
            kind: "problem",
            text: t("quickAdd.collectionUnavailable"),
          })
          .mockReturnValueOnce(retry.promise),
      });

      const dialog = quickAdd.dialog();
      await quickAdd.toCollections("Fire on Friday");
      const save = quickAdd.submitButton();
      await save.click();

      await expect
        .element(dialog.getByRole("alert"))
        .toHaveTextContent(t("quickAdd.collectionUnavailable"));
      await expect.element(quickAdd.collection("task")).toBeChecked();
      await expect.element(save).toHaveFocus();
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(PHONE_VIEWPORT.width);

      await userEvent.keyboard("{Enter}");

      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();

      retry.resolve({ kind: "saved" });

      await quickAdd.savedTo("task", OTHER_GOAL.name);
      await expect.element(quickAdd.text()).toHaveValue("");
    });
  });
});
