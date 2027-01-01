import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { inviteToGoalAction } from "@/actions/features/goals/membership-actions.ts";
import { InviteForm } from "@/web/features/goals/goal-invite-form.tsx";

const EMAIL = "ash@example.test";

function field(): Locator {
  return page.getByRole(...named("textbox", t("goalMembers.emailLabel")));
}

describe("goal invite form", () => {
  test("invites by email with the keyboard, says so and empties the field", async () => {
    const goalId = sampleGoalId();
    const message = t("goalMembers.invitationResult.invited", {
      email: EMAIL,
    });
    const invite = vi.mocked(inviteToGoalAction).mockResolvedValue({ kind: "saved", message });
    await renderInSite(<InviteForm goalId={goalId} />);

    await field().fill(EMAIL);
    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByText(message)).toBeVisible();
    await expect.element(field()).toHaveValue("");
    expect(invite).toHaveBeenCalledWith({ goalId, email: EMAIL });
  });

  test("keeps an address typed while the invitation before it goes out", async () => {
    const invite = holdAction(vi.mocked(inviteToGoalAction));
    await renderInSite(<InviteForm goalId={sampleGoalId()} />);
    await field().fill(EMAIL);
    await userEvent.keyboard("{Enter}");
    await invite.called;
    await field().fill("birch@example.test");
    const message = t("goalMembers.invitationResult.invited", {
      email: EMAIL,
    });
    invite.answer({ kind: "saved", message });

    await expect.element(page.getByText(message)).toBeVisible();
    await expect.element(page.getByRole(...named("button", t("goalMembers.invite")))).toBeEnabled();
    await expect.element(field()).toHaveValue("birch@example.test");
  });
});
