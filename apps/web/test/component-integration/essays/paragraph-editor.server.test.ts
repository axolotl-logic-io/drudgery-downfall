import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

const INITIAL_WORDS = 3;
const NEWER_WORDS = 4;
const FINAL_WORDS = 6;

describe("paragraph editor", () => {
  test("use_case_save_paragraph_conflict", async () => {
    expect.hasAssertions();

    const [owner, member, outsider] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    const quest = await testData(owner).quest();
    await addMember(owner, quest.id, member);
    const address = await testEssay(owner.id, quest.id, "Floods and memory");

    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, {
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
    ).resolves.toStrictEqual({ kind: "unavailable" });

    const at = await testDatabaseTime();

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
    const quest = await testData(writer).quest();
    const address = await testEssay(writer.id, quest.id, "River records");
    const { id, version } = savedParagraph(
      await saveParagraph(writer.id, address, { text: "Earlier draft." }),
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
