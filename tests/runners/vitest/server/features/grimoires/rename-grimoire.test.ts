import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";

const LINE_SEPARATOR = "\u2028";
const NEXT_LINE = "\u0085";

const UNAVAILABLE: ActionResult = {
  kind: "problem",
  text: GRIMOIRE_COPY.unavailable,
};

describe("renaming a grimoire", () => {
  test("the owner saves a trimmed name", async () => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire();

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(her.id, grimoire.id),
        async () => {
          await expect(
            renameGrimoireAction(
              formOf({ grimoireId: grimoire.id, name: "  Fox den  " }),
            ),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe("Fox den");
  });

  test.for([
    "",
    "   ",
    `Fox${LINE_SEPARATOR}den`,
    `Fox${NEXT_LINE}den`,
    "x".repeat(GRIMOIRE_NAME_MAX + 1),
  ])("refuses an invalid name %s", async (name) => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire();

    await expect(
      renameGrimoireAction(formOf({ grimoireId: grimoire.id, name })),
    ).resolves.toMatchObject({ kind: "problem" });
    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe(grimoire.name);
  });

  test("a member removed while their rename waits changes nothing", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");

    await expect(
      writeOnceRemoved(member.id, grimoire.id, () =>
        renameGrimoire(
          member.id,
          grimoire.id,
          GRIMOIRE_NAME.parse("Owl roost"),
        ),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    expect((await getGrimoire(owner.id, grimoire.id))?.name).toBe("Fox den");
  });

  test("neither of two users can rename the other's grimoire", async () => {
    const { her, herData, other, otherData } = await twoUsers();
    const grimoire = await herData.grimoire();
    const foreign = await otherData.grimoire();
    await expect(
      renameGrimoireAction(formOf({ grimoireId: foreign.id, name: "Stolen" })),
    ).resolves.toStrictEqual(UNAVAILABLE);
    await signIn(other);
    await expect(
      renameGrimoireAction(
        formOf({ grimoireId: grimoire.id, name: "Stolen too" }),
      ),
    ).resolves.toStrictEqual(UNAVAILABLE);

    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe(grimoire.name);
    expect((await getGrimoire(other.id, foreign.id))?.name).toBe(foreign.name);
  });
});
