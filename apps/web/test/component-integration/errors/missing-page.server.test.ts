// Opening a missing grimoire leaves the user's grimoires intact.

import { describe, expect, test } from "vitest";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { isGrimoirePageNotFound } from "../grimoires/missing-grimoire-test-kit.tsx";
import { signIn } from "../test-database/session-test-kit.ts";

describe("missing pages", () => {
  test("an unknown grimoire's page can't be found, and the user keeps their grimoires", async () => {
    const user = await testUser();
    const grimoire = await testData(user).grimoire();
    await signIn(user);

    await expect(isGrimoirePageNotFound(crypto.randomUUID())).resolves.toBe(
      true,
    );

    await expect(listGrimoires(user.id)).resolves.toStrictEqual([grimoire]);
  });
});
