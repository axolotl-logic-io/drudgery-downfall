import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { readEssayTools } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import { WORDS_PER_EXPERIENCE } from "@/data/features/experience/experience.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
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

// A Troglodyte takes two damage for each hundred words gained.
const WORDS_PER_DAMAGE = 50;

// The words of each save, and the essay's high after some of them.
const WORDS = {
  yesterday: 130,
  first: 50,
  second: 60,
  third: 89,
  member: 30,
  cut: 9,
  longer: 180,
  splitOff: 90,
  last: 75,
} as const;
const HIGHS = {
  restored: 110,
  third: 199,
  member: 229,
  longer: 320,
  split: 330,
} as const;
const OWNER_EVENTS = 3;

interface WordSave {
  readonly gain: number;
  readonly experience: number;
}

// Each save that hit the user's monster: the words it gained, by its damage,
// and the experience of the Writing events it earned.
async function wordSaves(user: UserId): Promise<WordSave[]> {
  // The saves have the server's time, so the replay goes to that too.
  const { entries } = await replayFrom(getDb(), user, {
    clock: databaseInstant(new Date()),
  });
  return entries.flatMap((entry) => {
    if (entry.kind !== "word-save") {
      return [];
    }
    const damage = entry.hits.reduce((sum, hit) => sum + hit.damage, 0);
    return [{ gain: damage * WORDS_PER_DAMAGE, experience: entry.experience }];
  });
}

// The save of a gain above the essay's high, with an event for each hundred
// words that it passed.
function gained(high: number, gain: number): WordSave {
  return {
    gain,
    experience:
      Math.floor((high + gain) / WORDS_PER_EXPERIENCE) -
      Math.floor(high / WORDS_PER_EXPERIENCE),
  };
}

function prose(count: number): string {
  return "river ".repeat(count).trim();
}

describe("essay words", () => {
  test("saves change the essay's word count, its total for each day and each writer's experience", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Delta history");
    const outsider = await testUser();
    const now = new Date();
    const address = await testEssay(owner.id, grimoire.id, "Rivers Remembered");
    const today = localDate(now, "UTC");
    const midnight = startOfDate(today, "UTC");
    const yesterday = new Date(midnight.getTime() - 1);

    await changeOutline(owner.id, address, {
      place: { kind: "end" },
      kind: "add",
      node: { kind: "section", name: "A hundred words" },
    });
    const first = savedParagraph(
      await saveParagraph(
        owner.id,
        address,
        { place: { kind: "end" }, text: prose(FIRST_SAVE) },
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

    await expect(readTools()).resolves.toMatchObject({ count: 200, today });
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
              { place: { kind: "end" }, text: prose(MEMBER_SAVE) },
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
            { place: { kind: "end" }, text: prose(CONCURRENT_SAVE) },
            midnight,
          ),
          saveParagraph(
            member.id,
            address,
            { place: { kind: "end" }, text: prose(CONCURRENT_SAVE) },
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

    expect(tools).toMatchObject({ count: 470, paragraphCount: 5 });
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

  test("each save earns the hundreds that its own words pass above the day's high", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("High water");
    const address = await testEssay(owner.id, grimoire.id, "Flood marks");
    const now = new Date();
    const yesterday = new Date(now.getTime() - MS_PER_DAY);
    await seedFight(owner, TROGLODYTE.id, new Date(yesterday.getTime() - 1));
    await seedFight(member, TROGLODYTE.id, new Date(yesterday.getTime() - 1));
    async function save(
      words: number,
      { user = owner.id, at = new Date() } = {},
    ): Promise<ReturnType<typeof savedParagraph>> {
      return savedParagraph(
        await saveParagraph(
          user,
          address,
          { place: { kind: "end" }, text: prose(words) },
          at,
        ),
      );
    }
    async function rewrite(
      { id, version }: ReturnType<typeof savedParagraph>,
      text: string,
    ): Promise<ReturnType<typeof savedParagraph>> {
      return savedParagraph(
        await saveParagraph(owner.id, address, { id, version, text }),
      );
    }

    // Yesterday's words leave today's high at 0.
    await save(WORDS.yesterday, { at: yesterday });
    const first = await save(WORDS.first);
    const removed = await changeOutline(owner.id, address, {
      kind: "remove",
      id: first.id,
    });
    await save(WORDS.second);
    requireTestCondition(
      removed.kind === "saved" && removed.undo !== undefined,
      "The paragraph was not removed",
    );
    await changeOutline(owner.id, address, { kind: "undo", ...removed.undo });
    const third = await save(WORDS.third);
    await save(WORDS.member, { user: member.id });
    const cut = await rewrite(third, prose(WORDS.cut));
    const longer = await rewrite(cut, prose(WORDS.longer));
    // The split's first row takes the total to 410 before its second row ends
    // the save.
    await rewrite(longer, `${prose(SPLIT_PART)}\n\n${prose(WORDS.splitOff)}`);
    await save(WORDS.last);

    await expect(wordSaves(owner.id)).resolves.toStrictEqual([
      gained(0, WORDS.yesterday),
      gained(0, WORDS.first),
      gained(WORDS.first, 10),
      gained(HIGHS.restored, WORDS.third),
      gained(HIGHS.member, HIGHS.longer - HIGHS.member),
      gained(HIGHS.longer, 10),
      gained(HIGHS.split, WORDS.last),
    ]);
    await expect(wordSaves(member.id)).resolves.toStrictEqual([
      gained(HIGHS.third, WORDS.member),
    ]);
    expect((await readExperience(owner.id)).counts.writing).toBe(OWNER_EVENTS);
    expect((await readExperience(member.id)).counts.writing).toBe(1);
  });
});
