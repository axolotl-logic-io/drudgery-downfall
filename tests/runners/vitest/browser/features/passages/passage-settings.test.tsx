import { RedirectType, redirect } from "next/navigation";
import type { ComponentProps, JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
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
import { sampleGoalId, samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import {
  moveEssayAction,
  saveEssayAction,
} from "@/actions/features/essays/essay-settings-actions.ts";
import { removeLabelAction, renameLabelAction } from "@/actions/features/passages/label-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { LABEL_ID } from "@/domain/features/passages/label.ts";
import { WORDS_PER_PARAGRAPH } from "@/shared/constants/essays.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";
import { PassageSettings } from "@/web/features/passages/passage-settings.tsx";

const GOAL_ID = sampleGoalId();
const LIFE = { id: sampleGoalId(), name: "Life", sharing: { kind: "private" } } as const;
const KITES = samplePassage({
  id: samplePassageId(),
  name: "Kites",
  type: "essay",
});
const WORD_GOAL = 1200;
const DROPPED = new TypeError("Failed to fetch");
const PLACES = { goalName: "Travel", destinations: [LIFE] };
const ZOTERO_LIST: ComponentProps<typeof PassageSettings> = {
  ...PLACES,
  goalId: GOAL_ID,
  zotero: {
    passage: { ...KITES, type: "zotero-collection" },
    collectionName: "Kites",
    checkable: false,
    workDays: [2, 7],
  },
};

function essay(places: Partial<typeof PLACES> = {}): JSX.Element {
  return (
    <PassageSettings
      {...PLACES}
      {...places}
      essay={{ goalId: GOAL_ID, essayId: KITES.id }}
      title="Kites"
      wordGoal={null}
      workDays={[]}
    />
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("zotero.settings.title")));
}

async function openEssay(): Promise<void> {
  await renderInSite(essay());
  await button(t("essay.settings")).click();
}

async function openZotero(): Promise<void> {
  await renderInSite(<PassageSettings {...ZOTERO_LIST} />);
  await button(t("zotero.settings.title")).click();
}

describe("the settings of an essay or a Zotero List", () => {
  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(PASSAGE_WORD_MAX + 1);
    vi.mocked(saveEssayAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("passages.nameProblem", { problem: "tooLong", max: PASSAGE_WORD_MAX }),
      field: "name",
    });
    await openEssay();
    const name = page.getByRole(...named("textbox", t("essay.title")));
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

  test("typing an essay's word goal previews its paragraph goal", async () => {
    await openEssay();
    await page.getByRole(...named("spinbutton", t("essay.wordGoal"))).fill(String(WORD_GOAL));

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
    const save = holdAction(vi.mocked(saveEssayAction));
    await openEssay();
    await button(t("passages.save")).click();
    await save.called;

    await expect.element(button(t("essay.close"))).toBeDisabled();
    await expect.element(button(t("passages.cancel"))).toBeDisabled();

    save.answer({ kind: "saved" });

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText(t("passages.saved"))).toBeVisible();
  });

  test("saving a Zotero List's settings closes them and focuses their button", async () => {
    vi.mocked(saveZoteroPassageSettingsAction).mockResolvedValueOnce({
      kind: "saved",
    });
    await openZotero();
    await button(t("passages.save")).click();

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(button(t("zotero.settings.title"))).toHaveFocus();
    await expect.element(page.getByText(t("passages.saved"))).toBeVisible();
  });

  test("an essay's settings send the chosen days", async () => {
    const save = holdAction(vi.mocked(saveEssayAction));
    await openEssay();

    await expect.element(page.getByText(t("schedule.never"))).toBeVisible();

    await page.getByRole(...named("checkbox", "Friday")).click();
    await page.getByRole(...named("checkbox", "Tuesday")).click();
    await button(t("passages.save")).click();
    const [form] = await save.called;

    expect(form?.get("days")).toBe("2,5");

    save.answer({ kind: "saved" });
  });

  test("the goal says that an essay was removed once it opens", async () => {
    const home = goalPath(GOAL_ID);
    vi.mocked(removeEssayAction).mockImplementationOnce(() => redirect(home, RedirectType.push));
    await errorPassedOn(essay(), async () => {
      await button(t("essay.settings")).click();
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

describe("the labels of a goal", () => {
  const STUDIO = {
    id: LABEL_ID.parse("9d1c7a52-3f0e-4b6d-8a21-5e4f3c2b1a09"),
    name: "Studio",
    position: 0,
  };
  const GARDEN = {
    id: LABEL_ID.parse("9d1c7a52-3f0e-4b6d-8a21-5e4f3c2b1a10"),
    name: "Garden",
    position: 1,
  };

  function labelForm(name: string): Locator {
    return page.getByRole(...named("form", name));
  }

  function nameField(name: string): Locator {
    return labelForm(name).getByRole(...named("textbox", t("labels.name")));
  }

  beforeEach(async () => {
    await renderInSite(<PassageSettings goalId={GOAL_ID} labels={[STUDIO, GARDEN]} />);
    await button(t("labels.title")).click();
  });

  test("a new name goes along with its label, and a refusal shows on that label's field only", async () => {
    const problem = t("labels.nameProblem", { problem: "tooLong", max: PASSAGE_WORD_MAX });
    vi.mocked(renameLabelAction).mockResolvedValueOnce({ kind: "problem", text: problem });
    await nameField("Garden").fill("Greenhouse");
    await button(t("labels.saveNamed", { name: "Garden" })).click();

    await expect.element(nameField("Garden")).toHaveAccessibleDescription(problem);
    await expect.element(nameField("Studio")).not.toHaveAccessibleDescription(problem);
    expect(renameLabelAction).toHaveBeenCalledExactlyOnceWith({
      goalId: GOAL_ID,
      labelId: GARDEN.id,
      name: "Greenhouse",
    });
  });

  test("removes the chosen label and says that its items are still there", async () => {
    vi.mocked(removeLabelAction).mockResolvedValueOnce({ kind: "saved" });
    await button(t("labels.removeNamed", { name: "Studio" })).click();

    await expect.element(page.getByText(t("labels.removed"))).toBeVisible();
    expect(removeLabelAction).toHaveBeenCalledExactlyOnceWith({
      goalId: GOAL_ID,
      labelId: STUDIO.id,
    });
  });
});

describe("moving an essay to another goal", () => {
  function moveDialog(): Locator {
    return page.getByRole(...named("dialog", t("partMove.title")));
  }

  async function openMove(settings: JSX.Element): Promise<void> {
    await renderInSite(settings);
    await button(t("essay.settings")).click();
    await button(t("partMove.open")).click();
  }

  test("sends the chosen goal, and stays open with the reason when it is refused", async () => {
    vi.mocked(moveEssayAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("partMove.unavailable"),
    });
    await openMove(essay());

    await expect
      .element(moveDialog().getByRole(...named("combobox", t("passages.fields.goal"))))
      .toHaveValue(LIFE.name);

    await moveDialog()
      .getByRole(...named("button", t("partMove.move")))
      .click();

    await expect
      .element(moveDialog().getByRole("alert"))
      .toHaveTextContent(t("partMove.unavailable"));
    expect(moveEssayAction).toHaveBeenCalledExactlyOnceWith({
      goalId: GOAL_ID,
      essayId: KITES.id,
      destination: LIFE.id,
    });
  });

  test("the goal it moved to says where it came from once it opens", async () => {
    const moved = goalPath(LIFE.id, KITES.id);
    vi.mocked(moveEssayAction).mockImplementationOnce(() => redirect(moved, RedirectType.push));
    await errorPassedOn(essay(), async () => {
      await button(t("essay.settings")).click();
      await button(t("partMove.open")).click();
      await moveDialog()
        .getByRole(...named("button", t("partMove.move")))
        .click();
    });

    usePathname.mockReturnValue(moved);
    await renderInSite(<PassageArrival />);

    await expect
      .element(page.getByText(t("partMove.moved", { goal: PLACES.goalName })))
      .toBeVisible();
  });

  test("without another goal, says what to do first", async () => {
    await openMove(essay({ destinations: [] }));

    await expect.element(moveDialog().getByText(t("partMove.noGoals"))).toBeVisible();
    await expect
      .element(moveDialog().getByRole(...named("button", t("partMove.move"))))
      .toBeDisabled();
  });
});

describe("a settings request that gets no answer", () => {
  function removalFailure(): Locator {
    return page.getByRole("alert").filter({ hasText: t("passages.removeFailed") });
  }

  test("keeps the draft when saving gets no answer", async () => {
    vi.mocked(saveEssayAction).mockRejectedValueOnce(DROPPED);
    await openEssay();
    const name = page.getByRole(...named("textbox", t("essay.title")));
    await name.fill("Errands");
    await button(t("passages.save")).click();

    await expect
      .element(page.getByRole("alert").filter({ hasText: t("passages.saveFailed") }))
      .toBeVisible();
    await expect.element(name).toHaveValue("Errands");
  });

  test("says so when removing an essay gets no answer", async () => {
    vi.mocked(removeEssayAction).mockRejectedValueOnce(DROPPED);
    await openEssay();
    await button(t("essay.removeEssay")).click();
    const confirm = page.getByRole("alertdialog");

    await expect.element(confirm).toMatchTextContent(t("essay.removeConfirm"));

    await confirm.getByRole(...named("button", t("essay.removeEssay"))).click();

    await expect.element(removalFailure()).toBeVisible();
  });

  test("says so when removing a Zotero List gets no answer", async () => {
    vi.mocked(removeZoteroPassageAction).mockRejectedValueOnce(DROPPED);
    await openZotero();
    const remove = button(t("zotero.settings.remove"));
    await remove.click();
    const confirm = page.getByRole("alertdialog");

    await expect
      .element(confirm)
      .toMatchTextContent(t("zotero.settings.removeConfirm.description"));

    await confirm.getByRole(...named("button", t("zotero.settings.removeConfirm.confirm"))).click();

    await expect.element(removalFailure()).toBeVisible();
    await expect.element(remove).toBeEnabled();
  });
});
