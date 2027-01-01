import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import type { AnswerInvitation, PendingGoal } from "@/domain/features/goals/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";

const GOAL_A: PendingGoal = {
  goalId: sampleGoalId(),
  name: "Build a kite",
  invitedBy: "Morgan",
};
const GOAL_B: PendingGoal = {
  goalId: sampleGoalId(),
  name: "Learn the banjo",
  invitedBy: "Robin",
};

function invitations(
  goals: readonly PendingGoal[],
  answer: AnswerInvitation = vi.fn<AnswerInvitation>(),
): JSX.Element {
  return <PendingGoals answerAction={answer} goals={goals} />;
}

describe("invitations on Goals", () => {
  test("accepting one invitation with the keyboard says where the goal is now and leaves the other pending", async () => {
    const answer = vi.fn<AnswerInvitation>(async (): Promise<ActionResult> => ({ kind: "saved" }));
    const { rerender } = await renderInSite(invitations([GOAL_A, GOAL_B], answer));

    await expect.element(page.getByRole(...named("list", t("invitations.label")))).toBeVisible();
    expect(
      page
        .getByRole(...named("list", t("invitations.label")))
        .getByRole("listitem")
        .elements(),
    ).toHaveLength(2);
    await expect
      .element(page.getByText(containing(t("invitations.invitedBy", { name: "Morgan" }))))
      .toBeVisible();

    page
      .getByRole(...named("button", t("invitations.acceptLabel", { name: GOAL_A.name })))
      .element()
      .focus();
    await userEvent.keyboard("{Enter}");

    const accepted = t("invitations.accepted", { name: GOAL_A.name });

    await expect.element(page.getByRole("status").filter({ hasText: accepted })).toBeVisible();

    await rerender(invitations([GOAL_B], answer));

    await expect
      .element(page.getByRole(...named("link", t("invitations.open"))))
      .toHaveAttribute("href", `/goals/${GOAL_A.goalId}`);
    await expect
      .element(
        page.getByRole(...named("button", t("invitations.acceptLabel", { name: GOAL_B.name }))),
      )
      .toBeVisible();
    expect(page.getByRole("listitem").elements()).toHaveLength(1);
    await expect.element(page.getByRole("listitem").getByText(GOAL_B.name)).toBeVisible();
    expect(answer).toHaveBeenCalledWith({
      goalId: GOAL_A.goalId,
      accept: true,
    });

    await rerender(invitations([GOAL_A, GOAL_B], answer));

    await expect.element(page.getByRole("listitem").getByText(GOAL_A.name)).toBeVisible();
  });

  test("an invitation stays to answer again when the answer isn't saved, and goes when it is gone", async () => {
    const answer = vi
      .fn<AnswerInvitation>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        kind: "problem",
        text: t("invitations.failed"),
      });
    const { rerender } = await renderInSite(invitations([GOAL_A, GOAL_B], answer));
    const accept = page.getByRole(
      ...named("button", t("invitations.acceptLabel", { name: GOAL_A.name })),
    );

    await accept.click();

    await expect.element(page.getByText(t("invitations.unanswered"))).toBeVisible();
    await expect.element(accept).toHaveFocus();

    await accept.click();

    await expect.element(page.getByText(t("invitations.failed"))).toBeVisible();

    await rerender(invitations([GOAL_B], answer));

    await expect.element(accept).not.toBeInTheDocument();
    expect(page.getByRole("listitem").elements()).toHaveLength(1);
  });
});
