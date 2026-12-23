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
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { EVERY_DAY, MONDAY } from "@/constants/features/schedules/schedules.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const TASKS: Passage = {
  id: passageIdFixture(),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 1,
};
const MONDAY_NAME: string = SCHEDULES_COPY.weekdays[MONDAY][0];
const SYNCED_AT = "2026-11-10T08:00:00Z";
const DROPPED = new TypeError("Failed to fetch");
const ZOTERO_LIST: ComponentProps<typeof PassageSettings> = {
  grimoireId: GRIMOIRE_ID,
  zotero: {
    passage: { ...TASKS, type: "zotero-collection" },
    collectionName: "Kites",
    checkable: false,
    syncedAt: new Date(SYNCED_AT),
    unavailable: undefined,
    lastSync: { kind: "synced", at: SYNCED_AT },
    references: [],
  },
};

function passage(): JSX.Element {
  return (
    <PassageSettings
      grimoireId={GRIMOIRE_ID}
      passage={TASKS}
      grimoires={[]}
      count={0}
    />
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

describe("a passage's settings", () => {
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
        essay={{ grimoireId: GRIMOIRE_ID, essayId: TASKS.id }}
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

  test("says so when removing a Zotero List gets no answer", async () => {
    vi.mocked(removeZoteroPassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    const remove = button(ZOTERO_COPY.settings.remove);
    await remove.click();
    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", ZOTERO_COPY.settings.removeConfirm.confirm))
      .click();

    await expect.element(failure()).toBeVisible();
    await expect.element(remove).toBeEnabled();
  });
});

describe("a passage's schedules", () => {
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
      kind: "saved",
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
