import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import { GoalReactivation } from "@/web/features/goals/goal-reactivation.tsx";

const DROPPED = new TypeError("Failed to fetch");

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
      await renderInSite(<GoalReactivation goalId={FOX_GOAL.id} status={status} />);
      await page.getByRole(...named("button", button)).click();
    }

    test("is saved at once and announced", async () => {
      vi.mocked(changeGoalStatusAction).mockResolvedValueOnce({ kind: "saved" });
      await change();

      await expect.element(page.getByRole("status").filter({ hasText: saved })).toBeVisible();
      await expect.poll(() => document.activeElement?.textContent).toContain(saved);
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
