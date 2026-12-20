import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { saveEssayNoteAction } from "@/actions/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/passages/passage-actions.ts";
import { pinPassageAction } from "@/actions/passages/passage-pin-actions.ts";
import { changeSpellAction } from "@/actions/passages/spell-actions.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { readEssayNotes } from "@/server/reads/essays/essay-note-reads.ts";
import { readEssayOutline } from "@/server/reads/essays/essay-reads.ts";
import { readEssayTools } from "@/server/reads/essays/essay-word-reads.ts";
import { getGrimoire } from "@/server/reads/grimoires/grimoire-reads.ts";
import { listGrimoirePeople } from "@/server/reads/grimoires/membership-reads.ts";
import { readPassagePins } from "@/server/reads/passages/passage-pin-reads.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  PASSAGE_ID,
  type PassageKind,
} from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { GRIMOIRE_PANEL_COPY } from "@/shared/presentation/copy/grimoire-sidebar.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { REORDER_COPY } from "@/shared/presentation/copy/reorder.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { essayExportPath } from "@/shared/presentation/essays/paragraph.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { grimoirePanel } from "../../../../support/parts/grimoire-panel/browser.ts";
import { newPassageKindName } from "../../../../support/parts/new-list/names.ts";
import {
  boxOf,
  LAPTOP_VIEWPORT,
  NARROWEST_VIEWPORT,
  reduceMotion,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { chooseOption } from "../../../../support/stable/combobox.browser.ts";
import { named } from "../../../../support/stable/named.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "../../../auth/current-user-test-kit.ts";
import { replace } from "../../../components/router-test-kit.ts";
import {
  FIRST_TASK,
  mockGrimoireOverview,
  PHRASE,
  PHRASES,
  TASKS,
} from "../../../grimoires/grimoire-overview-fixtures.ts";
import { savedWithHistory } from "../../../passages/saved-passage-change.ts";
import { applyTheme } from "../../../themes/theme-test-kit.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import { inPageFrame } from "../../page-frame-test-kit.tsx";
import { inSiteFrame } from "../../site-frame-test-kit.tsx";
import { siteHeaderAt } from "../../site-header-test-kit.tsx";

vi.mock(
  import("@/server/auth/current-user.ts"),
  () => import("../../../auth/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/writes/experience/experience-store.ts"),
  () => import("../../../experience/experience-store-test-kit.ts"),
);
vi.mock(
  import("@/server/reads/experience/experience-reads.ts"),
  () => import("../../../experience/experience-reads-test-kit.ts"),
);
vi.mock(import("@/server/reads/grimoires/grimoire-reads.ts"), () => ({
  getGrimoire:
    vi.fn<
      typeof import("@/server/reads/grimoires/grimoire-reads.ts").getGrimoire
    >(),
}));
vi.mock(
  import("next/navigation"),
  () => import("../../../components/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

const PASSAGE: Passage = {
  id: PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513"),
  position: 0,
  name: "Bench",
  type: "task",
  version: 0,
};

// An unpinned task list after Tasks and Phrases, with one open task.
const CHORES: Passage = {
  id: PASSAGE_ID.parse("6a1f0c2e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  position: 2,
  name: "Chores",
  type: "task",
  version: 0,
};
const CHORE: Spell = {
  id: SPELL_ID.parse("7b2a1d3f-4c5e-4f6a-9b0c-1d2e3f4a5b6c"),
  text: "Find subtitles for the film night",
  taskNumber: 40,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  day: null,
  createdAt: new Date("2026-11-20T09:00:00Z"),
};

// Has the quest's Overview hold Tasks and Phrases, pinned, and Chores,
// unpinned.
function mockChores(): void {
  mockGrimoireOverview();
  const items = vi.mocked(readSpellsNow).getMockImplementation();
  vi.mocked(readPassages).mockResolvedValue([TASKS, PHRASES, CHORES]);
  vi.mocked(readSpellsNow).mockImplementation(
    (user, quest, listId, ...rest) => {
      if (listId === CHORES.id) {
        return Promise.resolve([CHORE]);
      }
      if (items === undefined) {
        return Promise.resolve([]);
      }
      return items(user, quest, listId, ...rest);
    },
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

const ONE_SECOND_MS = 1000;
const CHOSEN_BREAK_MINUTES = 15;

async function open(
  quest: Grimoire,
  section?: string,
  panel?: string,
): Promise<void> {
  vi.mocked(getGrimoire).mockResolvedValue(quest);
  const params = Promise.resolve({ grimoireId: quest.id });
  const content = await GrimoirePage({
    params,
    searchParams: Promise.resolve({ section, panel }),
  });
  await render(inPageFrame(content));
}

// The pinned time left while the quest's Timer runs its first work.
const TIME_LEFT = new RegExp(
  `^${GRIMOIRE_PANEL_COPY.timeLeft(TIMER_COPY.phase("work"), String.raw`\d+:\d{2}`)}$`,
  "u",
);
// The Pinned and All lists sections, named and then counted.
const PINNED_SECTION = new RegExp(
  `^${GRIMOIRE_OVERVIEW_COPY.pinned.title} `,
  "u",
);
const ALL_PASSAGES_SECTION = new RegExp(
  `^${GRIMOIRE_OVERVIEW_COPY.allPassages.title} `,
  "u",
);

// The New list dialog's title on either step.
const NEW_PASSAGE_TITLE = /^New /u;

describe("quest Overview", () => {
  beforeEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
    signInAs(SIGNED_IN_USER);
    vi.mocked(readPassages).mockResolvedValue([PASSAGE]);
    vi.mocked(readPassagePins).mockResolvedValue([
      { id: PASSAGE.id, row: null },
    ]);
    vi.mocked(listGrimoirePeople).mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
  });

  test("use_case_open_grimoire", { tags: ["discoverability"] }, async () => {
    await open(FOX_GRIMOIRE);

    await expect
      .element(
        page
          .getByRole(...named("region", PINNED_SECTION))
          .getByRole(...named("link", PASSAGE.name)),
      )
      .toHaveAttribute(
        "href",
        `/grimoires/${FOX_GRIMOIRE.id}?section=${PASSAGE.id}`,
      );
  });

  describe("use_case_open_grimoire: pinned list item dialogs", () => {
    const Adder = GRIMOIRE_OVERVIEW_COPY.adder;
    const TasksAdd = GRIMOIRE_OVERVIEW_COPY.addTo(TASKS.type, TASKS.name);

    function tasks(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("region", TASKS.name));
    }

    function opener(): ReturnType<typeof page.getByRole> {
      return tasks().getByRole(...named("button", TasksAdd));
    }

    function dialog(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("dialog", TasksAdd));
    }

    function field(): ReturnType<typeof page.getByRole> {
      return dialog().getByRole(...named("textbox", Adder.text(TASKS.type)));
    }

    beforeEach(() => {
      mockGrimoireOverview();
      vi.mocked(changeSpellAction)
        .mockReset()
        .mockResolvedValue(
          savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, TASKS.version + 1),
        );
    });

    test("opens on an empty field, adds the task, closes and offers Undo and Redo in its list", {
      tags: ["keyboard-focus", "feedback-recovery"],
    }, async () => {
      await open(FOX_GRIMOIRE);
      await opener().click();

      await expect.element(field()).toHaveFocus();
      await expect.element(field()).toHaveValue("");

      await field().fill("Read a chapter aloud");
      await userEvent.keyboard("{Enter}");

      expect(changeSpellAction).toHaveBeenLastCalledWith({
        questId: FOX_GRIMOIRE.id,
        listId: TASKS.id,
        change: { kind: "add", text: "Read a chapter aloud" },
      });
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(opener()).toHaveFocus();
      await expect
        .element(page.getByText(PASSAGES_COPY.savedChange))
        .toBeVisible();

      const redoVersion = TASKS.version + 2;
      vi.mocked(changeSpellAction).mockResolvedValueOnce(
        savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, redoVersion, "redo"),
      );
      await page.getByRole(...named("button", PASSAGES_COPY.undo)).click();

      expect(changeSpellAction).toHaveBeenLastCalledWith({
        questId: FOX_GRIMOIRE.id,
        listId: TASKS.id,
        change: { kind: "undo", version: TASKS.version + 1 },
      });

      await expect
        .element(page.getByText(PASSAGES_COPY.undoneChange))
        .toBeVisible();

      vi.mocked(changeSpellAction).mockResolvedValueOnce(
        savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, redoVersion + 1),
      );
      await page.getByRole(...named("button", PASSAGES_COPY.redo)).click();

      expect(changeSpellAction).toHaveBeenLastCalledWith({
        questId: FOX_GRIMOIRE.id,
        listId: TASKS.id,
        change: { kind: "redo", version: redoVersion },
      });
      await expect
        .element(page.getByRole(...named("button", PASSAGES_COPY.undo)))
        .toBeVisible();
    });
  });

  describe("use_case_open_grimoire: dragging a spell to another pinned passage", () => {
    function handleOf(spell: Spell): ReturnType<typeof page.getByRole> {
      return page
        .getByRole(...named("region", TASKS.name))
        .getByRole(...named("button", REORDER_COPY.reorder(spell.text)));
    }

    beforeEach(() => {
      mockGrimoireOverview();
      vi.mocked(changeSpellAction).mockReset();
    });

    test("drops a task on a spell in another pinned passage, just before it", {
      tags: ["visual-pointer"],
    }, async () => {
      const move = holdAction(vi.mocked(changeSpellAction));
      await open(FOX_GRIMOIRE);
      const phrase = page
        .getByRole(...named("region", PHRASES.name))
        .getByRole("listitem")
        .filter({ hasText: PHRASE.text });
      const { width } = await boxOf(phrase);

      await userEvent.dragAndDrop(handleOf(FIRST_TASK), phrase, {
        force: true,
        targetPosition: { x: width / 2, y: 2 },
      });

      await expect(move.called).resolves.toStrictEqual([
        {
          questId: FOX_GRIMOIRE.id,
          listId: TASKS.id,
          change: {
            kind: "move",
            id: FIRST_TASK.id,
            destination: PHRASES.id,
            before: PHRASE.id,
          },
        },
      ]);

      move.answer({ kind: "saved" });

      await expect
        .element(page.getByText(REORDER_COPY.moved))
        .toBeInTheDocument();
    });
  });

  describe("use_case_pin_passages", () => {
    function pinned(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("region", PINNED_SECTION));
    }

    function allPassages(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("region", ALL_PASSAGES_SECTION));
    }

    beforeEach(() => {
      mockChores();
    });

    test("pins a list from All lists at the end of Pinned, before the server replies", async () => {
      const pin = holdAction(vi.mocked(pinPassageAction));
      await open(FOX_GRIMOIRE);

      await expect.poll(pinnedNames).toStrictEqual([TASKS.name, PHRASES.name]);
      await expect
        .element(pinned().getByRole(...named("region", CHORES.name)))
        .not.toBeInTheDocument();

      await allPassages()
        .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(CHORES.name)))
        .click();

      await expect(pin.called).resolves.toStrictEqual([
        FOX_GRIMOIRE.id,
        CHORES.id,
        true,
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
  });

  describe("use_case_set_up_passage: New list", () => {
    const dialogCopy = GRIMOIRE_OVERVIEW_COPY.newPassage;

    // The dialog, named New list on its first step and for the kind chosen
    // on its second.
    function dialog(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("dialog", NEW_PASSAGE_TITLE));
    }

    async function openNewPassage(quest: Grimoire): Promise<void> {
      await open(quest);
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
      await openNewPassage(FOX_GRIMOIRE);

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
      expect(changeSpellAction).not.toHaveBeenCalled();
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

  test("use_case_grimoire_panel", {
    tags: ["discoverability"],
  }, async () => {
    await open(FOX_GRIMOIRE);
    const panel = grimoirePanel.dialog();

    await expect.element(panel).not.toBeInTheDocument();

    await grimoirePanel.open();

    await expect.element(panel.getByRole("tab")).not.toBeInTheDocument();
    await expect
      .element(panel.getByRole(...named("link", GRIMOIRE_MEMBERS_COPY.heading)))
      .not.toBeInTheDocument();

    await expect
      .element(panel.getByRole(...named("button", TIMER_COPY.start)))
      .toBeVisible();
  });

  test("use_case_essay_tools", { tags: ["navigation-context"] }, async () => {
    await setViewport(NARROWEST_VIEWPORT);
    vi.mocked(readPassages).mockResolvedValue([{ ...PASSAGE, type: "essay" }]);
    vi.mocked(readEssayOutline).mockResolvedValue({
      nodes: [],
      lastEdited: undefined,
      wordGoal: null,
    });
    const today = "2026-11-18";
    vi.mocked(readEssayTools).mockResolvedValue({
      id: PASSAGE.id,
      title: PASSAGE.name,
      today,
      count: 340,
      paragraphCount: 3,
      wordGoal: null,
      days: [{ date: today, total: 140 }],
    });
    await open(FOX_GRIMOIRE, PASSAGE.id);
    const panel = grimoirePanel.dialog();
    const essay = grimoirePanel.tab(GRIMOIRE_PANEL_COPY.tabNames.essay);
    const timer = grimoirePanel.tab(GRIMOIRE_PANEL_COPY.tabNames.timer);
    await grimoirePanel.open();

    await expect.element(essay).toHaveAttribute("aria-selected", "true");
    await expect.element(panel.getByText("340 words")).toBeVisible();
    await expect
      .element(panel.getByText("to the next experience", { exact: false }))
      .not.toBeInTheDocument();
    await expect
      .element(
        panel
          .getByRole(...named("table", ESSAY_COPY.dayTotals))
          .getByRole(...named("cell", "+140")),
      )
      .toBeVisible();
    await expect
      .element(panel.getByRole(...named("link", ESSAY_COPY.export)))
      .toHaveAttribute(
        "href",
        essayExportPath({ questId: FOX_GRIMOIRE.id, essayId: PASSAGE.id }),
      );

    await timer.click();

    await expect
      .element(panel.getByRole(...named("button", TIMER_COPY.start)))
      .toBeVisible();

    await panel.getByRole(...named("button", TIMER_COPY.start)).click();
    await essay.click();
    await panel.getByRole(...named("button", TIME_LEFT)).click();

    await grimoirePanel.closeButton().click();
    await grimoirePanel.open();

    await expect.element(timer).toHaveAttribute("aria-selected", "true");

    await setViewport(LAPTOP_VIEWPORT);

    await expect.element(timer).toBeVisible();
  });

  test("use_case_note_essay", { tags: ["navigation-context"] }, async () => {
    vi.mocked(readPassages).mockResolvedValue([{ ...PASSAGE, type: "essay" }]);
    vi.mocked(readEssayOutline).mockResolvedValue({
      nodes: [],
      lastEdited: undefined,
      wordGoal: null,
    });
    vi.mocked(readEssayTools).mockResolvedValue({
      id: PASSAGE.id,
      title: PASSAGE.name,
      today: "2026-11-18",
      count: 0,
      paragraphCount: 0,
      wordGoal: null,
      days: [],
    });
    const note = {
      id: "0b9f8a52-6f39-4c1e-9d55-0c5a2f1c7e41",
      text: "Find the Allen figures",
      createdAt: new Date("2026-11-18T12:00:00Z"),
    };
    vi.mocked(readEssayNotes).mockResolvedValue([note]);
    const save = vi.mocked(saveEssayNoteAction).mockResolvedValue({ ok: true });
    const address = { questId: FOX_GRIMOIRE.id, essayId: PASSAGE.id };
    await open(FOX_GRIMOIRE, PASSAGE.id);
    const panel = grimoirePanel.dialog();
    await grimoirePanel.open();
    await grimoirePanel.tab(GRIMOIRE_PANEL_COPY.tabNames.notes).click();
    const notes = panel.getByRole(...named("list", ESSAY_COPY.notes.heading));

    await expect.element(notes.getByText(note.text)).toBeVisible();

    await panel.getByRole(...named("button", ESSAY_COPY.notes.add)).click();
    await userEvent.fill(
      panel.getByRole(...named("textbox", ESSAY_COPY.notes.field)),
      "Ask about 1801",
    );
    await panel.getByRole(...named("button", ESSAY_COPY.notes.save)).click();

    expect(save).toHaveBeenLastCalledWith({
      ...address,
      id: undefined,
      text: "Ask about 1801",
    });

    await notes.getByRole(...named("button", ESSAY_COPY.notes.edit)).click();

    await expect
      .element(panel.getByRole(...named("textbox", ESSAY_COPY.notes.field)))
      .toHaveValue(note.text);

    await panel.getByRole(...named("button", ESSAY_COPY.notes.cancel)).click();
    await notes.getByRole(...named("button", ESSAY_COPY.notes.delete)).click();

    expect(save).toHaveBeenLastCalledWith({
      ...address,
      id: note.id,
      text: "",
    });
  });

  test("use_case_tailored_grimoire_overviews", {
    tags: ["discoverability"],
  }, async () => {
    const grimoire: Grimoire = { ...FOX_GRIMOIRE, status: "deleted" };
    vi.mocked(getGrimoire).mockResolvedValue(grimoire);
    const content = await GrimoirePage({
      params: Promise.resolve({ grimoireId: grimoire.id }),
      searchParams: Promise.resolve({}),
    });
    await render(
      await inSiteFrame(
        content,
        await siteHeaderAt(["grimoires", grimoire.id]),
      ),
    );

    const header = page.getByRole("banner");

    await expect
      .element(header.getByText(GRIMOIRE_STATUS_COPY.labels.deleted))
      .toBeVisible();
    await expect
      .element(
        header.getByRole(...named("button", GRIMOIRE_STATUS_COPY.restore)),
      )
      .toBeVisible();
  });

  test("use_case_tasks_panel", { tags: ["discoverability"] }, async () => {
    await open(FOX_GRIMOIRE, PASSAGE.id);

    await expect
      .element(page.getByRole(...named("heading", "Bench")))
      .toBeVisible();
    await expect
      .element(
        page.getByRole(...named("searchbox", "Search or add a task to Bench")),
      )
      .toBeVisible();
  });

  describe("use_case_timer_grimoire_panel", () => {
    beforeEach(async () => {
      // The side panel slide tests cover motion with real pointer input.
      await reduceMotion();
      applyTheme("espresso-leather");
    });

    afterEach(async () => {
      await reduceMotion(false);
    });

    const panel = grimoirePanel.dialog();
    const expand = grimoirePanel.trigger();
    const start = panel.getByRole(...named("button", TIMER_COPY.start));
    const countdown = panel.getByRole(
      ...named("timer", TIMER_COPY.remainingLabel),
    );

    test("keeps the Timer schedule when the dock closes and reopens by keyboard", {
      tags: ["keyboard-focus"],
    }, async ({ onTestFinished }) => {
      await open(FOX_GRIMOIRE);

      await grimoirePanel.open();
      await chooseOption(
        panel.getByLabelText(TIMER_COPY.workLabel),
        "25 minutes",
      );
      await chooseOption(
        panel.getByLabelText(TIMER_COPY.breakLabel),
        TIMER_COPY.minutes(CHOSEN_BREAK_MINUTES),
      );

      const startedAt = Date.now();
      const clock = vi.spyOn(Date, "now").mockReturnValue(startedAt);
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      onTestFinished(() => {
        vi.useRealTimers();
        clock.mockRestore();
      });
      start.element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(countdown).toHaveTextContent("25:00");

      const dialog = panel.element();
      grimoirePanel.closeButton().element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(dialog).not.toBeVisible();
      await expect.element(expand).toHaveFocus();
      expect(expand.element()).toHaveAttribute("aria-expanded", "false");

      clock.mockReturnValue(startedAt + ONE_SECOND_MS);
      await vi.advanceTimersByTimeAsync(ONE_SECOND_MS);
      await userEvent.keyboard("{Enter}");

      await expect.element(countdown).toHaveTextContent("24:59");
      await expect
        .element(
          panel.getByText(
            TIMER_COPY.nextWithMinutes(
              TIMER_COPY.next("break"),
              CHOSEN_BREAK_MINUTES,
            ),
          ),
        )
        .toBeVisible();
    });
  });
});
