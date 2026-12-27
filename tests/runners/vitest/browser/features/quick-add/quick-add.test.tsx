import { usePathname } from "next/navigation";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import {
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/shared/constants/passages.ts";
import {
  OTHER_GRIMOIRE,
  openQuickAdd,
  PLANS_ID,
  type QuickAddInputs,
  type QuickAddResult,
  SKETCHES_ID,
  STUDIO_ID,
  UNDOABLE,
} from "./quick-add-test-kit.tsx";

describe("the Quick Add dialog", () => {
  describe("adding a task", () => {
    test("asks for the task, then the grimoire, then the passage, and starts again once saved", async () => {
      vi.mocked(usePathname).mockReturnValue(`/grimoires/${FOX_GRIMOIRE.id}`);
      const reply = Promise.withResolvers<QuickAddResult>();
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockReturnValueOnce(reply.promise);
      await openQuickAdd({ saveAction });

      const dialog = quickAdd.dialog();
      const text = quickAdd.text();

      await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
      await expect.element(text).toHaveFocus();
      await expect
        .element(quickAdd.grimoire(FOX_GRIMOIRE.name))
        .not.toBeInTheDocument();

      await quickAdd.toGrimoireButton().click();

      await expect
        .element(text)
        .toHaveAccessibleDescription(
          containing(
            t("quickAdd.problem", { problem: "missing", max: TASK_LINE_MAX }),
          ),
        );
      await expect.element(text).toHaveFocus();

      await text.fill("Glaze the blue bowl");
      await userEvent.keyboard("{Enter}");

      const grimoire = quickAdd.grimoire(FOX_GRIMOIRE.name);

      await expect.element(grimoire).toBeChecked();
      await expect.element(grimoire).toHaveFocus();
      await expect.element(text).not.toBeInTheDocument();

      await userEvent.keyboard("{Enter}");

      await expect.element(quickAdd.passage("Plans")).toHaveFocus();

      await quickAdd.passage("Sketches", "tally").click();

      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", t("quickAdd.saving"))))
        .toBeDisabled();
      await expect.element(quickAdd.backButton("passage")).toBeDisabled();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();

      reply.resolve({ kind: "saved" });

      await expect
        .element(dialog.getByRole(...named("status", "")))
        .toHaveTextContent(`Added to Sketches in ${FOX_GRIMOIRE.name}.`);
      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        grimoireId: FOX_GRIMOIRE.id,
        passageId: SKETCHES_ID,
        text: "Glaze the blue bowl",
      });
      await expect.element(text).toHaveValue("");
      await expect.element(text).toHaveFocus();

      await quickAdd.toPassages("Fire on Friday");

      await expect.element(quickAdd.passage("Sketches", "tally")).toBeChecked();

      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(sitePanel.trigger()).toHaveFocus();
    });

    test("each step can go back to the one before it without losing the task", async () => {
      await openQuickAdd();
      await quickAdd.toPassages("Glaze the blue bowl");
      await quickAdd.backButton("passage").click();

      const kiln = quickAdd.grimoire(OTHER_GRIMOIRE.name);

      await expect.element(kiln).toBeChecked();
      await expect.element(kiln).toHaveFocus();

      await quickAdd.backButton("grimoire").click();

      await expect.element(quickAdd.text()).toHaveValue("Glaze the blue bowl");
      await expect.element(quickAdd.text()).toHaveFocus();
      await expect
        .element(quickAdd.backButton("grimoire"))
        .not.toBeInTheDocument();
    });

    test("a new task passage needs a name, and is offered for the next task", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({
          kind: "saved",
          newPassage: { id: STUDIO_ID, name: "Studio", type: "task" },
        });
      await openQuickAdd({ saveAction });
      await quickAdd.toPassages("Mix the slip");
      await quickAdd.newPassage().click();
      await quickAdd.submitButton().click();

      const name = quickAdd.newPassageName();

      await expect.element(name).toHaveAccessibleDescription(
        containing(
          t("passages.nameProblem", {
            problem: "missing",
            max: PASSAGE_WORD_MAX,
          }),
        ),
      );
      await expect.element(name).toHaveFocus();
      expect(saveAction).not.toHaveBeenCalled();

      await name.fill(" Studio ");
      await userEvent.keyboard("{Enter}");

      await quickAdd.savedTo("Studio", OTHER_GRIMOIRE.name);
      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        grimoireId: OTHER_GRIMOIRE.id,
        newPassage: "Studio",
        text: "Mix the slip",
      });

      await quickAdd.toPassages("Wedge the clay");

      await expect.element(quickAdd.passage("Studio")).toBeChecked();
    });

    test("a grimoire without passages asks only for the name of a new one", async () => {
      await openQuickAdd({
        loadAction: () =>
          Promise.resolve({
            kind: "saved",
            grimoires: [{ ...OTHER_GRIMOIRE, passages: [] }],
          }),
      });
      await quickAdd.toPassages("Mix the slip");

      await expect.element(quickAdd.newPassageName()).toHaveFocus();
      await expect
        .element(quickAdd.dialog().getByRole("radio"))
        .not.toBeInTheDocument();
    });

    test("a repeating task goes only in a task passage, and the next one starts as one-off", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({ saveAction });

      await expect.element(quickAdd.repeat("oneOff")).toBeChecked();

      await quickAdd.repeat("weekly").click();
      await quickAdd.toPassages("Sweep the studio");

      await expect.element(quickAdd.passage("Plans")).toBeChecked();
      await expect
        .element(quickAdd.passage("Sketches", "tally"))
        .not.toBeInTheDocument();
      await expect
        .element(quickAdd.dialog().getByText(t("quickAdd.onlyTaskPassages")))
        .toBeVisible();

      await quickAdd.submitButton().click();
      await quickAdd.savedTo("Plans", OTHER_GRIMOIRE.name);

      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        grimoireId: OTHER_GRIMOIRE.id,
        passageId: PLANS_ID,
        text: "Sweep the studio",
        cadence: "weekly",
      });
      await expect.element(quickAdd.repeat("oneOff")).toBeChecked();
    });

    test("a task added checked off goes only in a task passage, and the next one starts unchecked", async () => {
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({ saveAction });
      const checkbox = quickAdd.dialog().getByRole("checkbox");
      await checkbox.click();
      await quickAdd.toPassages("Sweep the studio");

      await expect
        .element(quickAdd.passage("Sketches", "tally"))
        .not.toBeInTheDocument();
      await expect.element(checkbox).not.toBeInTheDocument();

      await quickAdd.submitButton().click();

      await expect
        .element(quickAdd.dialog().getByRole("status"))
        .toHaveTextContent(
          t("quickAdd.savedCheckedOff", {
            passage: "Plans",
            grimoire: OTHER_GRIMOIRE.name,
          }),
        );
      expect(saveAction).toHaveBeenCalledExactlyOnceWith({
        grimoireId: OTHER_GRIMOIRE.id,
        passageId: PLANS_ID,
        text: "Sweep the studio",
        checkedOff: true,
      });
      await expect.element(checkbox).not.toBeChecked();
    });

    test("a saved task can be undone in the dialog", async () => {
      vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({
        saveAction: async () => UNDOABLE,
      });
      const dialog = quickAdd.dialog();
      await quickAdd.toPassages("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await quickAdd.savedTo("Plans", OTHER_GRIMOIRE.name);

      await dialog.getByRole(...named("button", t("passages.undo"))).click();

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(t("passages.undoneChange"));
      expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith(
        UNDOABLE.historyRequest,
      );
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
      await quickAdd.toPassages("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await quickAdd.savedTo("Plans", OTHER_GRIMOIRE.name);

      await quickAdd.toPassages("Fire on Friday");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", t("quickAdd.saving"))))
        .toBeDisabled();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();
    });

    test("a dropped request to open it is explained in the dialog", async () => {
      await openQuickAdd({
        loadAction: () => Promise.reject(new TypeError("Failed to fetch")),
      });

      await expect
        .element(quickAdd.dialog().getByRole("alert"))
        .toHaveTextContent(t("quickAdd.loadFailed"));
      await expect.element(quickAdd.closeButton()).toHaveFocus();
    });

    test("focus starts on Close when there are no grimoires to add to", async () => {
      await openQuickAdd({
        loadAction: () => Promise.resolve({ kind: "saved", grimoires: [] }),
      });

      await expect.element(quickAdd.closeButton()).toHaveFocus();
    });

    test("the dialog can't be closed until its save is answered", async () => {
      const reply = Promise.withResolvers<QuickAddResult>();
      await openQuickAdd({ saveAction: () => reply.promise });
      await quickAdd.toPassages("Glaze the blue bowl");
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
            text: t("quickAdd.passageUnavailable"),
          })
          .mockReturnValueOnce(retry.promise),
      });

      const dialog = quickAdd.dialog();
      await quickAdd.toPassages("Fire on Friday");
      const save = quickAdd.submitButton();
      await save.click();

      await expect
        .element(dialog.getByRole("alert"))
        .toHaveTextContent(t("quickAdd.passageUnavailable"));
      await expect
        .element(
          dialog.getByRole(...named("button", t("site.closeNotification"))),
        )
        .not.toBeInTheDocument();
      await expect.element(quickAdd.passage("Plans")).toBeChecked();
      await expect.element(save).toHaveFocus();
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
        PHONE_VIEWPORT.width,
      );

      await userEvent.keyboard("{Enter}");

      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();

      retry.resolve({ kind: "saved" });

      await quickAdd.savedTo("Plans", OTHER_GRIMOIRE.name);
      await expect.element(quickAdd.text()).toHaveValue("");
    });
  });
});
