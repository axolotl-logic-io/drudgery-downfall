import { RedirectType, redirect } from "next/navigation";
import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import {
  errorPassedOn,
  renderInSite,
} from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  boxOfNow,
  settled,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  sampleGrimoireId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeFromGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { GrimoireMembers } from "@/client/features/grimoires/grimoire-members.tsx";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";

const OWNER = { id: sampleUserId(), displayName: "Morgan" };
const MEMBER = { id: sampleUserId(), displayName: "Rae" };
const INVITEE = {
  id: sampleUserId(),
  displayName: "a-very-long-address-for-a-phone@example.test",
};
const PEOPLE: GrimoirePeople = {
  owner: OWNER,
  members: [MEMBER],
  invited: [INVITEE],
};

const GRIMOIRE_ID = sampleGrimoireId();
const GRIMOIRE_NAME = "Fox grimoire";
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

async function leaveGrimoire(): Promise<void> {
  remove.mockImplementationOnce(() =>
    redirect(GRIMOIRES_PATH, RedirectType.replace),
  );
  await errorPassedOn(members(MEMBER.id), async () => {
    await page
      .getByRole(...named("button", t("grimoireMembers.leave")))
      .click();
    await page
      .getByRole(...named("alertdialog", t("grimoireMembers.leaveTitle")))
      .getByRole(...named("button", t("grimoireMembers.leave")))
      .click();
  });
}

describe("grimoire members", () => {
  beforeEach(() => {
    remove.mockResolvedValue({ kind: "saved", removed: "member" });
  });

  describe("a grimoire's Members page", () => {
    test("lists the owner, members and invitations by address, below the form that invites", async () => {
      await renderInSite(members());
      const list = page.getByRole(
        ...named("list", t("grimoireMembers.peopleLabel")),
      );

      await expect
        .element(
          list.getByText(t("grimoireMembers.you", { name: OWNER.displayName })),
        )
        .toBeVisible();
      await expect
        .element(list.getByText(t("grimoireMembers.owner")))
        .toBeVisible();
      await expect.element(list.getByText("Rae")).toBeVisible();
      await expect.element(list.getByText(INVITEE.displayName)).toBeVisible();
      await expect
        .element(list.getByText(t("grimoireMembers.invited")))
        .toBeVisible();
      await expect
        .element(
          page.getByRole(
            ...named(
              "button",
              t("grimoireMembers.withdrawLabel", { name: INVITEE.displayName }),
            ),
          ),
        )
        .toBeVisible();
      await expect
        .element(
          page.getByRole(
            ...named(
              "button",
              t("grimoireMembers.removeLabel", { name: OWNER.displayName }),
            ),
          ),
        )
        .not.toBeInTheDocument();

      const email = page.getByRole(
        ...named("textbox", t("grimoireMembers.emailLabel")),
      );
      await settled();

      expect(boxOfNow(email).bottom).toBeLessThan(boxOfNow(list).top);

      const [owner, member, invited] = list.getByRole("listitem").elements();

      expect(owner).toHaveProperty(
        "textContent",
        expect.stringContaining(
          t("grimoireMembers.you", { name: OWNER.displayName }),
        ),
      );
      expect(member).toHaveProperty(
        "textContent",
        expect.stringContaining("Rae"),
      );
      expect(invited).toHaveProperty(
        "textContent",
        expect.stringContaining(INVITEE.displayName),
      );
    });

    test("removing a member asks first, by name", async () => {
      await renderInSite(members());
      await page
        .getByRole(
          ...named(
            "button",
            t("grimoireMembers.removeLabel", { name: MEMBER.displayName }),
          ),
        )
        .click();

      await expect
        .element(
          page
            .getByRole("alertdialog")
            .getByText(
              t("grimoireMembers.removeConfirm", { name: MEMBER.displayName }),
            ),
        )
        .toBeVisible();
      expect(remove).not.toHaveBeenCalled();
    });

    test.for([
      {
        removed: "invitation" as const,
        said: t("grimoireMembers.removed.invitation", {
          name: INVITEE.displayName,
        }),
      },
      {
        removed: "member" as const,
        said: t("grimoireMembers.removed.member", {
          name: INVITEE.displayName,
        }),
      },
    ])(
      "withdrawing says that the $removed is gone",
      async ({ removed, said }) => {
        remove.mockResolvedValue({ kind: "saved", removed });
        await renderInSite(members());
        await page
          .getByRole(
            ...named(
              "button",
              t("grimoireMembers.withdrawLabel", { name: INVITEE.displayName }),
            ),
          )
          .click();

        await expect
          .element(page.getByRole("status").filter({ hasText: said }))
          .toBeVisible();
      },
    );
  });

  describe("a member who leaves", () => {
    test("arrives on a page that says which grimoire they left", async () => {
      signInAs(SIGNED_IN_USER);
      await leaveGrimoire();

      usePathname.mockReturnValue(GRIMOIRES_PATH);
      await renderInSite(
        await GrimoiresPage({
          params: Promise.resolve({}),
          searchParams: Promise.resolve({}),
        }),
      );

      await expect
        .element(
          page.getByRole("status").filter({
            hasText: t("grimoireMembers.left", { name: GRIMOIRE_NAME }),
          }),
        )
        .toBeVisible();
    });
  });
});
