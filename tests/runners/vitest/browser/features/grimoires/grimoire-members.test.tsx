import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { NO_PARAMS } from "#tests/runners/vitest/browser/shared/phone-page-parts-test-kit.tsx";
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
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { removeFromGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import HomePage from "@/app/page.tsx";
import { GrimoireMembers } from "@/components/features/grimoires/grimoire-members.tsx";
import { GRIMOIRES_PATH, HOME_PATH } from "@/constants/shared/routes.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
const REMOVE_OWNER = /remove morgan/iu;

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
// The pages that a member who leaves could arrive on, by address.
const ARRIVALS = new Map<string, () => Promise<JSX.Element>>([
  [HOME_PATH, HomePage],
  [
    GRIMOIRES_PATH,
    (): Promise<JSX.Element> =>
      GrimoiresPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
  ],
]);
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

describe("grimoire members", () => {
  beforeEach(() => {
    remove.mockResolvedValue({ kind: "saved" });
  });

  describe("a grimoire's Members tab", () => {
    test("lists the owner, members and invitations by address, below the form that invites", async () => {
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
    });

    test("removing a member asks first, by name", async () => {
      await render(members());
      await page
        .getByRole(
          ...named(
            "button",
            GRIMOIRE_MEMBERS_COPY.removeLabel(MEMBER.displayName),
          ),
        )
        .click();

      await expect
        .element(
          page
            .getByRole("alertdialog")
            .getByText(
              `${MEMBER.displayName} loses access to this grimoire’s passages. What they wrote stays. Anyone in the grimoire can invite them again.`,
            ),
        )
        .toBeVisible();
      expect(remove).not.toHaveBeenCalled();
    });
  });

  describe("a member who leaves", () => {
    test("arrives on a page that says which grimoire they left", async () => {
      signInAs(SIGNED_IN_USER);
      const { rerender } = await render(members(MEMBER.id));

      await rerender(await leaveGrimoire());

      await expect
        .element(
          page
            .getByRole("status")
            .filter({ hasText: `You left the grimoire “${GRIMOIRE_NAME}”.` }),
        )
        .toBeVisible();
    });
  });
});
