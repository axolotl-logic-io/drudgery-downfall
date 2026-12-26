import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import { emailedLoginToken } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

const DETAILS = { name: checkUserName("Mabel"), timeZone: "UTC" };
const FIRST_GRIMOIRE = {
  grimoire: t("firstGrimoire.name"),
  passage: t("firstGrimoire.passage"),
  type: "task",
  position: 0,
  pinnedPosition: 0,
};

function confirm(token: string): Promise<unknown> {
  return authenticateEmailedLink(token, DETAILS, new Date());
}

async function ownedBy(email: string): Promise<unknown> {
  const { id } = await accountOf(email);
  return await getDb()
    .select({
      grimoire: grimoires.name,
      passage: passages.name,
      type: passages.type,
      position: passages.position,
      pinnedPosition: passages.pinnedPosition,
    })
    .from(grimoires)
    .leftJoin(passages, eq(passages.grimoireId, grimoires.id))
    .where(eq(grimoires.userId, id))
    .orderBy(asc(grimoires.createdAt), asc(passages.position));
}

describe("a new user's first grimoire", () => {
  test("is Primary, with a Tasks passage, after signing up from a sign-in link", async () => {
    const email = testAddress();
    await confirm(await emailedLoginToken(email));

    await expect(ownedBy(email)).resolves.toStrictEqual([FIRST_GRIMOIRE]);
  });

  test("is made once when two links are confirmed together, and not at the next sign-in", async () => {
    const email = testAddress();
    const first = await emailedLoginToken(email);
    const second = await emailedLoginToken(email);
    await Promise.all([confirm(first), confirm(second)]);
    await confirm(await emailedLoginToken(email));

    await expect(ownedBy(email)).resolves.toStrictEqual([FIRST_GRIMOIRE]);
  });

  test("waits until an invited person signs up from an invitation's link", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    const token = await emailedInvitationToken(owner, first.id, email);

    await expect(ownedBy(email)).resolves.toStrictEqual([]);

    await confirm(token);

    await expect(ownedBy(email)).resolves.toStrictEqual([FIRST_GRIMOIRE]);
  });

  test("is made for an invited person who signs up from a sign-in link", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    await invite(owner, first.id, email);
    await confirm(await emailedLoginToken(email));

    await expect(ownedBy(email)).resolves.toStrictEqual([FIRST_GRIMOIRE]);
  });

  test("isn't added to an existing account that signs in or joins a grimoire", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const { email } = await testUser();
    await confirm(await emailedLoginToken(email));
    await confirm(await emailedInvitationToken(owner, first.id, email));

    await expect(ownedBy(email)).resolves.toStrictEqual([]);
  });
});
