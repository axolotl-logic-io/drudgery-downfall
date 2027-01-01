import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { reviewGoalsAction } from "@/actions/features/goals/review-goals-action.ts";
import type { GoalToReview } from "@/domain/features/goals/goal-review.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { GoalReview } from "@/web/features/goals/goal-review.tsx";

const NAMES = ["Fox den", "Thesis", "Garden", "Spanish", "Piano", "Running"];

const GOALS: readonly GoalToReview[] = NAMES.map((name, index) => ({
  id: sampleGoalId(`00000000-0000-4000-8000-00000000080${index}`),
  name,
  motivation: name === "Fox den" ? "" : `Why ${name}`,
  tasks: 2,
  habits: 0,
  tallies: 0,
  essays: 0,
  lists: 1,
}));

function goal(name: string): Locator {
  return page.getByRole(...named("region", name));
}
function choice(name: string, label: string): Locator {
  return goal(name).getByRole(...named("radio", label));
}
function why(name: string): Locator {
  return goal(name).getByRole(...named("textbox", t("goalWhy.label")));
}
function save(): Locator {
  return page.getByRole(...named("button", t("review.save")));
}

describe("choosing goals", () => {
  beforeEach(async () => {
    await render(<GoalReview goals={GOALS} />);
  });

  test("says what is left to decide, and waits for it", async () => {
    await expect.element(why("Fox den")).toHaveAccessibleDescription(t("review.whyMissing"));
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        [
          t("review.activeCount", { count: GOALS.length, max: ACTIVE_GOALS_MAX }),
          t("review.tooMany", { count: 1 }),
          t("review.needWhy", { count: 1 }),
        ].join(" "),
      );
    await expect.element(save()).toBeDisabled();
  });

  test("shows only what a goal holds", async () => {
    await expect
      .element(
        goal("Thesis").getByText(
          `${t("review.counts.tasks", { count: 2 })}, ${t("review.counts.lists", { count: 1 })}`,
        ),
      )
      .toBeVisible();
  });

  test("sends every choice once five goals have a why", async () => {
    vi.mocked(reviewGoalsAction).mockResolvedValue({
      kind: "problem",
      text: t("review.outdated"),
    });
    await why("Fox den").fill("Foxes need homes.");
    await choice("Thesis", t("goalStatus.postpone")).click();

    await expect.element(why("Thesis")).not.toBeInTheDocument();

    await save().click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("review.outdated"));

    const [sent] = vi.mocked(reviewGoalsAction).mock.lastCall ?? [];

    expect(sent?.choices.map(({ status }) => status)).toStrictEqual([
      "active",
      "postponed",
      "active",
      "active",
      "active",
      "active",
    ]);
    expect(sent?.choices[0]?.motivation).toBe("Foxes need homes.");
  });

  test("keeps a why while its goal isn't active", async () => {
    await why("Fox den").fill("Foxes need homes.");
    await choice("Fox den", t("goalStatus.complete")).click();
    await choice("Fox den", t("goalStatus.active")).click();

    await expect.element(why("Fox den")).toHaveValue("Foxes need homes.");
  });
});
