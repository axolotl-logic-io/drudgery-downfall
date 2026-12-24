import type { ComponentProps, JSX } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { paragraphGoal } from "@/components/features/essays/essay-goal.ts";
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const GRIMOIRE_ID = sampleGrimoireId();
const TASKS: Passage = {
  id: samplePassageId(),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 1,
};
const TRAVEL: MoveGrimoire = {
  id: GRIMOIRE_ID,
  name: "Travel",
  active: true,
  sharing: { kind: "private" },
  nextTaskNumber: 4,
  passages: [TASKS],
};
const LIFE: MoveGrimoire = {
  ...TRAVEL,
  id: sampleGrimoireId(),
  name: "Life",
  passages: [],
};
const SYNCED_AT = "2026-11-10T08:00:00Z";
const TASK_COUNT = 3;
const WORD_GOAL = 1200;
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

function essay(): JSX.Element {
  return (
    <PassageSettings
      essay={{ grimoireId: GRIMOIRE_ID, essayId: TASKS.id }}
      title="Kites"
      wordGoal={null}
    />
  );
}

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

  test("choosing another grimoire says what the passage leaves behind", async () => {
    await openSettings(
      <PassageSettings
        grimoireId={GRIMOIRE_ID}
        passage={TASKS}
        grimoires={[TRAVEL, LIFE]}
        count={TASK_COUNT}
      />,
    );
    await page
      .getByRole(...named("combobox", PASSAGES_COPY.fields.grimoire))
      .click();
    await page.getByRole(...named("option", LIFE.name)).click();

    await expect
      .element(
        page.getByText(
          PASSAGES_COPY.passageLeaves(
            TASKS.name,
            TRAVEL.name,
            LIFE.name,
            TASK_COUNT,
          ),
        ),
      )
      .toBeVisible();
  });

  test("typing an essay's word goal previews its paragraph goal", async () => {
    await openSettings(essay());
    await page
      .getByRole(...named("spinbutton", ESSAY_COPY.wordGoal))
      .fill(String(WORD_GOAL));

    await expect
      .element(
        page.getByText(
          ESSAY_COPY.paragraphGoalPreview(paragraphGoal(WORD_GOAL)),
        ),
      )
      .toBeVisible();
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

  test("the grimoire says that an essay was removed once it opens", async () => {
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
    root.render(<NotificationProvider>{essay()}</NotificationProvider>);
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

describe("a settings request that gets no answer", () => {
  function failure(): ReturnType<typeof page.getByRole> {
    return page
      .getByRole("alert")
      .filter({ hasText: PASSAGES_COPY.saveFailed });
  }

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
    await openSettings(essay());
    await button(ESSAY_COPY.removeEssay).click();
    const confirm = page.getByRole("alertdialog");

    await expect.element(confirm).toMatchTextContent(ESSAY_COPY.removeConfirm);

    await confirm.getByRole(...named("button", ESSAY_COPY.removeEssay)).click();

    await expect.element(failure()).toBeVisible();
  });

  test("says so when removing a Zotero List gets no answer", async () => {
    vi.mocked(removeZoteroPassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    const remove = button(ZOTERO_COPY.settings.remove);
    await remove.click();
    const confirm = page.getByRole("alertdialog");

    await expect
      .element(confirm)
      .toMatchTextContent(ZOTERO_COPY.settings.removeConfirm.description);

    await confirm
      .getByRole(...named("button", ZOTERO_COPY.settings.removeConfirm.confirm))
      .click();

    await expect.element(failure()).toBeVisible();
    await expect.element(remove).toBeEnabled();
  });
});
