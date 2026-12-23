// The form that invites people to a grimoire, with a controlled reply.

import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import { InviteForm } from "@/components/features/grimoires/grimoire-invite-form.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { grimoireIdFixture } from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";

describe("grimoire invite form", () => {
  test("keeps an address typed while the invitation before it goes out", async () => {
    const invite = holdAction(vi.mocked(inviteToGrimoireAction));
    await render(<InviteForm grimoireId={grimoireIdFixture()} />);
    const email = page.getByRole(
      ...named("textbox", GRIMOIRE_MEMBERS_COPY.emailLabel),
    );
    await email.fill("ash@example.test");
    await userEvent.keyboard("{Enter}");
    await invite.called;
    await email.fill("birch@example.test");
    const message =
      GRIMOIRE_MEMBERS_COPY.invitationResult.invited("ash@example.test");
    invite.answer({ kind: "saved", message });

    await expect.element(page.getByText(message)).toBeVisible();
    await expect
      .element(page.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.invite)))
      .toBeEnabled();
    await expect.element(email).toHaveValue("birch@example.test");
  });
});
