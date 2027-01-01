import { and, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  connectZotero,
  importPassage,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { addEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { changeEssay } from "@/server/features/essays/essay-settings-writes.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import type { SampleEssay, SampleReading } from "./sample-goal.ts";
import { pastDays, pastMoment, possibleAge, type SampleClock } from "./sample-history.ts";

const WRITING_HOUR = 10;
const READING_HOUR = 15;
const LONGEST_ESSAY_DAYS = 90;
// Writing counts for every 100 words in a day, and one paragraph is shorter.
const PARAGRAPHS_EACH_DAY = 2;

/** Writes two paragraphs on each writing day, the last of them recently. */
async function fillSampleEssay(
  clock: SampleClock,
  owner: User,
  goalId: GoalId,
  { name, days, wordGoal, pace, notes, sections }: SampleEssay,
): Promise<PassageId> {
  const address = await testEssay(owner.id, goalId, name, days);
  await changeEssay(owner.id, address, { name, wordGoal });
  const count = sections.reduce((sum, { paragraphs }) => sum + paragraphs.length, 0);
  const moments = pastDays(clock, {
    days: days.length === 0 ? EVERY_DAY : days,
    phases: [{ from: LONGEST_ESSAY_DAYS, perDay: pace }],
  })
    .slice(-Math.ceil(count / PARAGRAPHS_EACH_DAY))
    .flatMap(({ age }) =>
      Array.from({ length: PARAGRAPHS_EACH_DAY }, (_, turn) =>
        pastMoment(clock, age, { hour: WRITING_HOUR, turn }),
      ),
    )
    .values();
  await Array.fromAsync(sections, async ({ name: section, paragraphs }) => {
    await changeOutline(owner.id, address, {
      kind: "add",
      node: { kind: "section", name: section },
      place: { kind: "end" },
    });
    const [node] = await getDb()
      .select({ id: outlineNodes.id })
      .from(outlineNodes)
      .where(and(eq(outlineNodes.essayId, address.essayId), eq(outlineNodes.name, section)));
    requireTestCondition(node !== undefined, "The section was not saved");
    await Array.fromAsync(paragraphs, async (text) => {
      const at = moments.next().value;
      requireTestCondition(at !== undefined, "The paragraph has no writing day");
      const saved = await saveParagraph(
        owner.id,
        address,
        { place: { kind: "inside", id: node.id }, text },
        at,
      );
      requireTestCondition(saved.kind === "saved", "The paragraph was not saved");
    });
  });
  await Array.fromAsync(notes, (note) => addEssayNote(owner.id, address, note));
  return address.essayId;
}

async function addZoteroBooks(
  username: string,
  { collection, books }: Pick<SampleReading, "collection" | "books">,
): Promise<{ readonly collectionKey: string; readonly itemKeys: readonly string[] }> {
  const collectionKey = await steerZotero(username, { kind: "add-collection", name: collection });
  const itemKeys = await Array.fromAsync(books, ({ author, title }) =>
    steerZotero(username, {
      kind: "add-item",
      item: {
        bib: bookBib(author, title),
        citation: `(${author.split(",")[0]})`,
        collections: [collectionKey],
      },
    }),
  );
  return { collectionKey, itemKeys };
}

/** Imports a list from the fake Zotero, with some of its books marked as read. */
async function fillSampleReading(
  clock: SampleClock,
  owner: User,
  goalId: GoalId,
  { collection, days, books }: SampleReading,
): Promise<PassageId> {
  const username = zoteroUsername();
  await connectZotero(owner, username);
  const { collectionKey, itemKeys } = await addZoteroBooks(username, { collection, books });
  const passageId = await importPassage(owner.id, goalId, { collectionKey, checkable: true, days });
  await Array.fromAsync(books.entries(), async ([place, { read }]) => {
    const itemKey = itemKeys[place];
    if (read !== undefined && itemKey !== undefined) {
      const age = possibleAge(clock, days, read);
      await getDb()
        .update(zoteroReferences)
        .set({ checked: true, checkedAt: pastMoment(clock, age, { hour: READING_HOUR }) })
        .where(
          and(eq(zoteroReferences.passageId, passageId), eq(zoteroReferences.itemKey, itemKey)),
        );
    }
  });
  return passageId;
}

export { fillSampleEssay, fillSampleReading };
