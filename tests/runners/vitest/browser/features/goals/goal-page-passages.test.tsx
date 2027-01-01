import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  mockGoalOverview,
  TASKS_AND_HABITS,
} from "#tests/runners/vitest/browser/shared/goal-overview-test-kit.ts";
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
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { openGoalPage, setUpGoalPage } from "./render-goal-page-test-kit.tsx";

const DROPPED = new TypeError("Failed to fetch");

const HABITS = t("passages.kinds.habit");
const TASKS = t("passages.kinds.task");
const KITES = { id: samplePassageId(), name: "Kites", type: "essay" } as const;

function mockKites(): void {
  mockGoalOverview({
    ...TASKS_AND_HABITS,
    passages: [...TASKS_AND_HABITS.passages, { passage: KITES, contents: [] }],
  });
}

type NewPassageKind = Parameters<typeof newPassageKindName>[0];

function pinnedNames(): (string | null)[] {
  return page
    .getByRole(...named("list", t("goalOverview.pinned.title")))
    .getByRole("heading", { level: 3 })
    .elements()
    .map((heading) => heading.textContent);
}

describe("goal Overview", () => {
  beforeEach(setUpGoalPage);

  describe("pinning collections and essays", () => {
    function pinned(): Locator {
      return page.getByRole(...named("region", t("goalOverview.pinned.title")));
    }

    function allPassages(): Locator {
      return page.getByRole(...named("region", t("goalOverview.allPassages.title")));
    }

    beforeEach(() => {
      mockKites();
    });

    test("pins an essay from All collections at the end of Pinned, before the server replies", async () => {
      const pin = holdAction(vi.mocked(changePassagePinAction));
      await openGoalPage();

      await expect.poll(pinnedNames).toStrictEqual([TASKS, HABITS]);
      await expect
        .element(pinned().getByRole(...named("region", KITES.name)))
        .not.toBeInTheDocument();

      await allPassages()
        .getByRole(...named("button", t("goalOverview.pin", { name: KITES.name })))
        .click();

      await expect(pin.called).resolves.toStrictEqual([
        {
          goalId: FOX_GOAL.id,
          change: { kind: "pin", id: KITES.id, pinned: true },
        },
      ]);
      await expect.poll(pinnedNames).toStrictEqual([TASKS, HABITS, KITES.name]);
      await expect.element(pinned().getByRole(...named("region", KITES.name))).toBeVisible();
      await expect
        .element(
          allPassages().getByRole(
            ...named("button", t("goalOverview.unpin", { name: KITES.name })),
          ),
        )
        .toBeVisible();

      pin.answer({ kind: "saved" });
    });

    test("unpinning from a card focuses the collection's pin in the table, and a refusal pins it again", async () => {
      const pin = holdAction(vi.mocked(changePassagePinAction));
      await openGoalPage();
      await pinned()
        .getByRole(...named("button", t("goalOverview.unpin", { name: HABITS })))
        .click();

      await expect.poll(pinnedNames).toStrictEqual([TASKS]);
      await expect
        .element(
          allPassages().getByRole(...named("button", t("goalOverview.pin", { name: HABITS }))),
        )
        .toHaveFocus();

      pin.answer({ kind: "problem", text: t("passages.unavailable") });

      await expect.element(page.getByText(t("passages.unavailable"))).toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS, HABITS]);
    });

    test("a pin that gets no answer goes back and says that it wasn't saved", async () => {
      vi.mocked(changePassagePinAction).mockRejectedValueOnce(DROPPED);
      await openGoalPage();
      await allPassages()
        .getByRole(...named("button", t("goalOverview.pin", { name: KITES.name })))
        .click();

      await expect.element(page.getByText(t("passages.pinFailed"))).toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS, HABITS]);
    });
  });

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
