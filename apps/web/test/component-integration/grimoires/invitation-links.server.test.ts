// Joining a quest by an invitation's emailed link, and what stops the link.

import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import SignInLinkPage from "@/app/login/link/page.tsx";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { endEverySession } from "@/server/features/accounts/users-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { acceptInvitationLink } from "@/server/features/grimoires/invitation-answers.ts";
import { readInvitationLink } from "@/server/features/grimoires/membership-reads.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { listPendingGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { signIn, signOut } from "../test-database/session-test-kit.ts";
import { emailedLoginToken } from "../test-database/sign-in-link-test-kit.ts";
import { emailedInvitationToken } from "./grimoire-members-test-kit.ts";

vi.mock(import("next/headers"), async () => {
  const { sessionCookies } = await import(
    "../test-database/session-test-kit.ts"
  );
  return {
    cookies: sessionCookies,
    headers: (): Promise<Headers> =>
      Promise.resolve(new Headers({ origin: "http://localhost:3494" })),
  };
});

// The acceptance link's continue form, with a name when given.
function continueForm(token: string, name?: string): FormData {
  const form = new FormData();
  form.set("token", token);
  if (name !== undefined) {
    form.set("name", name);
  }
  return form;
}

// The page an emailed link opens, as the browser's session sees it.
async function linkPageHtml(token: string): Promise<string> {
  return renderToStaticMarkup(
    await SignInLinkPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ token }),
    }),
  );
}

