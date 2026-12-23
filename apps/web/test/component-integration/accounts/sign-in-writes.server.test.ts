// What continuing from an emailed link sends to the database, however many
// quests and invitations the user has, and which reads it expires.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { completeSignIn } from "@/server/features/accounts/sign-in-writes.ts";
import { ensureLife } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  accountOf,
  addInvitee,
  addMember,
  invite,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { emailedInvitationToken } from "../grimoires/grimoire-members-test-kit.ts";
import { tagsExpiredBy } from "../test-database/read-cache-test-kit.ts";
import { emailedLoginToken } from "../test-database/sign-in-link-test-kit.ts";

const MANY = 4;
const INVITATION_STATEMENTS = 3;
const SIGN_IN_STATEMENTS = 8;
// Better Auth also makes the account.
const NEW_ADDRESS_STATEMENTS = 9;
const DETAILS = { name: "Mabel", timeZone: "America/Chicago" };

// Continues from the link, and answers how that ended and how many statements
// it took.
async function continueCounted(
  token: string,
): Promise<{ readonly kind: string; readonly statements: number }> {
  let kind = "";
  const statements = await statementsOf(async () => {
    ({ kind } = await authenticateEmailedLink(token, DETAILS, new Date()));
  });
  return { kind, statements: statements.length };
}

function signedInWith(statements: number): object {
  return { kind: "authenticated", statements };
}

// Gives the user count quests of their own, memberships and invitations.
async function addGrimoires(user: User, count: number): Promise<void> {
  await Promise.all(
    Array.from({ length: count }, async () => {
      await testData(user).quest();
      const { owner, first, second } = await ownerWithTwoGrimoires();
      await addMember(owner, first.id, user);
      await addInvitee(owner, second.id, user);
    }),
  );
}

describe("continuing from an emailed link", () => {
  test.each([0, MANY])(
    "accepts an invitation in three statements, with %d more of each kind of quest",
    async (count) => {
      const [{ owner, first, second }, user] = await Promise.all([
        ownerWithTwoGrimoires(),
        testUser(),
      ]);
      await addGrimoires(user, count);
      const invitedAddress = testAddress();
      const token = await emailedInvitationToken(owner, first.id, user.email);
      const invited = await emailedInvitationToken(
        owner,
        second.id,
        invitedAddress,
      );

      await expect(continueCounted(token)).resolves.toStrictEqual(
        signedInWith(INVITATION_STATEMENTS),
      );
      await expect(continueCounted(invited)).resolves.toStrictEqual(
        signedInWith(INVITATION_STATEMENTS),
      );
      await expect(accountOf(invitedAddress)).resolves.toMatchObject({
        ...DETAILS,
        accountState: "signed_up",
      });
    },
  );

  test.each([0, MANY])(
    "signs in through a sign-in link in as many statements with %d more of each kind of quest",
    async (count) => {
      const { owner, first } = await ownerWithTwoGrimoires();
      const user = await testUser();
      await addGrimoires(user, count);
      const invitedAddress = testAddress();
      await invite(owner, first.id, invitedAddress);
      const invited = await accountOf(invitedAddress);
      await addGrimoires(invited, count);

      await expect(
        continueCounted(await emailedLoginToken(user)),
      ).resolves.toStrictEqual(signedInWith(SIGN_IN_STATEMENTS));
      await expect(
        continueCounted(await emailedLoginToken(invited)),
      ).resolves.toStrictEqual(signedInWith(SIGN_IN_STATEMENTS));
      await expect(
        continueCounted(
          await emailedLoginToken({ ...user, email: testAddress() }),
        ),
      ).resolves.toStrictEqual(signedInWith(NEW_ADDRESS_STATEMENTS));
    },
  );
});

describe("completing a sign-in", () => {
  test("expires the quests that show the user only at sign-up, and nothing once they have a Life", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await ensureLife(user.id);
    await addInvitee(owner, first.id, user);

    await expect(
      tagsExpiredBy(() => completeSignIn(user.id, DETAILS, false)),
    ).resolves.toStrictEqual(new Set());

    const signUp = await tagsExpiredBy(() =>
      completeSignIn(user.id, DETAILS, true),
    );

    expect(signUp.has(`account:${user.id}`)).toBe(true);
    expect(signUp.has(`quest:${first.id}`)).toBe(true);
  });

  test("saves nothing for an account that is gone", async () => {
    const user = await testUser();
    await getDb().delete(users).where(eq(users.id, user.id));

    await expect(completeSignIn(user.id, DETAILS, true)).resolves.toBe(
      "missing",
    );
  });
});
