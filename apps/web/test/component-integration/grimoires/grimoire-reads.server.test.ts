// Grimoire reads against the test database: her grimoire is found by its id in
// any case, and another user's reads as not found.

import { describe, expect, test } from "vitest";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("grimoire reads, in the test database", () => {
  test("her grimoire is found by its id in capitals", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire("Low-poly fox");

    await expect(
      getGrimoire(her.id, grimoire.id.toUpperCase()),
    ).resolves.toStrictEqual(grimoire);
  });

  test("another user's grimoire reads as not found", async () => {
    const { her, otherData } = await twoUsers();
    const theirs = await otherData.grimoire("Low-poly fox");

    await expect(getGrimoire(her.id, theirs.id)).resolves.toBeUndefined();
  });
});
