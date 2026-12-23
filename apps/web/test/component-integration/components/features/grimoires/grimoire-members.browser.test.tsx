import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/features/grimoires/membership-actions.ts";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import HomePage from "@/app/page.tsx";
import { GrimoireMembers } from "@/components/features/grimoires/grimoire-members.tsx";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import { GRIMOIRES_PATH, HOME_PATH } from "@/constants/shared/routes.ts";
import {
  GRIMOIRE_MEMBERS_COPY,
  PENDING_COPY,
} from "@/copy/features/grimoires/grimoire-members.ts";
import type {
  AnswerInvitation,
  AnswerInvitationResult,
  GrimoirePeople,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import {
  grimoireIdFixture,
  userIdFixture,
} from "../../../../support/id-fixtures.ts";
import { replace } from "../../../../support/router-test-kit.ts";
import { boxOfNow, settled } from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "../../../accounts/current-user-test-kit.ts";
import { NO_PARAMS } from "../../../app/phone-page-test-kit.tsx";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("../../../../support/router-test-kit.ts")),
}));
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../../accounts/current-user-test-kit.ts"),
);
const REMOVE_OWNER = /remove morgan/iu;
const INVITED_BY_MORGAN = /Morgan invited you/u;

const OWNER = { id: userIdFixture(), displayName: "Morgan" };
const MEMBER = { id: userIdFixture(), displayName: "Rae" };
const INVITEE = {
  id: userIdFixture(),
  displayName: "a-very-long-address-for-a-phone@example.test",
};
const PEOPLE: GrimoirePeople = {
  owner: OWNER,
  members: [{ ...MEMBER, joinedAt: new Date("2026-11-01T10:00:00Z") }],
  invited: [{ ...INVITEE, invitedAt: new Date("2026-11-02T10:00:00Z") }],
};

const GRIMOIRE_A: PendingGrimoire = {
  grimoireId: grimoireIdFixture(),
  name: "Build a kite",
  invitedBy: "Morgan",
  invitedAt: new Date("2026-11-03T10:00:00Z"),
};
const GRIMOIRE_B: PendingGrimoire = {
  grimoireId: grimoireIdFixture(),
  name: "Learn the banjo",
  invitedBy: undefined,
  invitedAt: new Date("2026-11-04T10:00:00Z"),
};

const GRIMOIRE_ID = grimoireIdFixture();
const GRIMOIRE_NAME = "Fox grimoire";
// The pages that a member who leaves could arrive on, by address.
const ARRIVALS = new Map<string, () => Promise<JSX.Element>>([
  [HOME_PATH, HomePage],
  [
    GRIMOIRES_PATH,
    (): Promise<JSX.Element> =>
      GrimoiresPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
  ],
]);
const invite = vi.mocked(inviteToGrimoireAction);
const remove = vi.mocked(removeFromGrimoireAction);

function members(viewer = OWNER.id): JSX.Element {
  return (
    <GrimoireMembers
      viewer={viewer}
      people={PEOPLE}
      grimoire={{ id: GRIMOIRE_ID, name: GRIMOIRE_NAME }}
    />
  );
}

// Leaves the grimoire and returns the page that the router then opens.
async function leaveGrimoire(): Promise<JSX.Element> {
  const opened = Promise.withResolvers<string>();
  replace.mockImplementationOnce(opened.resolve);
  await page.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.leave)).click();
  await page
    .getByRole(...named("alertdialog", GRIMOIRE_MEMBERS_COPY.leaveTitle))
    .getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.leaveConfirmButton))
    .click();
  const href = await opened.promise;
  const arrival = ARRIVALS.get(href);
  if (arrival === undefined) {
    throw new Error(`Add the page at ${href} to ARRIVALS`);
  }
  return await arrival();
}

function invitations(
  grimoires: readonly PendingGrimoire[],
  answer: AnswerInvitation = vi.fn<AnswerInvitation>(),
): JSX.Element {
  return <PendingGrimoires answerAction={answer} grimoires={grimoires} />;
}

