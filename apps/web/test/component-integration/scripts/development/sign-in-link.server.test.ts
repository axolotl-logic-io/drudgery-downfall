// The development command's sign-in links, against the test database: the
// site reads each link as one for its account. A new address gets an invited
// account, so the link asks for a name, and an existing account keeps its
// state.
import { describe, expect, test } from "vitest";
import { readSignInLink } from "@/server/db/features/accounts/sign-in-link-reads.ts";
import { findUserByEmail } from "@/server/db/features/accounts/users-reads.ts";
import { listGrimoires } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { readDatabaseUrl } from "@/server/infrastructure/env.ts";
import { createSignInLink } from "../../../../scripts/development/sign-in-link.ts";
import { requireTestCondition } from "../../../support/test-condition.ts";
import {
  testAddress,
  testUser,
} from "../../../support/test-database/user-test-kit.ts";

const ORIGIN = "http://localhost:3000";

function tokenOf(link: URL): string {
  return link.searchParams.get("token") ?? "";
}

describe("sign in link", () => {
  test("a new address gets an invited account, which its link signs in to finish sign-up", async () => {
    const address = testAddress();
    const link = await createSignInLink(readDatabaseUrl(), ORIGIN, address);

    expect(link.origin).toBe(ORIGIN);

    const account = await findUserByEmail(address);

    requireTestCondition(
      account !== undefined,
      "The invited account was saved",
    );

    expect(account.accountState).toBe("invited");
    await expect(listGrimoires(account.id)).resolves.toStrictEqual([]);
    await expect(
      readSignInLink(tokenOf(link), new Date()),
    ).resolves.toStrictEqual({ needsName: true });
  });

  test("an existing account keeps its state, and its link signs it in", async () => {
    const user = await testUser();
    const link = await createSignInLink(readDatabaseUrl(), ORIGIN, user.email);

    await expect(
      readSignInLink(tokenOf(link), new Date()),
    ).resolves.toStrictEqual({ needsName: false });
  });
});
