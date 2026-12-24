import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { readEssayTools } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";

const FIRST_SAVE = 240;
const AFTER_CUT = 200;
const MEMBER_SAVE = 140;
const MEMBER_CUT = 40;
const CONCURRENT_SAVE = 65;
const SPLIT_PART = 100;
const FINAL_DAY_TOTAL = 230;
const TOTAL_EVENTS = 4;

function prose(count: number): string {
  return "river ".repeat(count).trim();
}

describe("essay words", () => {
  test("saves change the essay's word count, its total for each day and each writer's experience", async () => {
    expect.hasAssertions();

    const { owner, member, grimoire } = await sharedGrimoire("Delta history");
    const outsider = await testUser();
    const now = new Date();
    const address = await testEssay(owner.id, grimoire.id, "Rivers Remembered");
    const today = localDate(now, "UTC");
    const midnight = startOfDate(today, "UTC");
    const yesterday = new Date(midnight.getTime() - 1);

    await changeOutline(
      owner.id,
      address,
      { kind: "add", node: { kind: "section", name: "A hundred words" } },
      yesterday,
    );
    const first = savedParagraph(
      await saveParagraph(
        owner.id,
        address,
        { text: prose(FIRST_SAVE) },
        yesterday,
      ),
    );
    const citation = crypto.randomUUID();
    await getDb()
      .insert(essayCitations)
      .values({
        id: citation,
        nodeId: first.id,
        workKey: "library:barry",
        worksCited: [{ text: "Rising Tide", italic: true }],
        defaultText: "Barry",
      });
    const cut = savedParagraph(
      await saveParagraph(
        owner.id,
        address,
        {
          id: first.id,
          version: first.version,
          text: `${prose(AFTER_CUT)} ${citationMarker(citation)}`,
        },
        midnight,
      ),
    );

    expect(cut.citations).toMatchObject([{ id: citation, text: "Barry" }]);

    function readTools(): ReturnType<typeof readEssayTools> {
      return readEssayTools(member.id, address);
    }

    await expect(readTools()).resolves.toMatchObject({
      count: 200,
      today,
    });
    expect((await readTools())?.days.at(-1)).toStrictEqual({
      date: today,
      total: AFTER_CUT - FIRST_SAVE,
    });
    expect((await readExperience(owner.id)).counts.writing).toBe(2);
    await expect(readEssayTools(outsider.id, address)).resolves.toBeUndefined();

    await expect(
      doesWriteExpireRead(
        () => readExperience(member.id),
        async () => {
          const second = savedParagraph(
            await saveParagraph(
              member.id,
              address,
              { text: prose(MEMBER_SAVE) },
              midnight,
            ),
          );

          expect((await readExperience(member.id)).counts.writing).toBe(1);

          const shorter = savedParagraph(
            await saveParagraph(
              member.id,
              address,
              {
                id: second.id,
                version: second.version,
                text: prose(MEMBER_CUT),
              },
              midnight,
            ),
          );

          expect((await readTools())?.days.at(-1)).toStrictEqual({
            date: today,
            total: AFTER_CUT - FIRST_SAVE + MEMBER_CUT,
          });

          savedParagraph(
            await saveParagraph(
              member.id,
              address,
              {
                id: shorter.id,
                version: shorter.version,
                text: prose(MEMBER_SAVE),
              },
              midnight,
            ),
          );

          expect((await readExperience(member.id)).counts.writing).toBe(1);
        },
      ),
    ).resolves.toBe(true);

    await expect(
      doesWriteExpireRead(readTools, async () => {
        const results = await Promise.all([
          saveParagraph(
            owner.id,
            address,
            { text: prose(CONCURRENT_SAVE) },
            midnight,
          ),
          saveParagraph(
            member.id,
            address,
            { text: prose(CONCURRENT_SAVE) },
            midnight,
          ),
        ]);

        expect(results.map(({ kind }) => kind)).toStrictEqual([
          "saved",
          "saved",
        ]);
      }),
    ).resolves.toBe(true);

    // Splitting leaves a transient extra hundred in the ledger before the
    // original paragraph's row, but its saved word count stays at 470.
    await expect(
      doesWriteExpireRead(readTools, async () => {
        savedParagraph(
          await saveParagraph(
            owner.id,
            address,
            {
              id: cut.id,
              version: cut.version,
              text: `${prose(SPLIT_PART)}\n\n${prose(SPLIT_PART)}`,
            },
            midnight,
          ),
        );
      }),
    ).resolves.toBe(true);

    const writing = await Promise.all([
      readExperience(owner.id),
      readExperience(member.id),
    ]);

    expect(writing.reduce((sum, { counts }) => sum + counts.writing, 0)).toBe(
      TOTAL_EVENTS,
    );

    const tools = await readTools();

    expect(tools).toMatchObject({
      count: 470,
      paragraphCount: 5,
    });
    expect(tools?.days.map(({ total }) => total)).toStrictEqual([
      0,
      0,
      0,
      0,
      0,
      FIRST_SAVE,
      FINAL_DAY_TOTAL,
    ]);
    expect(tools?.days.at(-2)?.date).toBe(addDays(today, -1));
  });
});
