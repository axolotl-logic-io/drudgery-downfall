import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/grimoires/membership-actions.ts";
import { GrimoireMembers } from "@/client/features/grimoires/grimoire-members.tsx";
import { PendingGrimoires } from "@/client/features/grimoires/pending-grimoires.tsx";
import type {
  GrimoirePeople,
  MembershipResult,
  PendingGrimoire,
} from "@/shared/contracts/grimoires/membership.ts";
import {
  GRIMOIRE_MEMBERS_COPY,
  PENDING_COPY,
} from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { grimoireIdFixture, userIdFixture } from "../../support/id-fixtures.ts";
import { boxOfNow, settled } from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";

vi.mock(import("next/navigation"), () => import("./router-test-kit.ts"));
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
  questId: grimoireIdFixture(),
  name: "Build a kite",
  status: "active",
  invitedBy: "Morgan",
  invitedAt: new Date("2026-11-03T10:00:00Z"),
};
const GRIMOIRE_B: PendingGrimoire = {
  questId: grimoireIdFixture(),
  name: "Learn the banjo",
  status: "deleted",
  invitedBy: undefined,
  invitedAt: new Date("2026-11-04T10:00:00Z"),
};

const GRIMOIRE_ID = grimoireIdFixture();
const invite = vi.mocked(inviteToGrimoireAction);
const remove = vi.mocked(removeFromGrimoireAction);

function members(viewer = OWNER.id): JSX.Element {
  return (
    <GrimoireMembers
      viewer={viewer}
      people={PEOPLE}
      quest={{ id: GRIMOIRE_ID, name: "Fox quest" }}
      back={`/grimoires/${GRIMOIRE_ID}`}
    />
  );
}

type AnswerInvitation = (request: {
  questId: string;
  accept: boolean;
}) => Promise<MembershipResult>;

function invitations(
  quests: readonly PendingGrimoire[],
  answer: AnswerInvitation = vi.fn<AnswerInvitation>(),
): JSX.Element {
  return <PendingGrimoires answer={answer} quests={quests} />;
}

describe("quest members", () => {
  beforeEach(() => {
    invite.mockResolvedValue({ kind: "saved" });
    remove.mockResolvedValue({ kind: "saved" });
  });

  describe("a quest's Members tab", () => {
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
        questId: GRIMOIRE_ID,
        email: "ash@example.test",
      });
    });
  });

  describe("invitations on Quests", () => {
    test("accepting one invitation with the keyboard says where the quest is now and leaves the other pending", {
      tags: ["keyboard-focus"],
    }, async () => {
      const answer = vi.fn<AnswerInvitation>(
        async (): Promise<MembershipResult> => ({ kind: "done" }),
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

      const accepted = PENDING_COPY.accepted(
        GRIMOIRE_A.name,
        GRIMOIRE_STATUS_COPY.labels.active,
      );

      await expect
        .element(page.getByRole("status").filter({ hasText: accepted }))
        .toBeVisible();
      expect(accepted).toContain("Active");
      await expect
        .element(page.getByRole(...named("link", PENDING_COPY.open)))
        .toHaveAttribute("href", `/grimoires/${GRIMOIRE_A.questId}`);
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
        questId: GRIMOIRE_A.questId,
        accept: true,
      });
    });
  });
});
