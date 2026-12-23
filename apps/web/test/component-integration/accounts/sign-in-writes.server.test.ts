// What signing up and signing in save, and which reads they expire.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { completeSignIn } from "@/server/features/accounts/sign-in-writes.ts";
import { ensureLife } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  accountOf,
  addInvitee,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { emailedInvitationToken } from "../grimoires/grimoire-members-test-kit.ts";
import { tagsExpiredBy } from "../test-database/read-cache-test-kit.ts";

const DETAILS = { name: "Mabel", timeZone: "America/Chicago" };

test("continuing from an invitation's link saves the new user's name and time zone", async () => {
  const { owner, first } = await ownerWithTwoGrimoires();
  const address = testAddress();
  const token = await emailedInvitationToken(owner, first.id, address);

  await expect(
    authenticateEmailedLink(token, DETAILS, new Date()),
  ).resolves.toMatchObject({ kind: "authenticated" });
  await expect(accountOf(address)).resolves.toMatchObject({
    ...DETAILS,
    accountState: "signed_up",
  });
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
