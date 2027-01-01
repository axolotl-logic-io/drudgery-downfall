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
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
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

describe("going on with a goal", () => {
  describe.for([
    {
      status: "postponed",
      button: t("goalStatus.resume"),
      saved: t("goalStatus.resumed"),
    },
    {
      status: "completed",
      button: t("goalStatus.reopen"),
      saved: t("goalStatus.reopened"),
    },
    {
      status: "deleted",
      button: t("goalStatus.restore"),
      saved: t("goalStatus.restored"),
    },
  ] as const)("$button", ({ status, button, saved }) => {
    async function change(): Promise<void> {
      await renderInSite(<GoalSettings goal={{ ...FOX_GOAL, status }} />);
      await page.getByRole(...named("button", button)).click();
    }

    test("is saved at once and announced", async () => {
      vi.mocked(changeGoalStatusAction).mockResolvedValueOnce({ kind: "saved" });
      await change();

      await expect.element(page.getByRole("status").filter({ hasText: saved })).toBeVisible();
      await expect.element(settings()).toHaveFocus();
      expect(changeGoalStatusAction).toHaveBeenCalledExactlyOnceWith({
        goalId: FOX_GOAL.id,
        status: "active",
      });
    });

    test("says so when it gets no answer", async () => {
      vi.mocked(changeGoalStatusAction).mockRejectedValueOnce(DROPPED);
      await change();

      await expect.element(page.getByRole("alert")).toHaveTextContent(t("goalStatus.failed"));
    });
  });
});

describe("choosing a goal's new status", () => {
  const postpone = named("button", t("goalStatus.postpone"));
  const complete = named("button", t("goalStatus.complete"));
  const retire = named("button", t("goalStatus.delete"));

  function choices(): Locator {
    return page.getByRole(...named("group", t("goalStatus.change")));
  }
  function save(): Locator {
    return page.getByRole(...named("button", t("goal.save")));
  }
  async function openSettings(status: GoalStatus = "active"): Promise<void> {
    await renderInSite(<GoalSettings goal={{ ...FOX_GOAL, status }} />);
    await settings().click();
  }
  function pressed(): (string | null)[] {
    return choices()
      .getByRole("button", { pressed: true })
      .elements()
      .map(({ textContent }) => textContent);
  }

  test.for([
    {
      status: "active",
      offered: [t("goalStatus.postpone"), t("goalStatus.complete"), t("goalStatus.delete")],
    },
    { status: "postponed", offered: [t("goalStatus.complete"), t("goalStatus.delete")] },
    { status: "completed", offered: [t("goalStatus.delete")] },
    { status: "deleted", offered: [] },
  ] as const)("a goal that is $status offers $offered", async ({ status, offered }) => {
    await openSettings(status);

    await expect.element(save()).toBeVisible();
    expect(
      choices()
        .getByRole("button")
        .elements()
        .map(({ textContent }) => textContent),
    ).toStrictEqual(offered);
  });

  test("selects at most one, unselects it again, and sends nothing", async () => {
    await openSettings();

    expect(pressed()).toStrictEqual([]);

    await choices()
      .getByRole(...postpone)
      .click();

    await expect.poll(pressed).toStrictEqual([t("goalStatus.postpone")]);

    await choices()
      .getByRole(...retire)
      .click();

    await expect.poll(pressed).toStrictEqual([t("goalStatus.delete")]);

    await choices()
      .getByRole(...retire)
      .click();

    await expect.poll(pressed).toStrictEqual([]);
    expect(changeGoalAction).not.toHaveBeenCalled();
    expect(changeGoalStatusAction).not.toHaveBeenCalled();
  });

  test.for([
    { choice: postpone, status: "postponed", saved: t("goalStatus.postponed") },
    { choice: complete, status: "completed", saved: t("goalStatus.completed") },
    { choice: retire, status: "deleted", saved: t("goalStatus.deleted") },
  ])("Save stores $status together with the name", async ({ choice, status, saved }) => {
    vi.mocked(changeGoalAction).mockResolvedValueOnce({ kind: "saved" });
    await openSettings();
    await field().fill("Fox den");
    await choices()
      .getByRole(...choice)
      .click();
    await save().click();

    await expect.element(page.getByRole("status").filter({ hasText: saved })).toBeVisible();
    await expect.element(settings()).toHaveFocus();
    expect(changeGoalAction).toHaveBeenCalledOnce();

    const [sent] = vi.mocked(changeGoalAction).mock.lastCall ?? [];

    expect(sent?.get("name")).toBe("Fox den");
    expect(sent?.get("status")).toBe(status);
    expect(changeGoalStatusAction).not.toHaveBeenCalled();
  });

  test("a choice taken back isn't saved", async () => {
    vi.mocked(changeGoalAction).mockResolvedValueOnce({ kind: "saved" });
    await openSettings();
    await choices()
      .getByRole(...retire)
      .click();
    await choices()
      .getByRole(...retire)
      .click();
    await save().click();

    await expect.element(page.getByRole("status")).toHaveTextContent(t("goal.saved"));
    expect(vi.mocked(changeGoalAction).mock.lastCall?.[0].has("status")).toBe(false);
  });

  test("Cancel forgets the choice", async () => {
    await openSettings();
    await choices()
      .getByRole(...retire)
      .click();
    await page.getByRole(...named("button", t("goal.cancel"))).click();

    await expect.element(field()).not.toBeInTheDocument();

    await settings().click();

    await expect.element(choices()).toBeVisible();
    expect(pressed()).toStrictEqual([]);
    expect(changeGoalAction).not.toHaveBeenCalled();
  });

  test("nothing can be changed or closed while it saves, and a refusal keeps the choice", async () => {
    const saving = holdAction(vi.mocked(changeGoalAction));
    await openSettings();
    await field().fill("Fox den");
    await choices()
      .getByRole(...retire)
      .click();
    await save().click();
    await saving.called;

    await expect.element(choices().getByRole(...postpone)).toBeDisabled();
    await expect.element(choices().getByRole(...retire)).toBeDisabled();
    await expect
      .element(page.getByRole(...named("button", t("goal.closeSettings"))))
      .toBeDisabled();

    saving.answer({ kind: "problem", text: t("goal.unavailable") });

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("goal.unavailable"));
    await expect.element(field()).toHaveValue("Fox den");
    await expect.element(choices().getByRole(...retire)).toBeEnabled();
    expect(pressed()).toStrictEqual([t("goalStatus.delete")]);
  });

  test("no answer keeps the choice", async () => {
    vi.mocked(changeGoalAction).mockRejectedValueOnce(DROPPED);
    await openSettings();
    await choices()
      .getByRole(...complete)
      .click();
    await save().click();

    await expect.element(page.getByText(t("goal.saveFailed"))).toBeVisible();
    expect(pressed()).toStrictEqual([t("goalStatus.complete")]);
  });
});
