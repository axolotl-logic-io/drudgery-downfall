import { describe, expect, test } from "vitest";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { formOf } from "../../test-database/form-test-kit.ts";
import { doesWriteExpireRead } from "../../test-database/read-cache-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";
import { twoUsers } from "../../test-database/two-users-test-kit.ts";

const LINE_SEPARATOR = "\u2028";
const NEXT_LINE = "\u0085";

const UNAVAILABLE: FormState = {
  kind: "invalid",
  message: GRIMOIRE_COPY.unavailable,
};

describe("renaming a grimoire", () => {
  test("the owner saves a trimmed name", async () => {
    expect.hasAssertions();

    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire();

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(her.id, grimoire.id),
        async () => {
          await expect(
            renameGrimoireAction(
              { kind: "idle" },
              formOf({ grimoireId: grimoire.id, name: "  Fox den  " }),
            ),
          ).resolves.toStrictEqual({ kind: "saved", name: "Fox den" });
        },
      ),
    ).resolves.toBe(true);
    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe("Fox den");
  });

  test.each([
    "",
    "   ",
    `Fox${LINE_SEPARATOR}den`,
    `Fox${NEXT_LINE}den`,
    "x".repeat(GRIMOIRE_NAME_MAX + 1),
  ])("refuses an invalid name %s", async (name) => {
    const { her, herData } = await twoUsers();
    const grimoire = await herData.grimoire();

    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ grimoireId: grimoire.id, name }),
      ),
    ).resolves.toMatchObject({ kind: "invalid" });
    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe(grimoire.name);
  });

  test("former members and outsiders cannot rename a grimoire", async () => {
    const { her, herData, other, otherData } = await twoUsers();
    const grimoire = await herData.grimoire();
    const foreign = await otherData.grimoire();
    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ grimoireId: foreign.id, name: "Stolen" }),
      ),
    ).resolves.toStrictEqual(UNAVAILABLE);
    await signIn(other);
    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ grimoireId: grimoire.id, name: "Changed by former member" }),
      ),
    ).resolves.toStrictEqual(UNAVAILABLE);

    expect((await getGrimoire(her.id, grimoire.id))?.name).toBe(grimoire.name);
    expect((await getGrimoire(other.id, foreign.id))?.name).toBe(foreign.name);
  });
});
