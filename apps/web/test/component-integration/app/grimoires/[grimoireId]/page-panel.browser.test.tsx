import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_PANEL_COPY } from "@/copy/features/grimoires/grimoire-panel.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { essayExportPath } from "@/util/features/essays/essay-path.ts";
import { grimoirePanel } from "../../../../support/parts/grimoire-panel/browser.ts";
import {
  LAPTOP_VIEWPORT,
  NARROWEST_VIEWPORT,
  reduceMotion,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import { mockEssayPage } from "../../../grimoires/grimoire-page-test-kit.ts";
import { applyTheme } from "../../../themes/theme-test-kit.ts";
import { FOX_GRIMOIRE } from "../../page-fixtures.ts";
import {
  openGrimoirePage,
  PASSAGE,
  setUpGrimoirePage,
} from "./grimoire-page-test-kit.tsx";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../../accounts/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () => import("../../../experience/experience-reads-test-kit.ts"),
);
vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

const CHOSEN_BREAK_MINUTES = 15;
const TODAY = "2026-11-18";

const MINUTES_AND_SECONDS: string = String.raw`\d+:\d{2}`;
// The pinned time left while the grimoire's Timer runs its first work.
const TIME_LEFT = new RegExp(
  `^${GRIMOIRE_PANEL_COPY.timeLeft(TIMER_COPY.phase("work"), MINUTES_AND_SECONDS)}$`,
  "u",
);

describe("grimoire Overview", () => {
  beforeEach(setUpGrimoirePage);

  afterEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
  });

  test("the grimoire panel starts closed and opens from its button", {
    tags: ["discoverability"],
  }, async () => {
    await openGrimoirePage();
    const panel = grimoirePanel.dialog();

    await expect.element(panel).not.toBeInTheDocument();

    await grimoirePanel.open();

    await expect.element(panel).toBeVisible();
  });

  test("the grimoire panel shows an essay's word count, daily totals and export link, and reopens on the last tab used", {
    tags: ["navigation-context"],
  }, async () => {
    await setViewport(NARROWEST_VIEWPORT);
    // A day before the ones in the table counts toward the total.
    mockEssayPage(PASSAGE, {
      today: TODAY,
      days: [
        { date: "2026-11-01", total: 200 },
        { date: TODAY, total: 140 },
      ],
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
        essayExportPath({ grimoireId: FOX_GRIMOIRE.id, essayId: PASSAGE.id }),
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

  test("the Notes tab shows an essay's notes, saves a new one, opens one to edit and removes one", {
    tags: ["navigation-context"],
  }, async () => {
    const note = {
      id: "0b9f8a52-6f39-4c1e-9d55-0c5a2f1c7e41",
      text: "Find the Allen figures",
      createdAt: new Date("2026-11-18T12:00:00Z"),
    };
    mockEssayPage(PASSAGE, { today: TODAY, notes: [note] });
    const save = vi
      .mocked(saveEssayNoteAction)
      .mockResolvedValue({ kind: "saved" });
    const address = { grimoireId: FOX_GRIMOIRE.id, essayId: PASSAGE.id };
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

    await notes
      .getByRole(...named("button", ESSAY_COPY.notes.editNote(note.text)))
      .click();

    await expect
      .element(panel.getByRole(...named("textbox", ESSAY_COPY.notes.field)))
      .toHaveValue(note.text);

    await panel.getByRole(...named("button", ESSAY_COPY.notes.cancel)).click();
    await notes
      .getByRole(...named("button", ESSAY_COPY.notes.removeNote(note.text)))
      .click();

    expect(save).toHaveBeenLastCalledWith({
      ...address,
      id: note.id,
      text: "",
    });
  });

  describe("the Timer in the grimoire panel", () => {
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

      clock.mockReturnValue(startedAt + MS_PER_SECOND);
      await vi.advanceTimersByTimeAsync(MS_PER_SECOND);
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