describe("use_case_join_grimoire_by_link", () => {
  test("an invited account names itself, completes sign-up and joins only that quest", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const email = testAddress();
    await invite(owner, first.id, email);
    const token = await emailedInvitationToken(owner, second.id, email);
    const invited = await accountOf(email);

    await expect(readInvitationLink(token, new Date())).resolves.toMatchObject({
      questId: second.id,
      needsName: true,
    });
    await expect(
      continueSignInAction(continueForm(token)),
    ).resolves.toMatchObject({
      kind: "invalid",
    });
    expect((await accountOf(email)).accountState).toBe("invited");
    await expect(currentUser()).resolves.toBeUndefined();

    await expectRedirect(
      () => continueSignInAction(continueForm(token, " Morgan ")),
      `/grimoires/${second.id}`,
    );

    await expect(currentUser()).resolves.toMatchObject({
      id: invited.id,
      name: "Morgan",
      accountState: "signed_up",
    });
    await expect(getGrimoire(invited.id, second.id)).resolves.toBeDefined();
    await expect(getGrimoire(invited.id, first.id)).resolves.toBeUndefined();
    await expect(listPendingGrimoires(invited.id)).resolves.toMatchObject([
      { questId: first.id },
    ]);
  });

  test("an existing user joins without a name and keeps theirs", async () => {
    const [{ owner, first, second }, existing] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const token = await emailedInvitationToken(owner, first.id, existing.email);
    await invite(owner, second.id, existing.email);

    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      `/grimoires/${first.id}`,
    );

    await expect(currentUser()).resolves.toStrictEqual(existing);
    await expect(listPendingGrimoires(existing.id)).resolves.toMatchObject([
      { questId: second.id },
    ]);
  });

  test("a link signed in as someone else signs in as the invitee", async () => {
    const [{ owner, first }, other] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const email = testAddress();
    const token = await emailedInvitationToken(owner, first.id, email);
    await signIn(other);

    await expectRedirect(
      () => continueSignInAction(continueForm(token, "Ash")),
      `/grimoires/${first.id}`,
    );

    expect((await currentUser())?.email).toBe(email);
    await expect(getGrimoire(other.id, first.id)).resolves.toBeUndefined();
  });

  test("a used, replaced or withdrawn link no longer works", async () => {
    const [{ owner, first, second }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const used = await emailedInvitationToken(owner, first.id, user.email);
    await expectRedirect(
      () => continueSignInAction(continueForm(used)),
      `/grimoires/${first.id}`,
    );
    const replaced = await emailedInvitationToken(owner, second.id, user.email);
    const fresh = await emailedInvitationToken(owner, second.id, user.email);
    await removeFromGrimoire(owner.id, { questId: second.id, person: user.id });

    const tokens = [used, replaced, fresh];

    await expect(
      Promise.all(tokens.map((token) => readInvitationLink(token, new Date()))),
    ).resolves.toStrictEqual([undefined, undefined, undefined]);

    await Promise.all(
      tokens.map((token) =>
        expectRedirect(
          () => continueSignInAction(continueForm(token)),
          "/login/link",
        ),
      ),
    );

    await expect(getGrimoire(user.id, second.id)).resolves.toBeUndefined();
  });

  // Both take the invitee's account before the invitation, so neither can hold
  // one while it waits for the other.
  test.each([
    {
      meanwhile: "the invitee deletes their account",
      change: (tx: Transaction, { id }: User) =>
        tx.delete(users).where(eq(users.id, id)),
    },
    {
      meanwhile: "the invitation goes",
      change: (tx: Transaction, { id }: User) =>
        tx
          .delete(grimoireInvitations)
          .where(eq(grimoireInvitations.inviteeId, id)),
    },
  ])(
    "a link that waits while $meanwhile no longer works",
    async ({ change }) => {
      const [{ owner, first }, user] = await Promise.all([
        ownerWithTwoGrimoires(),
        testUser(),
      ]);
      const token = await emailedInvitationToken(owner, first.id, user.email);

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await lockAccount(tx, user.id);
            await startWrites();
            await change(tx, user);
          },
          () =>
            acceptInvitationLink(token, new Date(), {
              name: "Morgan",
              timeZone: "UTC",
            }),
        ),
      ).resolves.toStrictEqual([
        { status: "fulfilled", value: { kind: "gone" } },
      ]);
      await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
    },
  );

  test("a link reopened after joining says it no longer works, points to Quests only if pending, and names nothing", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const token = await emailedInvitationToken(owner, first.id, user.email);
    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      `/grimoires/${first.id}`,
    );

    const signedIn = await linkPageHtml(token);

    expect(signedIn).toContain(LINK_PAGE_COPY.expired);
    expect(signedIn).toContain(
      renderToStaticMarkup(LINK_PAGE_COPY.expiredNext),
    );
    expect(signedIn).toContain(
      `href="/grimoires">${LINK_PAGE_COPY.openGrimoires}</a>`,
    );
    expect(signedIn).not.toContain(first.name);
    expect(signedIn).not.toContain('href="/login"');

    signOut();
    const signedOut = await linkPageHtml(token);

    expect(signedOut).toContain(LINK_PAGE_COPY.expired);
    expect(signedOut).toContain(`href="/login">${LINK_PAGE_COPY.logIn}</a>`);
    expect(signedOut).not.toContain(LINK_PAGE_COPY.openGrimoires);
    expect(signedOut).not.toContain(first.name);
  });

  test("an invited account completes sign-up from an ordinary sign-in link too", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    await invite(owner, first.id, email);
    const invited = await accountOf(email);
    const token = await emailedLoginToken(invited);

    await expect(
      continueSignInAction(continueForm(token)),
    ).resolves.toMatchObject({
      kind: "invalid",
    });

    await expectRedirect(
      () => continueSignInAction(continueForm(token, "Rae")),
      HOME_PATH,
    );

    await expect(currentUser()).resolves.toMatchObject({
      name: "Rae",
      accountState: "signed_up",
    });
    await expect(listPendingGrimoires(invited.id)).resolves.toMatchObject([
      { questId: first.id },
    ]);
  });
});

describe("removal and sign-out leave no stuck state", () => {
  test("signing out everywhere stops invitation links but leaves invitations pending", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const token = await emailedInvitationToken(owner, first.id, user.email);

    await endEverySession(user.id);

    await expect(
      readInvitationLink(token, new Date()),
    ).resolves.toBeUndefined();
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { questId: first.id },
    ]);
  });
});
