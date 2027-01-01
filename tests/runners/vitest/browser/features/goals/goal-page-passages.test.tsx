import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { mockGoalOverview } from "#tests/runners/vitest/browser/shared/goal-overview-test-kit.ts";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { push } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { openGoalPage, setUpGoalPage } from "./render-goal-page-test-kit.tsx";

const KITES = { id: samplePassageId(), name: "Kites", type: "essay" } as const;

type NewPassageKind = Parameters<typeof newPassageKindName>[0];

describe("a goal's page", () => {
  beforeEach(setUpGoalPage);

  describe("the dialog that adds an essay or a Zotero List", () => {
    function dialog(): Locator {
      return page.getByRole("dialog");
    }

    async function openNewPassage(): Promise<void> {
      await openGoalPage();
      await page.getByRole(...named("button", t("goalOverview.allPassages.newPassage"))).click();
      await dialog().findElement();
    }

    function typeChoice(type: NewPassageKind): Locator {
      return dialog().getByRole(...named("radio", newPassageKindName(type)));
    }

    async function chooseKind(type: NewPassageKind): Promise<void> {
      await typeChoice(type).click();
      await dialog()
        .getByRole(...named("button", t("goalOverview.newPassage.next")))
        .click();
    }

    function currentStep(): string | undefined {
      const steps = dialog()
        .getByRole(...named("list", t("goalOverview.newPassage.steps")))
        .getByRole("listitem")
        .elements();
      return steps.find((step) => step.getAttribute("aria-current") === "step")?.textContent;
    }

    beforeEach(() => {
      mockGoalOverview();
    });

    test("makes an essay and opens its page", async () => {
      vi.mocked(saveEssayAction).mockResolvedValue({
        kind: "saved",
        passageId: KITES.id,
      });
      await openNewPassage();

      await expect
        .element(page.getByRole(...named("dialog", t("goalOverview.newPassage.title"))))
        .toBeVisible();
      await expect.poll(currentStep).toContain(t("goalOverview.newPassage.kindLegend"));
      await expect.element(typeChoice("essay")).toBeChecked();

      await chooseKind("essay");

      await expect
        .element(
          page.getByRole(
            ...named(
              "dialog",
              t("goalOverview.newPassage.titleOf", {
                kind: t("passages.kinds.essay"),
              }),
            ),
          ),
        )
        .toBeVisible();
      await expect.poll(currentStep).toContain(t("goalOverview.newPassage.details"));

      const name = dialog().getByRole(...named("textbox", t("essay.title")));

      await expect.element(name).toHaveFocus();

      await name.fill(KITES.name);
      await dialog()
        .getByRole(...named("button", t("goalOverview.newPassage.create")))
        .click();
      const form = vi.mocked(saveEssayAction).mock.lastCall?.[0];

      expect(form?.get("goalId")).toBe(FOX_GOAL.id);
      expect(form?.get("name")).toBe(KITES.name);
      await expect.element(dialog()).not.toBeInTheDocument();
      expect(push).toHaveBeenCalledExactlyOnceWith(goalPath(FOX_GOAL.id, KITES.id));
    });

    test("can't be closed while the essay saves, and shows a refused name on its field", async () => {
      const saving = holdAction(vi.mocked(saveEssayAction));
      await openNewPassage();
      await chooseKind("essay");
      const name = dialog().getByRole(...named("textbox", t("essay.title")));
      const back = dialog().getByRole(...named("button", t("goalOverview.newPassage.back")));
      const cancel = dialog().getByRole(...named("button", t("goalOverview.newPassage.cancel")));
      const close = dialog().getByRole(...named("button", t("goalOverview.newPassage.close")));
      const long = "f".repeat(PASSAGE_WORD_MAX + 1);
      await retype(name, long);
      await userEvent.keyboard("{Enter}");
      await saving.called;

      await expect.element(back).toBeDisabled();
      await expect.element(cancel).toBeDisabled();
      await expect.element(close).toBeDisabled();

      const problem = "Use a shorter name, of at most 80 characters.";
      saving.answer({ kind: "problem", text: problem, field: "name" });

      await expect
        .poll(() => fieldState(name))
        .toStrictEqual(
          refusedField(
            long,
            `${t("goalOverview.newPassage.hints.essay")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })} ${problem}`,
          ),
        );
      await expect.element(back).toBeEnabled();
      await expect.element(close).toBeEnabled();
    });
  });
});
