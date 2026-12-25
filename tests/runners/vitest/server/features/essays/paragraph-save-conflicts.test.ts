import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const INITIAL_WORDS = 3;
const NEWER_WORDS = 4;
const FINAL_WORDS = 6;

describe("paragraph save conflicts", () => {
  test("saving over a newer version is a conflict that gives the newer text, and saving again replaces it", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const outsider = await testUser();
    const address = await testEssay(owner.id, grimoire.id, "Floods and memory");

    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, {
        place: { kind: "end" },
        text: "The river rose.",
      }),
    );
    function read(): ReturnType<typeof readParagraphEditor> {
      return readParagraphEditor(member.id, address, { id });
    }

    expect((await read())?.current).toMatchObject({
      version,
      text: "The river rose.",
    });
    await expect(
      readParagraphEditor(outsider.id, address, { id }),
    ).resolves.toBeUndefined();
    await expect(
      saveParagraph(outsider.id, address, {
        id,
        version,
        text: "A stranger's changes.",
      }),
    ).resolves.toStrictEqual({ kind: "missing" });

    const at = new Date();

    await expect(
      doesWriteExpireRead(read, async () => {
        const first = await saveParagraph(
          owner.id,
          address,
          { id, version, text: "The river rose overnight." },
          at,
        );

        expect(first.kind).toBe("saved");
      }),
    ).resolves.toBe(true);

    const second = await saveParagraph(member.id, address, {
      id,
      version,
      text: "The water came past the levees.",
    });
    requireTestCondition(
      second.kind === "conflict",
      "The stale save was accepted",
    );

    expect(second.savedBy).toBeNull();
    expect(JSON.stringify(second)).not.toContain(owner.email);
    expect(second.savedAt).toStrictEqual(at);
    expect(second.latest?.text).toBe("The river rose overnight.");
    expect((await read())?.current).toStrictEqual(second.latest);

    const overwrite = await saveParagraph(member.id, address, {
      id,
      version: second.version,
      text: "The water came past the levees.",
    });

    expect(overwrite.kind).toBe("saved");
    expect((await read())?.current?.text).toBe(
      "The water came past the levees.",
    );

    const ledger = await getDb()
      .select()
      .from(essayWordChanges)
      .where(eq(essayWordChanges.essayId, address.essayId))
      .orderBy(essayWordChanges.id);

    expect(
      ledger.map(({ wordsBefore, wordsAfter }) => [wordsBefore, wordsAfter]),
    ).toStrictEqual([
      [0, INITIAL_WORDS],
      [INITIAL_WORDS, NEWER_WORDS],
      [NEWER_WORDS, FINAL_WORDS],
    ]);
    expect((await readEssayOutline(owner.id, address)).lastEdited).toBe(id);
    expect((await readEssayOutline(member.id, address)).lastEdited).toBe(id);
  });

  test("a conflict shows the name of the writer who saved", async () => {
    const writer = await testUser();
    await getDb()
      .update(users)
      .set({ name: "River Writer" })
      .where(eq(users.id, writer.id));
    const grimoire = await testData(writer).grimoire();
    const address = await testEssay(writer.id, grimoire.id, "River records");
    const { id, version } = savedParagraph(
      await saveParagraph(writer.id, address, {
        place: { kind: "end" },
        text: "Earlier draft.",
      }),
    );
    savedParagraph(
      await saveParagraph(writer.id, address, {
        id,
        version,
        text: "New draft.",
      }),
    );

    await expect(
      saveParagraph(writer.id, address, { id, version, text: "Stale edit." }),
    ).resolves.toMatchObject({ kind: "conflict", savedBy: "River Writer" });
  });
});
