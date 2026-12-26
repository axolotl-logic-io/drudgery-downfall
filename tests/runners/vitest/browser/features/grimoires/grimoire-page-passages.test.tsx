import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  mockGrimoireOverview,
  PHRASES,
  TASKS,
  TASKS_AND_PHRASES,
} from "#tests/runners/vitest/browser/shared/grimoire-overview-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  PASSAGE_ID,
  type Passage,
  type PassageKind,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import {
  openGrimoirePage,
  setUpGrimoirePage,
} from "./render-grimoire-page-test-kit.tsx";

const DROPPED = new TypeError("Failed to fetch");

const CHORES: Passage = {
  id: PASSAGE_ID.parse("6a1f0c2e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  name: "Chores",
  type: "task",
};
const CHORE: Task = {
  id: TASK_ID.parse("7b2a1d3f-4c5e-4f6a-9b0c-1d2e3f4a5b6c"),
  text: "Find subtitles for the film night",
  taskNumber: 40,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  createdAt: new Date("2026-11-20T09:00:00Z"),
};

function mockChores(): void {
  mockGrimoireOverview({
    ...TASKS_AND_PHRASES,
    passages: [
      ...TASKS_AND_PHRASES.passages,
      { passage: CHORES, contents: [CHORE] },
    ],
  });
}

function pinnedNames(): (string | null)[] {
  return page
    .getByRole(...named("list", t("grimoireOverview.pinned.title")))
    .getByRole("heading", { level: 3 })
    .elements()
    .map((heading) => heading.textContent);
}

describe("grimoire Overview", () => {
  beforeEach(setUpGrimoirePage);

  describe("pinning passages", () => {
    function pinned(): Locator {
      return page.getByRole(
        ...named("region", t("grimoireOverview.pinned.title")),
      );
    }

    function allPassages(): Locator {
      return page.getByRole(
        ...named("region", t("grimoireOverview.allPassages.title")),
      );
    }

    beforeEach(() => {
      mockChores();
    });

    test("pins a passage from All passages at the end of Pinned, before the server replies", async () => {
      const pin = holdAction(vi.mocked(changePassagePinAction));
      await openGrimoirePage();

      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
      await expect
        .element(pinned().getByRole(...named("region", CHORES.name)))
        .not.toBeInTheDocument();

      await allPassages()
        .getByRole(
          ...named("button", t("grimoireOverview.pin", { name: CHORES.name })),
        )
        .click();

      await expect(pin.called).resolves.toStrictEqual([
        {
          grimoireId: FOX_GRIMOIRE.id,
          change: { kind: "pin", id: CHORES.id, pinned: true },
        },
      ]);
      await expect
        .poll(pinnedNames)
        .toStrictEqual([TASKS.name, PHRASES.name, CHORES.name]);
      await expect
        .element(
          pinned()
            .getByRole(...named("region", CHORES.name))
            .getByText(CHORE.text),
        )
        .toBeVisible();
      await expect
        .element(
          allPassages().getByRole(
            ...named(
              "button",
              t("grimoireOverview.unpin", { name: CHORES.name }),
            ),
          ),
        )
        .toBeVisible();

      pin.answer({ kind: "saved" });
    });

    test("unpinning from a card focuses the passage's pin in the table, and a refusal pins it again", async () => {
      const pin = holdAction(vi.mocked(changePassagePinAction));
      await openGrimoirePage();
      await pinned()
        .getByRole(
          ...named(
            "button",
            t("grimoireOverview.unpin", { name: PHRASES.name }),
          ),
        )
        .click();

      await expect.poll(pinnedNames).toStrictEqual([TASKS.name]);
      await expect
        .element(
          allPassages().getByRole(
            ...named(
              "button",
              t("grimoireOverview.pin", { name: PHRASES.name }),
            ),
          ),
        )
        .toHaveFocus();

      pin.answer({ kind: "problem", text: t("passages.unavailable") });

      await expect
        .element(page.getByText(t("passages.unavailable")))
        .toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
    });

    test("a pin that gets no answer goes back and says that it wasn't saved", async () => {
      vi.mocked(changePassagePinAction).mockRejectedValueOnce(DROPPED);
      await openGrimoirePage();
      await allPassages()
        .getByRole(
          ...named("button", t("grimoireOverview.pin", { name: CHORES.name })),
        )
        .click();

      await expect
        .element(page.getByText(t("passages.pinFailed")))
        .toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
    });
  });

  describe("the New passage dialog", () => {
    function dialog(): Locator {
      return page.getByRole("dialog");
    }

    async function openNewPassage(): Promise<void> {
      await openGrimoirePage();
      await page
        .getByRole(
          ...named("button", t("grimoireOverview.allPassages.newPassage")),
        )
        .click();
      await dialog().findElement();
    }

    function typeChoice(type: PassageKind): Locator {
      return dialog().getByRole(...named("radio", newPassageKindName(type)));
    }

    async function chooseKind(type: PassageKind): Promise<void> {
      await typeChoice(type).click();
      await dialog()
        .getByRole(...named("button", t("grimoireOverview.newPassage.next")))
        .click();
    }

    function currentStep(): string | undefined {
      const steps = dialog()
        .getByRole(...named("list", t("grimoireOverview.newPassage.steps")))
        .getByRole("listitem")
        .elements();
      return steps.find((step) => step.getAttribute("aria-current") === "step")
        ?.textContent;
    }

    beforeEach(() => {
      mockGrimoireOverview();
    });

    test("makes a passage of the chosen kind and shows the notification", async () => {
      vi.mocked(savePassageAction).mockResolvedValue({ kind: "saved" });
      await openNewPassage();

      await expect
        .element(
          page.getByRole(
            ...named("dialog", t("grimoireOverview.newPassage.title")),
          ),
        )
        .toBeVisible();
      await expect.poll(currentStep).toContain(t("passages.fields.kind"));
      await expect.element(typeChoice("task")).toBeChecked();

      await chooseKind("tally");

      await expect
        .element(
          page.getByRole(
            ...named(
              "dialog",
              t("grimoireOverview.newPassage.titleOf", {
                kind: t("passages.kinds.tally"),
              }),
            ),
          ),
        )
        .toBeVisible();
      await expect
        .poll(currentStep)
        .toContain(t("grimoireOverview.newPassage.details"));

      const name = dialog().getByRole(
        ...named("textbox", t("passages.fields.name")),
      );

      await expect.element(name).toHaveFocus();

      await name.fill("Words");
      await dialog()
        .getByRole(...named("button", t("grimoireOverview.newPassage.create")))
        .click();
      const form = vi.mocked(savePassageAction).mock.lastCall?.[0];

      expect(form?.get("grimoireId")).toBe(FOX_GRIMOIRE.id);
      expect(form?.get("name")).toBe("Words");
      expect(form?.get("type")).toBe("tally");
      expect(changeTaskAction).not.toHaveBeenCalled();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole("status").filter({
            hasText: t("grimoireOverview.allPassages.made", {
              passage: "Words",
            }),
          }),
        )
        .toBeVisible();
    });

    test("can't be closed while the passage saves, and shows a refused name on its field", async () => {
      const saving = holdAction(vi.mocked(savePassageAction));
      await openNewPassage();
      await chooseKind("tally");
      const name = dialog().getByRole(
        ...named("textbox", t("passages.fields.name")),
      );
      const back = dialog().getByRole(
        ...named("button", t("grimoireOverview.newPassage.back")),
      );
      const cancel = dialog().getByRole(
        ...named("button", t("grimoireOverview.newPassage.cancel")),
      );
      const close = dialog().getByRole(
        ...named("button", t("grimoireOverview.newPassage.close")),
      );
      const long = "f".repeat(PASSAGE_WORD_MAX + 1);
      await retype(name, long);
      await userEvent.keyboard("{Enter}");
      await saving.called;

      await expect.element(back).toBeDisabled();
      await expect.element(cancel).toBeDisabled();
      await expect.element(close).toBeDisabled();

      const problem = "Use a shorter name, of at most 80 characters.";
      saving.answer({ kind: "name-problem", draft: {}, nameProblem: problem });

      await expect
        .poll(() => fieldState(name))
        .toStrictEqual(
          refusedField(
            long,
            `${t("grimoireOverview.newPassage.hints.tally")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })} ${problem}`,
          ),
        );
      await expect.element(back).toBeEnabled();
      await expect.element(close).toBeEnabled();
    });
  });
});
