// What a grimoire's Overview and folio read of all its passages at once.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { editZoteroReference } from "@/server/features/zotero/zotero-reference-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { savedPassage } from "../../support/test-database/data-test-kit.ts";
import {
  readPassageSummaries,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "../essays/essay-test-kit.ts";

async function addTask(
  owner: User,
  grimoireId: GrimoireId,
  passageId: PassageId,
  text: string,
): Promise<void> {
  await writePassageContents(owner.id, grimoireId, passageId, {
    kind: "add",
    text,
  });
}

async function addParagraph(
  owner: User,
  essay: EssayAddress,
  content: string,
): Promise<void> {
  savedParagraph(await saveParagraph(owner.id, essay, { text: content }));
}

describe("a grimoire's passage summaries", () => {
  test("hold what each passage of every kind holds, empty passages included", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const zotero = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Brontë, Anne", "Agnes Grey") },
      ],
    });
    const { grimoireId } = zotero;
    const counts = await savedPassage(owner.id, grimoireId, {
      name: "Counts",
      type: "tally",
    });
    const drafted = await testEssay(owner.id, grimoireId, "River towns");
    await testEssay(owner.id, grimoireId, "Not started");
    await addParagraph(owner, drafted, "Water rose a foot.");
    await addParagraph(owner, drafted, "It fell by morning.");
    const { tasks } = await startingPassages(owner.id, grimoireId);
    await addTask(owner, grimoireId, tasks.id, "Find a map");
    await addTask(owner, grimoireId, counts.id, "Words written");
    await addTask(owner, grimoireId, tasks.id, "Call Ana");
    await addTask(owner, grimoireId, tasks.id, "Return the books");
    const [reference] = (await zoteroPassageOf(owner, zotero)).references;
    requireTestCondition(reference !== undefined, "No reference was imported");
    await editZoteroReference(
      owner.id,
      { grimoireId, passageId: zotero.passageId, referenceId: reference.id },
      { buried: true },
    );

    const folio = await readPassageSummaries(owner.id, grimoireId);

    expect(
      folio?.passages.map(
        ({ passage, contents, essay, zotero: references }) => ({
          name: passage.name,
          tasks: contents.map(({ text }) => text),
          words: essay?.words,
          buried: references?.map(({ buried }) => buried),
        }),
      ),
    ).toStrictEqual([
      {
        name: "Tasks",
        tasks: ["Find a map", "Call Ana", "Return the books"],
        words: undefined,
        buried: undefined,
      },
      { name: "Ideas", tasks: [], words: undefined, buried: undefined },
      { name: "Reading", tasks: [], words: undefined, buried: [true, false] },
      {
        name: "Counts",
        tasks: ["Words written"],
        words: undefined,
        buried: undefined,
      },
      { name: "River towns", tasks: [], words: 8, buried: undefined },
      { name: "Not started", tasks: [], words: 0, buried: undefined },
    ]);
    expect(folio?.tallies?.tallies.map(({ text }) => text)).toStrictEqual([
      "Words written",
    ]);
    await expect(
      readPassageSummaries(outsider.id, grimoireId),
    ).resolves.toBeUndefined();
  });
});
