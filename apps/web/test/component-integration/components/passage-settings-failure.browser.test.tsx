// A passage's settings when a request gets no answer, such as when the
// connection drops: an alert says so, and the draft stays.

import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/features/schedules/schedule-actions.ts";
import {
  discardZoteroChangesAction,
  removeZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { EVERY_DAY, MONDAY } from "@/constants/features/schedules/schedules.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const TASKS: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 1,
};
const MONDAY_NAME: string = SCHEDULES_COPY.weekdays[MONDAY][0];
const SYNCED_AT = "2026-11-10T08:00:00Z";
const DROPPED = new TypeError("Failed to fetch");
const ZOTERO_LIST: ComponentProps<typeof PassageSettings> = {
  questId: GRIMOIRE_ID,
  zotero: {
    list: { ...TASKS, type: "zotero-collection" },
    collectionName: "Kites",
    checkmarkTag: undefined,
    markable: false,
    checkmarksShown: false,
    syncedAt: new Date(SYNCED_AT),
    unavailable: undefined,
    lastSync: {
      kind: "synced",
      at: SYNCED_AT,
      sent: 0,
      notesSent: 0,
      skipped: [],
      waiting: 0,
    },
    references: [],
    pending: 1,
  },
};

function passage(): JSX.Element {
  return (
    <PassageSettings questId={GRIMOIRE_ID} list={TASKS} quests={[]} count={0} />
  );
}

function button(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", name));
}

async function openSettings(settings: JSX.Element): Promise<void> {
  await render(settings);
  await button(PASSAGES_COPY.settings).click();
}

function failure(): ReturnType<typeof page.getByRole> {
  return page.getByRole("alert").filter({ hasText: PASSAGES_COPY.saveFailed });
}

describe("use_case_change_passage_settings", () => {
  test("keeps the draft when saving gets no answer", async () => {
    vi.mocked(savePassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", PASSAGES_COPY.fields.name));
    await name.fill("Errands");
    await button(PASSAGES_COPY.save).click();

    await expect.element(failure()).toBeVisible();
    await expect.element(name).toHaveValue("Errands");
  });

  test("says so when removing an essay gets no answer", async () => {
    vi.mocked(removeEssayAction).mockRejectedValueOnce(DROPPED);
    await openSettings(
      <PassageSettings
        essay={{ questId: GRIMOIRE_ID, essayId: TASKS.id }}
        title="Kites"
        wordGoal={null}
      />,
    );
    await button(ESSAY_COPY.removeEssay).click();
    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", ESSAY_COPY.removeEssay))
      .click();

    await expect.element(failure()).toBeVisible();
  });

  test.each([
    {
      request: "removing a Zotero List",
      action: vi.mocked(removeZoteroPassageAction),
      open: ZOTERO_COPY.settings.remove,
      confirm: ZOTERO_COPY.settings.removeConfirm.confirm,
    },
    {
      request: "discarding changes to a Zotero List",
      action: vi.mocked(discardZoteroChangesAction),
      open: ZOTERO_COPY.settings.discard,
      confirm: ZOTERO_COPY.settings.discardConfirm.confirm,
    },
  ])(
    "says so when $request gets no answer",
    async ({ action, open, confirm }) => {
      action.mockRejectedValueOnce(DROPPED);
      await openSettings(<PassageSettings {...ZOTERO_LIST} />);
      await button(open).click();
      await page
        .getByRole("alertdialog")
        .getByRole(...named("button", confirm))
        .click();

      await expect.element(failure()).toBeVisible();
      await expect.element(button(open)).toBeEnabled();
    },
  );

  test("says when a Zotero List's changes were discarded", async () => {
    vi.mocked(discardZoteroChangesAction).mockResolvedValueOnce({
      ok: true,
      message: ZOTERO_COPY.settings.discarded,
    });
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    await button(ZOTERO_COPY.settings.discard).click();
    await page
      .getByRole("alertdialog")
      .getByRole(
        ...named("button", ZOTERO_COPY.settings.discardConfirm.confirm),
      )
      .click();

    await expect
      .element(page.getByText(ZOTERO_COPY.settings.discarded))
      .toBeVisible();
  });
});

describe("use_case_schedule_passage", () => {
  test("keeps the draft when saving a schedule gets no answer", async () => {
    vi.mocked(savePassageScheduleAction).mockRejectedValueOnce(DROPPED);
    await openSettings(passage());
    await button(SCHEDULES_COPY.add).click();
    const form = page.getByRole(...named("form", SCHEDULES_COPY.addForm));
    const start = form.getByLabelText(SCHEDULES_COPY.start);
    await start.fill("07:15");
    await form.getByRole(...named("checkbox", MONDAY_NAME)).click();
    await form.getByRole(...named("button", SCHEDULES_COPY.add)).click();

    await expect.element(failure()).toBeVisible();
    await expect.element(start).toHaveValue("07:15");
    await expect
      .element(form.getByRole(...named("checkbox", MONDAY_NAME)))
      .toBeChecked();
  });

  test("keeps the schedule when removing it gets no answer", async () => {
    vi.mocked(readPassageSchedulesAction).mockResolvedValueOnce({
      ok: true,
      schedules: [
        {
          id: crypto.randomUUID(),
          days: [...EVERY_DAY],
          startMinute: 540,
          endMinute: 660,
          color: 0,
        },
      ],
    });
    vi.mocked(removePassageScheduleAction).mockRejectedValueOnce(DROPPED);
    await openSettings(passage());
    const remove = button(
      SCHEDULES_COPY.remove("9:00 AM–11:00 AM · Every day"),
    );
    await remove.click();

    await expect.element(failure()).toBeVisible();
    await expect.element(remove).toBeVisible();
  });
});
