import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { saveEssayNoteAction } from "@/actions/essays/essay-actions.ts";
import { ESSAY_COPY } from "@/copy/essay.ts";
import { GRIMOIRE_PANEL_COPY } from "@/copy/grimoire-sidebar.ts";
import { TIMER_COPY } from "@/copy/timer.ts";
import { readEssayNotes } from "@/server/db/features/essays/essay-note-reads.ts";
import { readEssayOutline } from "@/server/db/features/essays/essay-reads.ts";
import { readEssayTools } from "@/server/db/features/essays/essay-word-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { essayExportPath } from "@/shared/paths/essay-path.ts";
import { grimoirePanel } from "../../../../support/parts/grimoire-panel/browser.ts";
import {
  LAPTOP_VIEWPORT,
  NARROWEST_VIEWPORT,
  reduceMotion,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import { applyTheme } from "../../../themes/theme-test-kit.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import {
  openGrimoirePage,
  PASSAGE,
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

const ONE_SECOND_MS = 1000;
const CHOSEN_BREAK_MINUTES = 15;
const TODAY = "2026-11-18";

const MINUTES_AND_SECONDS: string = String.raw`\d+:\d{2}`;
// The pinned time left while the quest's Timer runs its first work.
const TIME_LEFT = new RegExp(
  `^${GRIMOIRE_PANEL_COPY.timeLeft(TIMER_COPY.phase("work"), MINUTES_AND_SECONDS)}$`,
  "u",
);

type EssayTools = NonNullable<Awaited<ReturnType<typeof readEssayTools>>>;

// Has PASSAGE be an essay with an empty outline and these words.
function mockEssay(
  words: Pick<EssayTools, "count" | "paragraphCount" | "days">,
): void {
  vi.mocked(readPassages).mockResolvedValue([{ ...PASSAGE, type: "essay" }]);
  vi.mocked(readEssayOutline).mockResolvedValue({
    nodes: [],
    lastEdited: undefined,
    wordGoal: null,
  });
  vi.mocked(readEssayTools).mockResolvedValue({
    id: PASSAGE.id,
    title: PASSAGE.name,
    today: TODAY,
    wordGoal: null,
    ...words,
  });
}

describe("quest Overview", () => {
  beforeEach(setUpGrimoirePage);

  afterEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
  });

  test("use_case_grimoire_panel", {
    tags: ["discoverability"],
  }, async () => {
    await openGrimoirePage();
    const panel = grimoirePanel.dialog();

    await expect.element(panel).not.toBeInTheDocument();

    await grimoirePanel.open();

    await expect.element(panel).toBeVisible();
  });

  test("use_case_essay_tools", { tags: ["navigation-context"] }, async () => {
    await setViewport(NARROWEST_VIEWPORT);
    mockEssay({
      count: 340,
      paragraphCount: 3,
      days: [{ date: TODAY, total: 140 }],
    });
    await openGrimoirePage(PASSAGE.id);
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
    mockEssay({ count: 0, paragraphCount: 0, days: [] });
    const note = {
      id: "0b9f8a52-6f39-4c1e-9d55-0c5a2f1c7e41",
      text: "Find the Allen figures",
      createdAt: new Date("2026-11-18T12:00:00Z"),
    };
    vi.mocked(readEssayNotes).mockResolvedValue([note]);
    const save = vi.mocked(saveEssayNoteAction).mockResolvedValue({ ok: true });
    const address = { questId: FOX_GRIMOIRE.id, essayId: PASSAGE.id };
    await openGrimoirePage(PASSAGE.id);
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

  describe("use_case_timer_grimoire_panel", () => {
    beforeEach(async () => {
      // The side panel slide tests cover motion with real pointer input.
      await reduceMotion();
      applyTheme("espresso-leather");
    });

    afterEach(async () => {
      await reduceMotion("no-preference");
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
      await openGrimoirePage();

      await grimoirePanel.open();
      await panel
        .getByLabelText(TIMER_COPY.workLabel)
        .selectOptions("25 minutes");
      await panel
        .getByLabelText(TIMER_COPY.breakLabel)
        .selectOptions(TIMER_COPY.minutes(CHOSEN_BREAK_MINUTES));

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
