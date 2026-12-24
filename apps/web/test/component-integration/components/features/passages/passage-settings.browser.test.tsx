// A passage's settings in the browser: what the name's field says when the
// server refuses the name, how the dialog waits for a save, how a schedule's
// form takes and gives back focus, and what Undo and the next page say. What
// the settings save is the server tests'.

import type { JSX } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/features/schedules/schedule-actions.ts";
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { EVERY_DAY } from "@/constants/features/schedules/schedules.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { PassageSchedule } from "@/domain/features/schedules/passage-schedule.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import { usePathname } from "../../../../support/router-test-kit.ts";
import { retype } from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

const GRIMOIRE_ID = grimoireIdFixture();
const TASKS: Passage = {
  id: passageIdFixture(),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 1,
};
const SCHEDULE: PassageSchedule = {
  id: crypto.randomUUID(),
  days: [...EVERY_DAY],
  startMinute: 540,
  endMinute: 660,
  color: 0,
};
const WHEN = "9:00 AM–11:00 AM · Every day";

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

function dialog(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("dialog", PASSAGES_COPY.settings));
}

function scheduleForm(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("form", name));
}

async function openSettings(settings: JSX.Element): Promise<void> {
  await render(settings);
  await button(PASSAGES_COPY.settings).click();
}

describe("a passage's settings", () => {
  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    vi.mocked(savePassageAction).mockResolvedValueOnce({
      draft: { name: long, type: "task" },
      nameProblem: PASSAGES_COPY.nameProblem("tooLong"),
    });
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", PASSAGES_COPY.fields.name));
    await retype(name, long);
    await button(PASSAGES_COPY.save).click();

    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${PASSAGES_COPY.nameHint} ${PASSAGES_COPY.nameProblem("tooLong")}`,
      );
    await expect.element(name).toHaveValue(long);
    await expect.element(name).toHaveFocus();
  });

  test("the dialog stays open until its save is answered", async () => {
    const save = holdAction(vi.mocked(savePassageAction));
    await openSettings(passage());
    await button(PASSAGES_COPY.save).click();
    await save.called;

    await expect.element(button(PASSAGES_COPY.closeSettings)).toBeDisabled();
    await expect.element(button(PASSAGES_COPY.cancel)).toBeDisabled();

    await userEvent.keyboard("{Escape}");

    await expect.element(dialog()).toBeVisible();

    save.answer({ saved: true });

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(page.getByText(PASSAGES_COPY.saved)).toBeVisible();
  });

  test("the grimoire says that an essay was removed once it opens", {
    tags: ["feedback-recovery"],
  }, async () => {
    const home = grimoirePath(GRIMOIRE_ID);
    // What Next rejects a Server Action with when it redirects. Next's own
    // boundary would catch it; here the page is drawn in a root that does.
    vi.mocked(removeEssayAction).mockRejectedValueOnce(
      Object.assign(new Error("NEXT_REDIRECT"), {
        digest: `NEXT_REDIRECT;push;${home};303;`,
      }),
    );
    const redirected = Promise.withResolvers<unknown>();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container, {
      onUncaughtError: redirected.resolve,
    });
    root.render(
      <NotificationProvider>
        <PassageSettings
          essay={{ grimoireId: GRIMOIRE_ID, essayId: TASKS.id }}
          title="Kites"
          wordGoal={null}
        />
      </NotificationProvider>,
    );
    try {
      await button(PASSAGES_COPY.settings).click();
      await button(ESSAY_COPY.removeEssay).click();
      await page
        .getByRole(...named("alertdialog", ESSAY_COPY.removeTitle))
        .getByRole(...named("button", ESSAY_COPY.removeEssay))
        .click();
      await redirected.promise;
    } finally {
      root.unmount();
      container.remove();
    }

    usePathname.mockReturnValue(home);
    await render(<PassageArrival />);

    await expect.element(page.getByText(PASSAGES_COPY.removed)).toBeVisible();
  });
});

describe("a passage's schedules", () => {
  beforeEach(() => {
    vi.mocked(readPassageSchedulesAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
  });

  test("a schedule's form takes focus, and Escape closes only the form and gives focus back", {
    tags: ["keyboard-focus"],
  }, async () => {
    await openSettings(passage());
    await button(SCHEDULES_COPY.add).click();
    const adding = scheduleForm(SCHEDULES_COPY.addForm);

    await expect
      .element(adding.getByLabelText(SCHEDULES_COPY.start))
      .toHaveFocus();

    await userEvent.keyboard("{Escape}");

    await expect.element(adding).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    await expect.element(button(SCHEDULES_COPY.add)).toHaveFocus();

    await button(SCHEDULES_COPY.edit(WHEN)).click();
    const editing = scheduleForm(SCHEDULES_COPY.editForm);

    await expect
      .element(editing.getByLabelText(SCHEDULES_COPY.start))
      .toHaveFocus();

    await editing.getByRole(...named("button", SCHEDULES_COPY.cancel)).click();

    await expect.element(button(SCHEDULES_COPY.edit(WHEN))).toHaveFocus();
  });

  test("the dialog stays open until a schedule is saved", async () => {
    const save = holdAction(vi.mocked(savePassageScheduleAction));
    await openSettings(passage());
    await button(SCHEDULES_COPY.edit(WHEN)).click();
    await button(SCHEDULES_COPY.save).click();
    await save.called;

    await expect.element(button(PASSAGES_COPY.closeSettings)).toBeDisabled();

    await userEvent.keyboard("{Escape}");

    await expect.element(dialog()).toBeVisible();

    save.answer({ kind: "saved", schedules: [SCHEDULE] });

    await expect
      .element(button(PASSAGES_COPY.closeSettings))
      .not.toBeDisabled();
    await expect.element(page.getByText(SCHEDULES_COPY.saved)).toBeVisible();
  });

  test("undo puts a removed schedule back", {
    tags: ["feedback-recovery"],
  }, async () => {
    vi.mocked(removePassageScheduleAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [],
    });
    vi.mocked(savePassageScheduleAction).mockResolvedValueOnce({
      kind: "saved",
      schedules: [SCHEDULE],
    });
    await openSettings(passage());
    const remove = button(SCHEDULES_COPY.remove(WHEN));
    await remove.click();

    await expect.element(page.getByText(SCHEDULES_COPY.removed)).toBeVisible();
    await expect.element(remove).not.toBeInTheDocument();

    await button(PASSAGES_COPY.undo).click();

    await expect.element(remove).toBeVisible();
    await expect.element(page.getByText(SCHEDULES_COPY.restored)).toBeVisible();
    const { id: _id, ...request } = SCHEDULE;
    expect(savePassageScheduleAction).toHaveBeenLastCalledWith(
      GRIMOIRE_ID,
      TASKS.id,
      request,
    );
  });
});
