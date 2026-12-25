import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import { PENDING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));

const INVITED_BY_MORGAN = /Morgan invited you/u;

const GRIMOIRE_A: PendingGrimoire = {
  grimoireId: sampleGrimoireId(),
  name: "Build a kite",
  invitedBy: "Morgan",
};
const GRIMOIRE_B: PendingGrimoire = {
  grimoireId: sampleGrimoireId(),
  name: "Learn the banjo",
  invitedBy: "Robin",
};

function invitations(
  grimoires: readonly PendingGrimoire[],
  answer: AnswerInvitation = vi.fn<AnswerInvitation>(),
): JSX.Element {
  return <PendingGrimoires answerAction={answer} grimoires={grimoires} />;
}

describe("invitations on Grimoires", () => {
  test("accepting one invitation with the keyboard says where the grimoire is now and leaves the other pending", async () => {
    const answer = vi.fn<AnswerInvitation>(
      async (): Promise<ActionResult> => ({ kind: "saved" }),
    );
    const { rerender } = await render(
      invitations([GRIMOIRE_A, GRIMOIRE_B], answer),
    );

    await expect
      .element(page.getByRole(...named("list", PENDING_COPY.label)))
      .toBeVisible();
    expect(
      page
        .getByRole(...named("list", PENDING_COPY.label))
        .getByRole("listitem")
        .elements(),
    ).toHaveLength(2);
    await expect.element(page.getByText(INVITED_BY_MORGAN)).toBeVisible();

    page
      .getByRole(...named("button", PENDING_COPY.acceptLabel(GRIMOIRE_A.name)))
      .element()
      .focus();
    await userEvent.keyboard("{Enter}");

    const accepted = `You joined ${GRIMOIRE_A.name}. It’s now one of your grimoires.`;

    await expect
      .element(page.getByRole("status").filter({ hasText: accepted }))
      .toBeVisible();

    // The answer's own refresh of the page.
    await rerender(invitations([GRIMOIRE_B], answer));

    await expect
      .element(page.getByRole(...named("link", PENDING_COPY.open)))
      .toHaveAttribute("href", `/grimoires/${GRIMOIRE_A.grimoireId}`);
    await expect
      .element(
        page.getByRole(
          ...named("button", PENDING_COPY.acceptLabel(GRIMOIRE_B.name)),
        ),
      )
      .toBeVisible();
    expect(page.getByRole("listitem").elements()).toHaveLength(1);
    await expect
      .element(page.getByRole("listitem").getByText(GRIMOIRE_B.name))
      .toBeVisible();
    expect(answer).toHaveBeenCalledWith({
      grimoireId: GRIMOIRE_A.grimoireId,
      accept: true,
    });

    // Invited to the same grimoire again.
    await rerender(invitations([GRIMOIRE_A, GRIMOIRE_B], answer));

    await expect
      .element(page.getByRole("listitem").getByText(GRIMOIRE_A.name))
      .toBeVisible();
  });

  test("an invitation stays to answer again when the answer isn't saved, and goes when it is gone", async () => {
    const answer = vi
      .fn<AnswerInvitation>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        kind: "problem",
        text: PENDING_COPY.failed,
      });
    const { rerender } = await render(
      invitations([GRIMOIRE_A, GRIMOIRE_B], answer),
    );
    const accept = page.getByRole(
      ...named("button", PENDING_COPY.acceptLabel(GRIMOIRE_A.name)),
    );

    await accept.click();

    await expect.element(page.getByText(PENDING_COPY.unanswered)).toBeVisible();
    await expect.element(accept).toHaveFocus();

    await accept.click();

    await expect.element(page.getByText(PENDING_COPY.failed)).toBeVisible();

    await rerender(invitations([GRIMOIRE_B], answer));

    await expect.element(accept).not.toBeInTheDocument();
    expect(page.getByRole("listitem").elements()).toHaveLength(1);
  });
});
