import { describe, expect, test } from "vitest";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { formOf } from "../../test-database/form-test-kit.ts";
import { expectNotFound } from "../../test-database/navigation-test-kit.ts";
import { doesWriteExpireRead } from "../../test-database/read-cache-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";
import { twoUsers } from "../../test-database/two-users-test-kit.ts";

const LINE_SEPARATOR = "\u2028";
const NEXT_LINE = "\u0085";

describe("use_case_rename_grimoire", () => {
  test("the owner saves a trimmed name", async () => {
    expect.hasAssertions();

    const { her, herData } = await twoUsers();
    const quest = await herData.quest();

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(her.id, quest.id),
        async () => {
          await expect(
            renameGrimoireAction(
              { kind: "idle" },
              formOf({ questId: quest.id, name: "  Fox den  " }),
            ),
          ).resolves.toStrictEqual({ kind: "saved", name: "Fox den" });
        },
      ),
    ).resolves.toBe(true);
    expect((await getGrimoire(her.id, quest.id))?.name).toBe("Fox den");
  });

  test.each([
    "",
    "   ",
    `Fox${LINE_SEPARATOR}den`,
    `Fox${NEXT_LINE}den`,
    "x".repeat(GRIMOIRE_NAME_MAX_LENGTH + 1),
  ])("refuses an invalid name %s", async (name) => {
    const { her, herData } = await twoUsers();
    const quest = await herData.quest();

    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ questId: quest.id, name }),
      ),
    ).resolves.toMatchObject({ kind: "invalid" });
    expect((await getGrimoire(her.id, quest.id))?.name).toBe(quest.name);
  });

  test("former members and outsiders cannot rename a quest", async () => {
    const { her, herData, other, otherData } = await twoUsers();
    const quest = await herData.quest();
    const foreign = await otherData.quest();
    await expectNotFound(() =>
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ questId: foreign.id, name: "Stolen" }),
      ),
    );
    await signIn(other);
    await expectNotFound(() =>
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ questId: quest.id, name: "Changed by former member" }),
      ),
    );

    expect((await getGrimoire(her.id, quest.id))?.name).toBe(quest.name);
    expect((await getGrimoire(other.id, foreign.id))?.name).toBe(foreign.name);
  });
});
