import { RedirectType, redirect } from "next/navigation";
import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import {
  errorPassedOn,
  renderInSite,
} from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { boxOfNow, settled } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { SIGNED_IN_USER, signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sampleGoalId, sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeFromGoalAction } from "@/actions/features/goals/membership-actions.ts";
import GoalsPage from "@/app/goals/page.tsx";
import type { GoalPeople } from "@/domain/features/goals/membership.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { GoalMembers } from "@/web/features/goals/goal-members.tsx";

const OWNER = { id: sampleUserId(), displayName: "Morgan" };
const MEMBER = { id: sampleUserId(), displayName: "Rae" };
const INVITEE = {
  id: sampleUserId(),
  displayName: "a-very-long-address-for-a-phone@example.test",
};
const PEOPLE: GoalPeople = {
  owner: OWNER,
  members: [MEMBER],
  invited: [INVITEE],
};

const GOAL_ID = sampleGoalId();
const GOAL_NAME = "Fox goal";
const remove = vi.mocked(removeFromGoalAction);

function members(viewer = OWNER.id): JSX.Element {
  return <GoalMembers viewer={viewer} people={PEOPLE} goal={{ id: GOAL_ID, name: GOAL_NAME }} />;
}

async function leaveGoal(): Promise<void> {
  remove.mockImplementationOnce(() => redirect(GOALS_PATH, RedirectType.replace));
  await errorPassedOn(members(MEMBER.id), async () => {
    await page.getByRole(...named("button", t("goalMembers.leave"))).click();
    await page
      .getByRole(...named("alertdialog", t("goalMembers.leaveTitle")))
      .getByRole(...named("button", t("goalMembers.leave")))
      .click();
  });
}

describe("goal members", () => {
  beforeEach(() => {
    remove.mockResolvedValue({ kind: "saved", removed: "member" });
  });

  describe("a goal's Members page", () => {
    test("lists the owner, members and invitations by address, below the form that invites", async () => {
      await renderInSite(members());
      const list = page.getByRole(...named("list", t("goalMembers.peopleLabel")));

      await expect
        .element(list.getByText(t("goalMembers.you", { name: OWNER.displayName })))
        .toBeVisible();
      await expect.element(list.getByText(t("goalMembers.owner"))).toBeVisible();
      await expect.element(list.getByText("Rae")).toBeVisible();
      await expect.element(list.getByText(INVITEE.displayName)).toBeVisible();
      await expect.element(list.getByText(t("goalMembers.invited"))).toBeVisible();
      await expect
        .element(
          page.getByRole(
            ...named("button", t("goalMembers.withdrawLabel", { name: INVITEE.displayName })),
          ),
        )
        .toBeVisible();
      await expect
        .element(
          page.getByRole(
            ...named("button", t("goalMembers.removeLabel", { name: OWNER.displayName })),
          ),
        )
        .not.toBeInTheDocument();

      const email = page.getByRole(...named("textbox", t("goalMembers.emailLabel")));
      await settled();

      expect(boxOfNow(email).bottom).toBeLessThan(boxOfNow(list).top);

      const [owner, member, invited] = list.getByRole("listitem").elements();

      expect(owner).toHaveProperty(
        "textContent",
        expect.stringContaining(t("goalMembers.you", { name: OWNER.displayName })),
      );
      expect(member).toHaveProperty("textContent", expect.stringContaining("Rae"));
      expect(invited).toHaveProperty("textContent", expect.stringContaining(INVITEE.displayName));
    });

    test("removing a member asks first, by name", async () => {
      await renderInSite(members());
      await page
        .getByRole(...named("button", t("goalMembers.removeLabel", { name: MEMBER.displayName })))
        .click();

      await expect
        .element(
          page
            .getByRole("alertdialog")
            .getByText(t("goalMembers.removeConfirm", { name: MEMBER.displayName })),
        )
        .toBeVisible();
      expect(remove).not.toHaveBeenCalled();
    });

    test.for([
      {
        removed: "invitation" as const,
        said: t("goalMembers.removed.invitation", {
          name: INVITEE.displayName,
        }),
      },
      {
        removed: "member" as const,
        said: t("goalMembers.removed.member", {
          name: INVITEE.displayName,
        }),
      },
    ])("withdrawing says that the $removed is gone", async ({ removed, said }) => {
      remove.mockResolvedValue({ kind: "saved", removed });
      await renderInSite(members());
      await page
        .getByRole(
          ...named("button", t("goalMembers.withdrawLabel", { name: INVITEE.displayName })),
        )
        .click();

      await expect.element(page.getByRole("status").filter({ hasText: said })).toBeVisible();
    });
  });

  describe("a member who leaves", () => {
    test("arrives on a page that says which goal they left", async () => {
      signInAs(SIGNED_IN_USER);
      await leaveGoal();

      usePathname.mockReturnValue(GOALS_PATH);
      await renderInSite(
        await GoalsPage({
          params: Promise.resolve({}),
          searchParams: Promise.resolve({}),
        }),
      );

      await expect
        .element(
          page.getByRole("status").filter({
            hasText: t("goalMembers.left", { name: GOAL_NAME }),
          }),
        )
        .toBeVisible();
    });
  });
});
