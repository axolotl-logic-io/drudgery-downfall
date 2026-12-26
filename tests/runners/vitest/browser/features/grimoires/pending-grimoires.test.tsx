import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { PendingGrimoires } from "@/client/features/grimoires/pending-grimoires.tsx";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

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
    const { rerender } = await renderInSite(
      invitations([GRIMOIRE_A, GRIMOIRE_B], answer),
    );

    await expect
      .element(page.getByRole(...named("list", t("invitations.label"))))
      .toBeVisible();
    expect(
      page
        .getByRole(...named("list", t("invitations.label")))
        .getByRole("listitem")
        .elements(),
    ).toHaveLength(2);
    await expect
      .element(
        page.getByText(
          containing(t("invitations.invitedBy", { name: "Morgan" })),
        ),
      )
      .toBeVisible();

    page
      .getByRole(
        ...named(
          "button",
          t("invitations.acceptLabel", { name: GRIMOIRE_A.name }),
        ),
      )
      .element()
      .focus();
    await userEvent.keyboard("{Enter}");

    const accepted = t("invitations.accepted", { name: GRIMOIRE_A.name });

    await expect
      .element(page.getByRole("status").filter({ hasText: accepted }))
      .toBeVisible();

    await rerender(invitations([GRIMOIRE_B], answer));

    await expect
      .element(page.getByRole(...named("link", t("invitations.open"))))
      .toHaveAttribute("href", `/grimoires/${GRIMOIRE_A.grimoireId}`);
    await expect
      .element(
        page.getByRole(
          ...named(
            "button",
            t("invitations.acceptLabel", { name: GRIMOIRE_B.name }),
          ),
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
        text: t("invitations.failed"),
      });
    const { rerender } = await renderInSite(
      invitations([GRIMOIRE_A, GRIMOIRE_B], answer),
    );
    const accept = page.getByRole(
      ...named(
        "button",
        t("invitations.acceptLabel", { name: GRIMOIRE_A.name }),
      ),
    );

    await accept.click();

    await expect
      .element(page.getByText(t("invitations.unanswered")))
      .toBeVisible();
    await expect.element(accept).toHaveFocus();

    await accept.click();

    await expect.element(page.getByText(t("invitations.failed"))).toBeVisible();

    await rerender(invitations([GRIMOIRE_B], answer));

    await expect.element(accept).not.toBeInTheDocument();
    expect(page.getByRole("listitem").elements()).toHaveLength(1);
  });
});
