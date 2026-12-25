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
import { named } from "#tests/shared/stable/named.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  PASSAGE_ID,
  type Passage,
  type PassageKind,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import {
  openGrimoirePage,
  setUpGrimoirePage,
} from "./render-grimoire-page-test-kit.tsx";

// What fetch throws for an action's request that gets no answer.
const DROPPED = new TypeError("Failed to fetch");

// An unpinned task passage after Tasks and Phrases, with one open task.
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

// Has the grimoire's Overview hold Tasks and Phrases, pinned, and Chores,
// unpinned.
function mockChores(): void {
  mockGrimoireOverview({
    ...TASKS_AND_PHRASES,
    passages: [
      ...TASKS_AND_PHRASES.passages,
      { passage: CHORES, contents: [CHORE] },
    ],
  });
}

// The names of the pinned passages, in their order.
function pinnedNames(): (string | null)[] {
  return page
    .getByRole(...named("list", GRIMOIRE_OVERVIEW_COPY.pinned.title))
    .getByRole("heading", { level: 3 })
    .elements()
    .map((heading) => heading.textContent);
}

// The New passage dialog's title on either step.
const NEW_PASSAGE_TITLE = /^New /u;

describe("grimoire Overview", () => {
  beforeEach(setUpGrimoirePage);

  describe("pinning passages", () => {
    function pinned(): Locator {
      return page.getByRole(
        ...named("region", GRIMOIRE_OVERVIEW_COPY.pinned.title),
      );
    }

    function allPassages(): Locator {
      return page.getByRole(
        ...named("region", GRIMOIRE_OVERVIEW_COPY.allPassages.title),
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
        .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(CHORES.name)))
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
            ...named("button", GRIMOIRE_OVERVIEW_COPY.unpin(CHORES.name)),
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
          ...named("button", GRIMOIRE_OVERVIEW_COPY.unpin(PHRASES.name)),
        )
        .click();

      await expect.poll(pinnedNames).toStrictEqual([TASKS.name]);
      await expect
        .element(
          allPassages().getByRole(
            ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(PHRASES.name)),
          ),
        )
        .toHaveFocus();

      pin.answer({ kind: "problem", text: PASSAGES_COPY.unavailable });

      await expect
        .element(page.getByText(PASSAGES_COPY.unavailable))
        .toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
    });

    test("a pin that gets no answer goes back and says that it wasn't saved", async () => {
      vi.mocked(changePassagePinAction).mockRejectedValueOnce(DROPPED);
      await openGrimoirePage();
      await allPassages()
        .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(CHORES.name)))
        .click();

      await expect
        .element(page.getByText(PASSAGES_COPY.pinFailed))
        .toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
    });
  });

  describe("the New passage dialog", () => {
    const dialogCopy = GRIMOIRE_OVERVIEW_COPY.newPassage;

    // The dialog, named New passage on its first step and for the kind chosen
    // on its second.
    function dialog(): Locator {
      return page.getByRole(...named("dialog", NEW_PASSAGE_TITLE));
    }

    async function openNewPassage(): Promise<void> {
      await openGrimoirePage();
      await page
        .getByRole(
          ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
        )
        .click();
      await dialog().findElement();
    }

    // A kind's tile, named for the kind and then what it is for.
    function typeChoice(type: PassageKind): Locator {
      return dialog().getByRole(...named("radio", newPassageKindName(type)));
    }

    // Chooses the kind on the first step, then goes on with Next.
    async function chooseKind(type: PassageKind): Promise<void> {
      await typeChoice(type).click();
      await dialog()
        .getByRole(...named("button", dialogCopy.next))
        .click();
    }

    // The step the dialog is on, as its step marks say.
    function currentStep(): string | undefined {
      const steps = dialog()
        .getByRole(...named("list", dialogCopy.steps))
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
        .element(page.getByRole(...named("dialog", dialogCopy.title)))
        .toBeVisible();
      await expect.poll(currentStep).toContain(dialogCopy.kind);
      await expect.element(typeChoice("task")).toBeChecked();

      await chooseKind("tally");

      await expect
        .element(page.getByRole(...named("dialog", "New passage · Tallies")))
        .toBeVisible();
      await expect.poll(currentStep).toContain(dialogCopy.details);

      const name = dialog().getByRole(
        ...named("textbox", PASSAGES_COPY.fields.name),
      );

      await expect.element(name).toHaveFocus();

      await name.fill("Words");
      await dialog()
        .getByRole(...named("button", dialogCopy.create))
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
            hasText: "Created Words.",
          }),
        )
        .toBeVisible();
    });

    test("can't be closed while the passage saves, and shows a refused name on its field", async () => {
      const saving = holdAction(vi.mocked(savePassageAction));
      await openNewPassage();
      await chooseKind("tally");
      const name = dialog().getByRole(
        ...named("textbox", PASSAGES_COPY.fields.name),
      );
      const back = dialog().getByRole(...named("button", dialogCopy.back));
      const cancel = dialog().getByRole(...named("button", dialogCopy.cancel));
      const close = dialog().getByRole(...named("button", dialogCopy.close));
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
            `${dialogCopy.hints("tally")} ${PASSAGES_COPY.nameHint} ${problem}`,
          ),
        );
      await expect.element(back).toBeEnabled();
      await expect.element(close).toBeEnabled();
    });
  });
});
