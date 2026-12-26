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
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { PassageArrival } from "@/client/features/passages/passage-arrival.tsx";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import { WORDS_PER_PARAGRAPH } from "@/shared/constants/essays.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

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
  return page.getByRole(...named("dialog", t("passages.settings")));
}

async function openSettings(settings: JSX.Element): Promise<void> {
  await renderInSite(settings);
  await button(t("passages.settings")).click();
}

describe("a passage's settings", () => {
  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    vi.mocked(savePassageAction).mockResolvedValueOnce({
      kind: "name-problem",
      draft: { name: long, type: "task" },
      nameProblem: t("passages.nameProblem", {
        problem: "tooLong",
        max: PASSAGE_WORD_MAX,
      }),
    });
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", t("passages.fields.name")));
    await retype(name, long);
    await button(t("passages.save")).click();

    await expect
      .poll(() => fieldState(name))
      .toStrictEqual(
        refusedField(
          long,
          `${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })} ${t("passages.nameProblem", { problem: "tooLong", max: PASSAGE_WORD_MAX })}`,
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
      .getByRole(...named("combobox", t("passages.fields.grimoire")))
      .click();
    await page.getByRole(...named("option", LIFE.name)).click();

    await expect
      .element(
        page.getByText(
          t("taskWords.passageLeaves", {
            name: TASKS.name,
            count: TASK_COUNT,
            from: TRAVEL.name,
            to: LIFE.name,
          }),
        ),
      )
      .toBeVisible();
  });

  test("typing an essay's word goal previews its paragraph goal", async () => {
    await openSettings(essay());
    await page
      .getByRole(...named("spinbutton", t("essay.wordGoal")))
      .fill(String(WORD_GOAL));

    await expect
      .element(
        page.getByText(
          t("essay.paragraphGoalPreview", {
            count: 8,
            words: WORDS_PER_PARAGRAPH,
          }),
        ),
      )
      .toBeVisible();
  });

  test("the dialog can't be closed until its save is answered", async () => {
    const save = holdAction(vi.mocked(savePassageAction));
    await openSettings(passage());
    await button(t("passages.save")).click();
    await save.called;

    await expect.element(button(t("passages.closeSettings"))).toBeDisabled();
    await expect.element(button(t("passages.cancel"))).toBeDisabled();

    save.answer({ kind: "saved" });

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(page.getByText(t("passages.saved"))).toBeVisible();
  });

  test("saving a Zotero List's settings closes them and focuses their button", async () => {
    vi.mocked(saveZoteroPassageSettingsAction).mockResolvedValueOnce({
      kind: "saved",
    });
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    await button(t("passages.save")).click();

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(button(t("passages.settings"))).toHaveFocus();
    await expect.element(page.getByText(t("passages.saved"))).toBeVisible();
  });

  test("the grimoire says that an essay was removed once it opens", async () => {
    const home = grimoirePath(GRIMOIRE_ID);
    vi.mocked(removeEssayAction).mockImplementationOnce(() =>
      redirect(home, RedirectType.push),
    );
    await errorPassedOn(essay(), async () => {
      await button(t("passages.settings")).click();
      await button(t("essay.removeEssay")).click();
      await page
        .getByRole(...named("alertdialog", t("essay.removeTitle")))
        .getByRole(...named("button", t("essay.removeEssay")))
        .click();
    });

    usePathname.mockReturnValue(home);
    await renderInSite(<PassageArrival />);

    await expect.element(page.getByText(t("passages.removed"))).toBeVisible();
  });
});

describe("a settings request that gets no answer", () => {
  function removalFailure(): Locator {
    return page
      .getByRole("alert")
      .filter({ hasText: t("passages.removeFailed") });
  }

  test("keeps the draft when saving gets no answer", async () => {
    vi.mocked(savePassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(passage());
    const name = page.getByRole(...named("textbox", t("passages.fields.name")));
    await name.fill("Errands");
    await button(t("passages.save")).click();

    await expect
      .element(
        page.getByRole("alert").filter({ hasText: t("passages.saveFailed") }),
      )
      .toBeVisible();
    await expect.element(name).toHaveValue("Errands");
  });

  test("says so when removing an essay gets no answer", async () => {
    vi.mocked(removeEssayAction).mockRejectedValueOnce(DROPPED);
    await openSettings(essay());
    await button(t("essay.removeEssay")).click();
    const confirm = page.getByRole("alertdialog");

    await expect.element(confirm).toMatchTextContent(t("essay.removeConfirm"));

    await confirm.getByRole(...named("button", t("essay.removeEssay"))).click();

    await expect.element(removalFailure()).toBeVisible();
  });

  test("says so when removing a Zotero List gets no answer", async () => {
    vi.mocked(removeZoteroPassageAction).mockRejectedValueOnce(DROPPED);
    await openSettings(<PassageSettings {...ZOTERO_LIST} />);
    const remove = button(t("zotero.settings.remove"));
    await remove.click();
    const confirm = page.getByRole("alertdialog");

    await expect
      .element(confirm)
      .toMatchTextContent(t("zotero.settings.removeConfirm.description"));

    await confirm
      .getByRole(...named("button", t("zotero.settings.removeConfirm.confirm")))
      .click();

    await expect.element(removalFailure()).toBeVisible();
    await expect.element(remove).toBeEnabled();
  });
});
