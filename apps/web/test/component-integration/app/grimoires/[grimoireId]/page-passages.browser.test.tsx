import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { savePassageAction } from "@/actions/passages/passage-actions.ts";
import { changePassagePinAction } from "@/actions/passages/passage-pin-actions.ts";
import { changeTaskAction } from "@/actions/passages/task-actions.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import {
  PASSAGE_ID,
  type Passage,
  type PassageKind,
} from "@/domain/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/passages/task.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readGrimoireTasks } from "@/server/db/features/passages/task-reads.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { newPassageKindName } from "../../../../support/parts/new-list/names.ts";
import { named } from "../../../../support/stable/named.ts";
import { replace } from "../../../components/router-test-kit.ts";
import {
  mockGrimoireOverview,
  OVERVIEW_TASKS,
  PHRASES,
  PINNED_PHRASES,
  PINNED_TASKS,
  TASKS,
} from "../../../grimoires/grimoire-overview-fixtures.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import {
  openGrimoirePage,
  setUpGrimoirePage,
} from "./grimoire-page-test-kit.tsx";

vi.mock(
  import("@/server/auth/current-user.ts"),
  () => import("../../../auth/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/db/features/experience/experience-reads.ts"),
  () => import("../../../experience/experience-reads-test-kit.ts"),
);
vi.mock(import("@/server/db/features/grimoires/grimoire-reads.ts"), () => ({
  getGrimoire: vi.fn(),
}));
vi.mock(
  import("next/navigation"),
  () => import("../../../components/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

// An unpinned task list after Tasks and Phrases, with one open task.
const CHORES: Passage = {
  id: PASSAGE_ID.parse("6a1f0c2e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  position: 2,
  name: "Chores",
  type: "task",
  version: 0,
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

// Has the quest's Overview hold Tasks and Phrases, pinned, and Chores,
// unpinned.
function mockChores(): void {
  mockGrimoireOverview();
  vi.mocked(readPassages).mockResolvedValue([
    PINNED_TASKS,
    PINNED_PHRASES,
    CHORES,
  ]);
  vi.mocked(readGrimoireTasks).mockResolvedValue(
    new Map([...OVERVIEW_TASKS, [CHORES.id, [CHORE]]]),
  );
}

// The names of the pinned lists, in their order.
function pinnedNames(): (string | null)[] {
  return page
    .getByRole(...named("list", GRIMOIRE_OVERVIEW_COPY.pinned.title))
    .getByRole("heading", { level: 3 })
    .elements()
    .map((heading) => heading.textContent);
}

// The New list dialog's title on either step.
const NEW_PASSAGE_TITLE = /^New /u;

describe("quest Overview", () => {
  beforeEach(setUpGrimoirePage);

  describe("use_case_pin_passages", () => {
    function pinned(): ReturnType<typeof page.getByRole> {
      return page.getByRole(
        ...named("region", GRIMOIRE_OVERVIEW_COPY.pinned.title),
      );
    }

    function allPassages(): ReturnType<typeof page.getByRole> {
      return page.getByRole(
        ...named("region", GRIMOIRE_OVERVIEW_COPY.allPassages.title),
      );
    }

    beforeEach(() => {
      mockChores();
    });

    test("pins a list from All lists at the end of Pinned, before the server replies", async () => {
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
          questId: FOX_GRIMOIRE.id,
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

      pin.answer({ ok: true });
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

      pin.answer({ ok: false });

      await expect
        .element(page.getByText(PASSAGES_COPY.unavailable))
        .toBeVisible();
      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
    });
  });

  describe("use_case_set_up_passage: New list", () => {
    const dialogCopy = GRIMOIRE_OVERVIEW_COPY.newPassage;

    // The dialog, named New list on its first step and for the kind chosen
    // on its second.
    function dialog(): ReturnType<typeof page.getByRole> {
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
    function typeChoice(type: PassageKind): ReturnType<typeof page.getByRole> {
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
      vi.mocked(replace).mockReset();
    });

    test("makes a scroll of the chosen kind and shows the notification", async () => {
      vi.mocked(savePassageAction)
        .mockReset()
        .mockResolvedValue({ saved: true });
      await openNewPassage();

      await expect
        .element(page.getByRole(...named("dialog", dialogCopy.title)))
        .toBeVisible();
      await expect.poll(currentStep).toContain(dialogCopy.kind);
      await expect.element(typeChoice("task")).toBeChecked();

      await chooseKind("tally");

      await expect
        .element(
          page.getByRole(...named("dialog", dialogCopy.titleOf("tally"))),
        )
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
      const form = vi.mocked(savePassageAction).mock.lastCall?.[1];

      expect(form?.get("questId")).toBe(FOX_GRIMOIRE.id);
      expect(form?.get("name")).toBe("Words");
      expect(form?.get("type")).toBe("tally");
      expect(changeTaskAction).not.toHaveBeenCalled();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole("status").filter({
            hasText: GRIMOIRE_OVERVIEW_COPY.allPassages.made("Words"),
          }),
        )
        .toBeVisible();
    });
  });
});
