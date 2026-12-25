import { RedirectType, redirect } from "next/navigation";
import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import {
  errorPassedOn,
  renderInSite,
} from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const TASKS = samplePassage({
  id: samplePassageId(),
  name: "Tasks",
});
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
const TASK_COUNT = 3;
const WORD_GOAL = 1200;
const DROPPED = new TypeError("Failed to fetch");
const ZOTERO_LIST: ComponentProps<typeof PassageSettings> = {
  grimoireId: GRIMOIRE_ID,
  zotero: {
    passage: { ...TASKS, type: "zotero-collection" },
    collectionName: "Kites",
    checkable: false,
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

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", PASSAGES_COPY.settings));
}

async function openSettings(settings: JSX.Element): Promise<void> {
  await renderInSite(settings);
  await button(PASSAGES_COPY.settings).click();
}

describe("a passage's settings", () => {
  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    vi.mocked(savePassageAction).mockResolvedValueOnce({
      kind: "name-problem",
      draft: { name: long, type: "task" },
      nameProblem: "Use a shorter name, of at most 80 characters.",
    });
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", PASSAGES_COPY.fields.name));
    await retype(name, long);
    await button(PASSAGES_COPY.save).click();

    await expect
      .poll(() => fieldState(name))
      .toStrictEqual(
        refusedField(
          long,
          `${PASSAGES_COPY.nameHint} Use a shorter name, of at most 80 characters.`,
        ),
      );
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
        page.getByText("Tasks and its 3 tasks will leave Travel for Life."),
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
          "Paragraph goal · 8 paragraphs at 150 words each, rounded up.",
        ),
      )
      .toBeVisible();
  });

  test("the dialog can't be closed until its save is answered", async () => {
    const save = holdAction(vi.mocked(savePassageAction));
    await openSettings(passage());
    await button(PASSAGES_COPY.save).click();
    await save.called;

    await expect.element(button(PASSAGES_COPY.closeSettings)).toBeDisabled();
    await expect.element(button(PASSAGES_COPY.cancel)).toBeDisabled();

    save.answer({ kind: "saved" });

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(page.getByText(PASSAGES_COPY.saved)).toBeVisible();
  });

  test("saving a Zotero List's settings closes them and focuses their button", async () => {
    vi.mocked(saveZoteroPassageSettingsAction).mockResolvedValueOnce({
      kind: "saved",
    });
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    await button(PASSAGES_COPY.save).click();

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(button(PASSAGES_COPY.settings)).toHaveFocus();
    await expect.element(page.getByText(PASSAGES_COPY.saved)).toBeVisible();
  });

  test("the grimoire says that an essay was removed once it opens", async () => {
    const home = grimoirePath(GRIMOIRE_ID);
    vi.mocked(removeEssayAction).mockImplementationOnce(() =>
      redirect(home, RedirectType.push),
    );
    await errorPassedOn(essay(), async () => {
      await button(PASSAGES_COPY.settings).click();
      await button(ESSAY_COPY.removeEssay).click();
      await page
        .getByRole(...named("alertdialog", ESSAY_COPY.removeTitle))
        .getByRole(...named("button", ESSAY_COPY.removeEssay))
        .click();
    });

    usePathname.mockReturnValue(home);
    await renderInSite(<PassageArrival />);

    await expect.element(page.getByText(PASSAGES_COPY.removed)).toBeVisible();
  });
});

describe("a settings request that gets no answer", () => {
  function removalFailure(): Locator {
    return page
      .getByRole("alert")
      .filter({ hasText: PASSAGES_COPY.removeFailed });
  }

  test("keeps the draft when saving gets no answer", async () => {
    vi.mocked(savePassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", PASSAGES_COPY.fields.name));
    await name.fill("Errands");
    await button(PASSAGES_COPY.save).click();

    await expect
      .element(
        page.getByRole("alert").filter({ hasText: PASSAGES_COPY.saveFailed }),
      )
      .toBeVisible();
    await expect.element(name).toHaveValue("Errands");
  });

  test("says so when removing an essay gets no answer", async () => {
    vi.mocked(removeEssayAction).mockRejectedValueOnce(DROPPED);
    await openSettings(essay());
    await button(ESSAY_COPY.removeEssay).click();
    const confirm = page.getByRole("alertdialog");

    await expect.element(confirm).toMatchTextContent(ESSAY_COPY.removeConfirm);

    await confirm.getByRole(...named("button", ESSAY_COPY.removeEssay)).click();

    await expect.element(removalFailure()).toBeVisible();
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

    await expect.element(removalFailure()).toBeVisible();
    await expect.element(remove).toBeEnabled();
  });
});