describe("grimoire members", () => {
  beforeEach(() => {
    invite.mockResolvedValue({ kind: "saved" });
    remove.mockResolvedValue({ kind: "saved" });
  });

  describe("a grimoire's Members tab", () => {
    test("lists the owner, members and invitations by address, and invites by email with the keyboard", {
      tags: ["keyboard-focus"],
    }, async () => {
      invite.mockResolvedValue({
        kind: "saved",
        message:
          GRIMOIRE_MEMBERS_COPY.invitationResult.invited("ash@example.test"),
      });
      await render(members());
      const list = page.getByRole(
        ...named("list", GRIMOIRE_MEMBERS_COPY.passageLabel),
      );

      await expect.element(list.getByText("Morgan (you)")).toBeVisible();
      await expect
        .element(list.getByText(GRIMOIRE_MEMBERS_COPY.owner))
        .toBeVisible();
      await expect.element(list.getByText("Rae")).toBeVisible();
      await expect.element(list.getByText(INVITEE.displayName)).toBeVisible();
      await expect
        .element(list.getByText(GRIMOIRE_MEMBERS_COPY.invited))
        .toBeVisible();
      await expect
        .element(
          page.getByRole(
            ...named(
              "button",
              GRIMOIRE_MEMBERS_COPY.withdrawLabel(INVITEE.displayName),
            ),
          ),
        )
        .toBeVisible();
      await expect
        .element(page.getByRole(...named("button", REMOVE_OWNER)))
        .not.toBeInTheDocument();

      const email = page.getByRole(
        ...named("textbox", GRIMOIRE_MEMBERS_COPY.emailLabel),
      );
      await settled();

      expect(boxOfNow(email).bottom).toBeLessThan(boxOfNow(list).top);

      const [owner, member, invited] = list.getByRole("listitem").elements();

      expect(owner).toHaveProperty(
        "textContent",
        expect.stringContaining("Morgan (you)"),
      );
      expect(member).toHaveProperty(
        "textContent",
        expect.stringContaining("Rae"),
      );
      expect(invited).toHaveProperty(
        "textContent",
        expect.stringContaining(INVITEE.displayName),
      );

      await email.fill("ash@example.test");
      await userEvent.keyboard("{Enter}");

      await expect
        .element(
          page.getByText(
            GRIMOIRE_MEMBERS_COPY.invitationResult.invited("ash@example.test"),
          ),
        )
        .toBeVisible();
      await expect.element(email).toHaveValue("");
      expect(invite).toHaveBeenCalledWith({
        grimoireId: GRIMOIRE_ID,
        email: "ash@example.test",
      });
    });
  });

  describe("a member who leaves", () => {
    test("arrives on a page that says which grimoire they left", {
      tags: ["feedback-recovery"],
    }, async () => {
      signInAs(SIGNED_IN_USER);
      const { rerender } = await render(members(MEMBER.id));

      await rerender(await leaveGrimoire());

      await expect
        .element(
          page
            .getByRole("status")
            .filter({ hasText: GRIMOIRE_MEMBERS_COPY.left(GRIMOIRE_NAME) }),
        )
        .toBeVisible();
    });
  });

  describe("invitations on Grimoires", () => {
    test("accepting one invitation with the keyboard says where the grimoire is now and leaves the other pending", {
      tags: ["keyboard-focus"],
    }, async () => {
      const answer = vi.fn<AnswerInvitation>(
        async (): Promise<AnswerInvitationResult> => ({ kind: "saved" }),
      );
      await render(invitations([GRIMOIRE_A, GRIMOIRE_B], answer));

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
        .getByRole(
          ...named("button", PENDING_COPY.acceptLabel(GRIMOIRE_A.name)),
        )
        .element()
        .focus();
      await userEvent.keyboard("{Enter}");

      const accepted = PENDING_COPY.accepted(GRIMOIRE_A.name);

      await expect
        .element(page.getByRole("status").filter({ hasText: accepted }))
        .toBeVisible();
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
    });

    test("an invitation stays to answer again when the answer isn't saved, and goes when it is gone", {
      tags: ["feedback-recovery", "keyboard-focus"],
    }, async () => {
      const answer = vi
        .fn<AnswerInvitation>()
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValueOnce({
          kind: "problem",
          text: PENDING_COPY.failed,
          isGone: true,
        });
      await render(invitations([GRIMOIRE_A, GRIMOIRE_B], answer));
      const accept = page.getByRole(
        ...named("button", PENDING_COPY.acceptLabel(GRIMOIRE_A.name)),
      );

      await accept.click();

      await expect
        .element(page.getByText(PENDING_COPY.unanswered))
        .toBeVisible();
      await expect.element(accept).toHaveFocus();

      await accept.click();

      await expect.element(page.getByText(PENDING_COPY.failed)).toBeVisible();
      await expect.element(accept).not.toBeInTheDocument();
      expect(page.getByRole("listitem").elements()).toHaveLength(1);
    });
  });
});
