// Who an emailed link signs in, and who it doesn't: expired, altered and
// contested links, links opened as someone else, and links of deleted
// accounts. The ordinary paths are in sign-in-links, sign-up-links and
// invitation-links.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { HOME_PATH, SIGN_IN_LINK_PATH } from "@/constants/shared/routes.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { signInLinkIdentifier } from "@/server/features/accounts/better-auth.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { hashToken } from "@/server/features/accounts/emailed-link.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { sessions, verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { ownerWithTwoGrimoires } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import {
  findUserByEmail,
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { emailedInvitationToken } from "../grimoires/grimoire-members-test-kit.ts";
import { afterTasksDone } from "../test-database/after-test-kit.ts";
import { testClientAddress } from "../test-database/client-address.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { sessionCookies, signIn } from "../test-database/session-test-kit.ts";
import { emailedLoginToken } from "../test-database/sign-in-link-test-kit.ts";

// What altering a token changes its start to.
const ALTERED = "AAAAAAAA";
const LONG_AGO = new Date(0);
const DETAILS = { name: "Mabel", timeZone: "UTC" };

function continueForm(token: string, name?: string): FormData {
  const form = new FormData();
  form.set("token", token);
  if (name !== undefined) {
    form.set("name", name);
  }
  return form;
}

// Continues from a link that no longer works, which signs no one in.
async function expectRefused(token: string): Promise<void> {
  await expectRedirect(
    () => continueSignInAction(continueForm(token, "Mabel")),
    SIGN_IN_LINK_PATH,
  );
}

function sessionsOf(user: User): Promise<{ readonly id: string }[]> {
  return getDb()
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.userId, user.id));
}

// A sign-in link for an address that has no account.
async function newAddressToken(email: string): Promise<string> {
  return await emailedLoginToken({ ...(await testUser()), email });
}

// The sign-in link's token, once its link has expired.
async function expired(token: string): Promise<string> {
  await getDb()
    .update(verifications)
    .set({ expiresAt: LONG_AGO })
    .where(eq(verifications.identifier, await signInLinkIdentifier(token)));
  return token;
}

// The statements of a request for a sign-in link, the ones after its response
// included.
async function requestStatements(email: string): Promise<string[]> {
  return await statementsOf(async () => {
    await requestSignInLink({
      email,
      requestHeaders: new Headers({
        "x-forwarded-for": testClientAddress(email),
      }),
    });
    await afterTasksDone();
  });
}

// Continues twice from the link at once, and answers both outcomes in order.
async function continueTwice(token: string): Promise<string[]> {
  const both = await Promise.all([
    authenticateEmailedLink(token, DETAILS, new Date()),
    authenticateEmailedLink(token, DETAILS, new Date()),
  ]);
  return both.map(({ kind }) => kind).toSorted((a, b) => a.localeCompare(b));
}

