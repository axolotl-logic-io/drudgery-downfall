import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup } from "vitest-browser-react";
import { mockEssayPage } from "#tests/runners/vitest/browser/shared/grimoire-page-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { essayPanel } from "#tests/runners/vitest/browser/shared/parts/essay-panel/browser.ts";
import {
  LAPTOP_VIEWPORT,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { HeaderAt } from "@/components/features/site/header-at.tsx";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { ESSAY_PANEL_COPY } from "@/copy/features/essays/essay-panel.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { essayExportPath } from "@/util/features/essays/essay-path.ts";
import {
  openGrimoirePage,
  PASSAGE,
  setUpGrimoirePage,
} from "./render-grimoire-page-test-kit.tsx";

const CHOSEN_BREAK_MINUTES = 15;
const TODAY = "2026-11-18";

const PARAGRAPH = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: null,
  content: "The roads closed.",
  version: 0,
} as const;

const MINUTES_AND_SECONDS = String.raw`\d+:\d{2}`;
const TIME_LEFT = new RegExp(
  `^${ESSAY_PANEL_COPY.timeLeft(TIMER_COPY.phase("work"), MINUTES_AND_SECONDS)}$`,
  "u",
);

describe("the Essay panel", () => {
  beforeEach(setUpGrimoirePage);

  test("takes the Timer panel's place on an essay's page, but not on the overview", async () => {
    const path = ["grimoires", FOX_GRIMOIRE.id];
    const timer = page.getByRole(...named("button", TIMER_COPY.openPanel));
    const essay = essayPanel.trigger();
    const query = { section: PASSAGE.id };
    await openGrimoirePage(undefined, await HeaderAt({ path }));

    await expect.element(timer).toBeVisible();
    await expect.element(essay).not.toBeInTheDocument();

    await cleanup();
    mockEssayPage(PASSAGE, { today: TODAY });
    await openGrimoirePage(PASSAGE.id, await HeaderAt({ path, query }));

    await expect.element(essay).toBeVisible();
    await expect.element(timer).not.toBeInTheDocument();
  });

  test("starts closed and opens from its button", async () => {
    mockEssayPage(PASSAGE, { today: TODAY });
    await openGrimoirePage(PASSAGE.id);
    const panel = essayPanel.dialog();

    await expect.element(panel).not.toBeInTheDocument();

    await essayPanel.open();

    await expect.element(panel).toBeVisible();
  });

  test("shows an essay's word count, daily totals and export link, and reopens on the last tab used", async () => {
    await setViewport(NARROWEST_VIEWPORT);
    mockEssayPage(PASSAGE, {
      today: TODAY,
      nodes: [PARAGRAPH],
      days: [{ date: TODAY, total: 140 }],
    });
    await openGrimoirePage(PASSAGE.id);
    const panel = essayPanel.dialog();
    const essay = essayPanel.tab(ESSAY_PANEL_COPY.tabNames.essay);
    const timer = essayPanel.tab(ESSAY_PANEL_COPY.tabNames.timer);
    await essayPanel.open();

    await expect.element(essay).toHaveAttribute("aria-selected", "true");
    await expect.element(panel.getByText("3 words")).toBeVisible();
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

    await essayPanel.closeButton().click();
    await essayPanel.open();

    await expect.element(timer).toHaveAttribute("aria-selected", "true");

    await setViewport(LAPTOP_VIEWPORT);

    await expect.element(timer).toBeVisible();
  });

  test("the Notes tab lists an essay's notes, and saves a new one to that essay", async () => {
    const note = {
      id: "0b9f8a52-6f39-4c1e-9d55-0c5a2f1c7e41",
      text: "Find the Allen figures",
      createdAt: new Date("2026-11-18T12:00:00Z"),
    };
    mockEssayPage(PASSAGE, { today: TODAY, notes: [note] });
    const save = vi
      .mocked(saveEssayNoteAction)
      .mockResolvedValue({ kind: "saved" });
    await openGrimoirePage(PASSAGE.id);
    const panel = essayPanel.dialog();
    await essayPanel.open();
    await essayPanel.tab(ESSAY_PANEL_COPY.tabNames.notes).click();

    await expect
      .element(
        panel
          .getByRole(...named("list", ESSAY_COPY.notes.heading))
          .getByText(note.text),
      )
      .toBeVisible();

    await panel.getByRole(...named("button", ESSAY_COPY.notes.add)).click();
    await userEvent.fill(
      panel.getByRole(...named("textbox", ESSAY_COPY.notes.field)),
      "Ask about 1801",
    );
    await panel.getByRole(...named("button", ESSAY_COPY.notes.save)).click();

    expect(save).toHaveBeenLastCalledWith({
      grimoireId: FOX_GRIMOIRE.id,
      essayId: PASSAGE.id,
      id: undefined,
      text: "Ask about 1801",
    });
  });

  describe("the Timer tab", () => {
    beforeEach(async () => {
      await reduceMotion();
    });

    const panel = essayPanel.dialog();
    const expand = essayPanel.trigger();
    const start = panel.getByRole(...named("button", TIMER_COPY.start));
    const countdown = panel.getByRole(
      ...named("timer", TIMER_COPY.remainingLabel),
    );

    test("keeps the Timer schedule when the dock closes and reopens by keyboard", async ({
      onTestFinished,
    }) => {
      mockEssayPage(PASSAGE, { today: TODAY });
      await openGrimoirePage(PASSAGE.id);

      await essayPanel.open();
      await essayPanel.tab(ESSAY_PANEL_COPY.tabNames.timer).click();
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
      });
      start.element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(countdown).toHaveTextContent("25:00");

      const dialog = panel.element();
      essayPanel.closeButton().element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(dialog).not.toBeVisible();
      await expect.element(expand).toHaveFocus();
      expect(expand.element()).toHaveAttribute("aria-expanded", "false");

      clock.mockReturnValue(startedAt + MS_PER_SECOND);
      await vi.advanceTimersByTimeAsync(MS_PER_SECOND);
      await userEvent.keyboard("{Enter}");

      await expect.element(countdown).toHaveTextContent("24:59");
      await expect
        .element(panel.getByText("Next · Break 15 min"))
        .toBeVisible();
    });
  });
});
