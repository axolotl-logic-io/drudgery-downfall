// What a quest's Overview and folio read of all its lists at once.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { readPassageSummaries } from "@/server/db/features/grimoires/passage-summary-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { buryZoteroReference } from "@/server/db/features/zotero/zotero-reference-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "../essays/essay-test-kit.ts";

async function addItem(
  owner: User,
  questId: GrimoireId,
  listId: PassageId,
  text: string,
): Promise<void> {
  await writePassageContents(owner.id, questId, listId, { kind: "add", text });
}

async function addParagraph(
  owner: User,
  essay: EssayAddress,
  content: string,
): Promise<void> {
  savedParagraph(await saveParagraph(owner.id, essay, { text: content }));
}

describe("a quest's list summaries", () => {
  test("hold what each list of every kind holds, empty lists included", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const zotero = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Brontë, Anne", "Agnes Grey") },
      ],
    });
    const { questId } = zotero;
    const counts = await savePassage(owner.id, questId, {
      name: "Counts",
      type: "tally",
    });
    requireTestCondition(
      typeof counts === "object" && "id" in counts,
      "The tally list was not saved",
    );
    const drafted = await testEssay(owner.id, questId, "River towns");
    await testEssay(owner.id, questId, "Not started");
    await addParagraph(owner, drafted, "Water rose a foot.");
    await addParagraph(owner, drafted, "It fell by morning.");
    const [tasks] = (await readPassageSummaries(owner.id, questId)).passages;
    requireTestCondition(tasks !== undefined, "The quest has no Tasks list");
    await addItem(owner, questId, tasks.list.id, "Find a map");
    await addItem(owner, questId, counts.id, "Words written");
    await addItem(owner, questId, tasks.list.id, "Call Ana");
    await addItem(owner, questId, tasks.list.id, "Return the books");
    const [reference] = (await zoteroPassageOf(owner, zotero)).references;
    requireTestCondition(reference !== undefined, "No reference was imported");
    await buryZoteroReference(
      owner.id,
      { questId, listId: zotero.listId, referenceId: reference.id },
      true,
    );

    const { passages, tallies } = await readPassageSummaries(owner.id, questId);

    expect(
      passages.map(({ list, contents, essay, zotero: references }) => ({
        name: list.name,
        items: contents.map(({ text }) => text),
        words: essay?.words,
        buried: references?.map(({ buried }) => buried),
      })),
    ).toStrictEqual([
      {
        name: "Tasks",
        items: ["Find a map", "Call Ana", "Return the books"],
        words: undefined,
        buried: undefined,
      },
      { name: "Ideas", items: [], words: undefined, buried: undefined },
      { name: "Reading", items: [], words: undefined, buried: [true, false] },
      {
        name: "Counts",
        items: ["Words written"],
        words: undefined,
        buried: undefined,
      },
      { name: "River towns", items: [], words: 8, buried: undefined },
      { name: "Not started", items: [], words: 0, buried: undefined },
    ]);
    expect(tallies?.tallies.map(({ text }) => text)).toStrictEqual([
      "Words written",
    ]);
    await expect(
      readPassageSummaries(outsider.id, questId),
    ).resolves.toStrictEqual({ passages: [], pins: [], tallies: undefined });
  });
});
