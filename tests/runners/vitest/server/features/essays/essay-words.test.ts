import { and, asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { countOf, goldOf } from "#tests/runners/vitest/server/shared/activity-test-kit.ts";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayTools } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { WORDS_PER_GOLD_DROP, WRITING_GOLD_DROP } from "@/data/features/potions/potions.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishWords } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { addDays, localDate, startOfDate } from "@/shared/local-date.ts";
import { storedCitation } from "./citation-test-kit.ts";

const FIRST_SAVE = 240;
const AFTER_CUT = 200;
const MEMBER_SAVE = 140;
const MEMBER_CUT = 40;
const CONCURRENT_SAVE = 65;
const SPLIT_PART = 100;
const FINAL_DAY_TOTAL = 230;
const TOTAL_EVENTS = 4;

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
  /** How many times the save earned gold. */
  readonly drops: number;
}

async function wordSaves(user: UserId): Promise<WordSave[]> {
  const { entries } = await replayFrom(getDb(), user, {
    clock: databaseInstant(new Date()),
  });
  const saves = entries.filter(({ kind }) => kind === "word-save");
  const hits = await getDb()
    .select({ gain: skirmishWords.words, at: skirmishWords.at })
    .from(skirmishWords)
    .where(eq(skirmishWords.userId, user))
    .orderBy(asc(skirmishWords.at));
  requireTestCondition(hits.length === saves.length, "Some saves that count are not hits");
  const earned = await getDb()
    .select({ gainedAt: events.gainedAt })
    .from(events)
    .where(and(eq(events.userId, user), eq(events.event, "writing")));
  return hits.map(({ gain, at }) => ({
    gain,
    drops: earned.filter(({ gainedAt }) => gainedAt.getTime() === at.getTime()).length,
  }));
}

function gained(high: number, gain: number): WordSave {
  return {
    gain,
    drops: Math.floor((high + gain) / WORDS_PER_GOLD_DROP) - Math.floor(high / WORDS_PER_GOLD_DROP),
  };
}

function prose(count: number): string {
  return "river ".repeat(count).trim();
}

describe("essay words", () => {
  test("saves change the essay's word count, its total for each day and what each writer earned", async () => {
    const { owner, member, goal } = await sharedGoal("Delta history");
    const outsider = await testUser();
    const now = new Date();
    const address = await testEssay(owner.id, goal.id, "Rivers Remembered");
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
    const citation = await storedCitation(first.id);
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

    expect(cut.citations).toMatchObject([{ id: citation, text: "Lee" }]);

    function readTools(): ReturnType<typeof readEssayTools> {
      return readEssayTools(member.id, address);
    }

    await expect(readTools()).resolves.toMatchObject({ count: 200, today });
    expect((await readTools())?.days.at(-1)).toStrictEqual({
      date: today,
      total: AFTER_CUT - FIRST_SAVE,
    });
    expect(await countOf(owner.id, "writing")).toBe(2);
    await expect(readEssayTools(outsider.id, address)).resolves.toBeUndefined();

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(member.id),
        async () => {
          const second = savedParagraph(
            await saveParagraph(
              member.id,
              address,
              { place: { kind: "end" }, text: prose(MEMBER_SAVE) },
              midnight,
            ),
          );

          expect(await countOf(member.id, "writing")).toBe(1);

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

          expect(await countOf(member.id, "writing")).toBe(1);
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

        expect(results.map(({ kind }) => kind)).toStrictEqual(["saved", "saved"]);
      }),
    ).resolves.toBe(true);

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

    const gold = [...(await goldOf(owner.id, "writing")), ...(await goldOf(member.id, "writing"))];

    expect(gold).toHaveLength(TOTAL_EVENTS);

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
    const { owner, member, goal } = await sharedGoal("High water");
    const address = await testEssay(owner.id, goal.id, "Flood marks");
    const now = new Date();
    const yesterday = new Date(now.getTime() - MS_PER_DAY);
    await seedFight(owner, TROGLODYTE.id, new Date(yesterday.getTime() - 1));
    await seedFight(member, TROGLODYTE.id, new Date(yesterday.getTime() - 1));
    async function save(
      words: number,
      { user = owner.id, at = new Date() } = {},
    ): Promise<ReturnType<typeof savedParagraph>> {
      return savedParagraph(
        await saveParagraph(user, address, { place: { kind: "end" }, text: prose(words) }, at),
      );
    }
    async function rewrite(
      { id, version }: ReturnType<typeof savedParagraph>,
      text: string,
    ): Promise<ReturnType<typeof savedParagraph>> {
      return savedParagraph(await saveParagraph(owner.id, address, { id, version, text }));
    }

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
    await expect(wordSaves(member.id)).resolves.toStrictEqual([gained(HIGHS.third, WORDS.member)]);
    expect(await countOf(owner.id, "writing")).toBe(OWNER_EVENTS);
    expect(await countOf(member.id, "writing")).toBe(1);
  });

  test("every hundred words earns a random 1 to 5 gold, and words written again earn none", async () => {
    const { owner, goal } = await sharedGoal("Tide tables");
    const address = await testEssay(owner.id, goal.id, "Springs");
    const hundreds = 15;
    const first = savedParagraph(
      await saveParagraph(owner.id, address, {
        place: { kind: "end" },
        text: prose(hundreds * WORDS_PER_GOLD_DROP),
      }),
    );
    const earned = await goldOf(owner.id, "writing");
    const { least, most } = WRITING_GOLD_DROP;

    expect(earned).toHaveLength(hundreds);
    expect(
      earned.filter((gold) => !Number.isInteger(gold) || gold < least || gold > most),
    ).toStrictEqual([]);
    expect(new Set(earned).size).toBeGreaterThan(1);

    const { gold } = await readActivityNow(owner.id);

    expect(gold).toBe(earned.reduce((sum, amount) => sum + amount, 0));

    const cut = savedParagraph(
      await saveParagraph(owner.id, address, {
        id: first.id,
        version: first.version,
        text: prose(1),
      }),
    );
    await saveParagraph(owner.id, address, {
      id: first.id,
      version: cut.version,
      text: prose(hundreds * WORDS_PER_GOLD_DROP),
    });

    await expect(goldOf(owner.id, "writing")).resolves.toHaveLength(hundreds);
    await expect(readActivityNow(owner.id)).resolves.toMatchObject({ gold });
  });
});
