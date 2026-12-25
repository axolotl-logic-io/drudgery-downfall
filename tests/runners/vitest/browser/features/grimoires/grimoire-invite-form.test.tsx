import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import { InviteForm } from "@/components/features/grimoires/grimoire-invite-form.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";

const EMAIL = "ash@example.test";

function field(): Locator {
  return page.getByRole(...named("textbox", GRIMOIRE_MEMBERS_COPY.emailLabel));
}

describe("grimoire invite form", () => {
  test("invites by email with the keyboard, says so and empties the field", async () => {
    const grimoireId = sampleGrimoireId();
    const message = GRIMOIRE_MEMBERS_COPY.invitationResult.invited(EMAIL);
    const invite = vi
      .mocked(inviteToGrimoireAction)
      .mockResolvedValue({ kind: "saved", message });
    await renderInSite(<InviteForm grimoireId={grimoireId} />);

    await field().fill(EMAIL);
    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByText(message)).toBeVisible();
    await expect.element(field()).toHaveValue("");
    expect(invite).toHaveBeenCalledWith({ grimoireId, email: EMAIL });
  });

  test("says why an address is refused", async () => {
    const text = GRIMOIRE_MEMBERS_COPY.inGrimoire(EMAIL);
    vi.mocked(inviteToGrimoireAction).mockResolvedValue({
      kind: "problem",
      text,
    });
    await renderInSite(<InviteForm grimoireId={sampleGrimoireId()} />);

    await field().fill(EMAIL);
    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByRole("alert")).toHaveTextContent(text);
  });

  test("keeps an address typed while the invitation before it goes out", async () => {
    const invite = holdAction(vi.mocked(inviteToGrimoireAction));
    await renderInSite(<InviteForm grimoireId={sampleGrimoireId()} />);
    await field().fill(EMAIL);
    await userEvent.keyboard("{Enter}");
    await invite.called;
    await field().fill("birch@example.test");
    const message = GRIMOIRE_MEMBERS_COPY.invitationResult.invited(EMAIL);
    invite.answer({ kind: "saved", message });

    await expect.element(page.getByText(message)).toBeVisible();
    await expect
      .element(page.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.invite)))
      .toBeEnabled();
    await expect.element(field()).toHaveValue("birch@example.test");
  });
});
