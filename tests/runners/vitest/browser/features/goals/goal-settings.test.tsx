import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";
import { GoalSettings } from "@/web/features/goals/goal-settings.tsx";

const DROPPED = new TypeError("Failed to fetch");

function settings(): Locator {
  return page.getByRole(...named("button", t("goal.settings")));
}
function field(): Locator {
  return page.getByRole(...named("textbox", t("goal.nameLabel")));
}

describe("changing a goal's name and why", () => {
  test("saves with Enter and returns focus to the settings gear", async () => {
    vi.mocked(changeGoalAction).mockResolvedValue({ kind: "saved" });
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();

    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue(FOX_GOAL.name);

    await field().fill("Fox den");
    await userEvent.keyboard("{Enter}");

    await expect.element(settings()).toHaveFocus();
    await expect.element(page.getByRole("status")).toHaveTextContent(t("goal.saved"));

    const [sent] = vi.mocked(changeGoalAction).mock.lastCall ?? [];

    expect(sent?.get("goalId")).toBe(FOX_GOAL.id);
    expect(sent?.get("name")).toBe("Fox den");
    expect(sent?.get("motivation")).toBe(FOX_GOAL.motivation);
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(GOAL_NAME_MAX + 1);
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();

    await expect
      .element(field())
      .toHaveAccessibleDescription(t("forms.characterLimit", { max: GOAL_NAME_MAX }));

    await field().fill(long);
    await page.getByRole(...named("button", t("goal.save"))).click();

    await expect
      .poll(() => fieldState(field()))
      .toStrictEqual(
        refusedField(
          long,
          `${t("forms.characterLimit", { max: GOAL_NAME_MAX })} ${t("goalName.nameProblem", { problem: "tooLong", max: GOAL_NAME_MAX })}`,
        ),
      );
    expect(changeGoalAction).not.toHaveBeenCalled();
  });

  test("a why can't be removed", async () => {
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();
    const why = page.getByRole(...named("textbox", t("goalWhy.label")));
    await why.fill(" ");
    await page.getByRole(...named("button", t("goal.save"))).click();

    await expect.element(why).toHaveAccessibleDescription(t("goalWhy.missing"));
    await expect.element(why).toHaveFocus();
    expect(changeGoalAction).not.toHaveBeenCalled();
  });

  test("returns focus to a name that the server refuses", async () => {
    const refusal = "Use a shorter name, of at most 80 characters.";
    const renaming = holdAction(vi.mocked(changeGoalAction));
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", t("goal.save"))).click();
    await renaming.called;
    renaming.answer({ kind: "problem", text: refusal, field: "name" });

    await expect
      .element(field())
      .toHaveAccessibleDescription(
        `${t("forms.characterLimit", { max: GOAL_NAME_MAX })} ${refusal}`,
      );
    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue("Fox den");
  });

  test("keeps the draft when the request gets no answer", async () => {
    vi.mocked(changeGoalAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", t("goal.save"))).click();

    await expect.element(page.getByText(t("goal.saveFailed"))).toBeVisible();
    await expect.element(field()).toHaveValue("Fox den");
    await expect.element(field()).toHaveFocus();
  });
});

describe("changing a goal's status", () => {
  describe.for([
    {
      status: "active",
      open: (): Promise<void> => settings().click(),
      button: t("goalStatus.delete"),
      saved: t("goalStatus.deleted"),
    },
    {
      status: "active",
      open: (): Promise<void> => settings().click(),
      button: t("goalStatus.postpone"),
      saved: t("goalStatus.postponed"),
    },
    {
      status: "active",
      open: (): Promise<void> => settings().click(),
      button: t("goalStatus.complete"),
      saved: t("goalStatus.completed"),
    },
    {
      status: "postponed",
      open: (): Promise<void> => Promise.resolve(),
      button: t("goalStatus.resume"),
      saved: t("goalStatus.resumed"),
    },
    {
      status: "completed",
      open: (): Promise<void> => Promise.resolve(),
      button: t("goalStatus.reopen"),
      saved: t("goalStatus.reopened"),
    },
    {
      status: "deleted",
      open: (): Promise<void> => Promise.resolve(),
      button: t("goalStatus.restore"),
      saved: t("goalStatus.restored"),
    },
  ] as const)("$button", ({ status, open, button, saved }) => {
    async function change(): Promise<void> {
      await renderInSite(<GoalSettings goal={{ ...FOX_GOAL, status }} />);
      await open();
      await page.getByRole(...named("button", button)).click();
    }

    test("announces that it is done", async () => {
      vi.mocked(changeGoalStatusAction).mockResolvedValueOnce({
        kind: "saved",
      });
      await change();

      await expect.element(page.getByRole("status").filter({ hasText: saved })).toBeVisible();
    });

    test("says so when it gets no answer", async () => {
      vi.mocked(changeGoalStatusAction).mockRejectedValueOnce(DROPPED);
      await change();

      await expect.element(page.getByRole("alert")).toHaveTextContent(t("goalStatus.failed"));
    });
  });

  test("the dialog can't be closed while the goal is deleted", async () => {
    const deleting = holdAction(vi.mocked(changeGoalStatusAction));
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();
    await page.getByRole(...named("button", t("goalStatus.delete"))).click();
    await deleting.called;

    await expect
      .element(page.getByRole(...named("button", t("goal.closeSettings"))))
      .toBeDisabled();

    deleting.answer({ kind: "saved" });

    await expect.element(field()).not.toBeInTheDocument();
  });

  test("a refused deletion keeps focus on its button", async () => {
    const deleting = holdAction(vi.mocked(changeGoalStatusAction));
    await renderInSite(<GoalSettings goal={FOX_GOAL} />);
    await settings().click();
    const button = page.getByRole(...named("button", t("goalStatus.delete")));
    await button.click();
    await deleting.called;

    await expect.element(button).toHaveAttribute("aria-busy", "true");

    deleting.answer({ kind: "problem", text: t("goalStatus.failed") });

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("goalStatus.failed"));
    await expect.element(button).toHaveFocus();
  });
});