describe("a sign-in link", () => {
  test("that has expired signs no one in and makes no account", async () => {
    const user = await testUser();
    const address = testAddress();
    await expectRefused(await expired(await emailedLoginToken(user)));
    await expectRefused(await expired(await newAddressToken(address)));

    await expect(currentUser()).resolves.toBeUndefined();
    await expect(sessionsOf(user)).resolves.toStrictEqual([]);
    await expect(findUserByEmail(address)).resolves.toBeUndefined();
  });

  test("with an altered token signs no one in and leaves the real link working", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user);
    await expectRefused(`${ALTERED}${token.slice(ALTERED.length)}`);
    await expectRefused(`${token}A`);
    await expectRefused(token.slice(1));

    await expect(sessionsOf(user)).resolves.toStrictEqual([]);

    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      HOME_PATH,
    );
  });

  test("opened while signed in as someone else signs in its own address's account, and leaves the other session", async () => {
    const [user, other] = await Promise.all([testUser(), testUser()]);
    await signIn(other);
    const cookies = await sessionCookies();
    const otherSession = cookies.get(SESSION_COOKIE_NAME);
    requireTestCondition(otherSession !== undefined, "No session was started");
    await expectRedirect(
      async () =>
        continueSignInAction(continueForm(await emailedLoginToken(user))),
      HOME_PATH,
    );

    await expect(currentUser()).resolves.toStrictEqual(user);

    cookies.set(otherSession);

    await expect(currentUser()).resolves.toStrictEqual(other);
  });

  test("for a deleted account signs up a new one, once named", async () => {
    const user = await testUser();
    const address = testAddress();
    await getDb()
      .update(users)
      .set({ email: address })
      .where(eq(users.id, user.id));
    const token = await emailedLoginToken({ ...user, email: address });
    await getDb().delete(users).where(eq(users.id, user.id));

    await expect(
      continueSignInAction(continueForm(token)),
    ).resolves.toMatchObject({ kind: "invalid" });
    await expect(findUserByEmail(address)).resolves.toBeUndefined();

    await expectRedirect(
      () => continueSignInAction(continueForm(token, "Mabel")),
      HOME_PATH,
    );
    const made = await currentUser();

    expect(made).toMatchObject({
      email: address,
      name: "Mabel",
      accountState: "signed_up",
    });
    expect(made?.id).not.toBe(user.id);
  });

  test("used twice at once signs an existing account in once", async () => {
    const user = await testUser();

    await expect(
      continueTwice(await emailedLoginToken(user)),
    ).resolves.toStrictEqual(["authenticated", "invalid"]);
    await expect(sessionsOf(user)).resolves.toHaveLength(1);
  });
});

describe("an invitation's link", () => {
  test("that has expired neither signs in nor joins, and the invitation stays pending", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const token = await emailedInvitationToken(owner, first.id, user.email);
    await getDb()
      .update(grimoireInvitations)
      .set({ linkExpiresAt: LONG_AGO })
      .where(eq(grimoireInvitations.tokenHash, await hashToken(token)));

    await expectRefused(token);

    await expect(currentUser()).resolves.toBeUndefined();
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
    await expect(
      getDb()
        .select({ questId: grimoireInvitations.questId })
        .from(grimoireInvitations)
        .where(eq(grimoireInvitations.inviteeId, user.id)),
    ).resolves.toStrictEqual([{ questId: first.id }]);
  });

  test("of a deleted account makes no new one", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    const token = await emailedInvitationToken(owner, first.id, email);
    await getDb().delete(users).where(eq(users.email, email));

    await expectRefused(token);

    await expect(findUserByEmail(email)).resolves.toBeUndefined();
    await expect(currentUser()).resolves.toBeUndefined();
  });

  test("used twice at once joins and signs in once", async () => {
    const [{ owner, first }, user] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    const token = await emailedInvitationToken(owner, first.id, user.email);

    await expect(continueTwice(token)).resolves.toStrictEqual([
      "authenticated",
      "invalid",
    ]);
    await expect(sessionsOf(user)).resolves.toHaveLength(1);
    await expect(
      getDb()
        .select({ userId: grimoireMembers.userId })
        .from(grimoireMembers)
        .where(eq(grimoireMembers.questId, first.id)),
    ).resolves.toStrictEqual([{ userId: user.id }]);
  });

  test("continued without a name stays unused, and nothing of the sign-up is saved", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    const token = await emailedInvitationToken(owner, first.id, email);
    const invited = await findUserByEmail(email);

    await expect(
      authenticateEmailedLink(token, { ...DETAILS, name: "{no}" }, new Date()),
    ).resolves.toStrictEqual({ kind: "needs-name" });
    await expect(findUserByEmail(email)).resolves.toStrictEqual(invited);
    await expect(currentUser()).resolves.toBeUndefined();
    await expect(
      authenticateEmailedLink(token, DETAILS, new Date()),
    ).resolves.toMatchObject({ kind: "authenticated", questId: first.id });
  });
});

describe("a request for a sign-in link", () => {
  test("sends the same statements whether or not the address has an account", async () => {
    const user = await testUser();
    const forAccount = await requestStatements(user.email);

    await expect(requestStatements(testAddress())).resolves.toStrictEqual(
      forAccount,
    );
  });
});
