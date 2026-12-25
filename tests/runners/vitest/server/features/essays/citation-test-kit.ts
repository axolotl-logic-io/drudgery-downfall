// Essays that can cite Zotero references, and stored citations, for server
// tests.

import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readParagraphEditor } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { CitationReference } from "@/domain/features/essays/citation.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";

// An essay in a grimoire whose Zotero List, the passage passageId, has a book by
// Austen and one by Morrison.
async function essayWithReferences(): Promise<{
  readonly owner: User;
  readonly address: EssayAddress;
  readonly passageId: PassageId;
  readonly austen: CitationReference;
  readonly morrison: CitationReference;
}> {
  const owner = await testUser();
  const { grimoireId, passageId } = await zoteroGrimoire(owner, {
    items: [
      { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
      { bib: bookBib("Morrison, Toni", "Beloved"), citation: "(Morrison)" },
    ],
  });
  const address = await testEssay(owner.id, grimoireId, "River records");
  const editor = await readParagraphEditor(owner.id, address, {
    place: { kind: "end" },
  });
  const references = (editor?.collections ?? []).flatMap((each) => [
    ...each.references,
  ]);
  const austen = references.find(({ defaultText }) => defaultText === "Austen");
  const morrison = references.find(
    ({ defaultText }) => defaultText === "Morrison",
  );
  requireTestCondition(
    austen !== undefined && morrison !== undefined,
    "The references were not imported",
  );
  return { owner, address, passageId, austen, morrison };
}

// Stores a citation in the paragraph nodeId, and answers its id. The
// paragraph's text gets no marker.
async function storedCitation(
  nodeId: NodeId,
  values: Partial<typeof essayCitations.$inferInsert> = {},
): Promise<string> {
  const id = crypto.randomUUID();
  await getDb()
    .insert(essayCitations)
    .values({
      id,
      nodeId,
      worksCited: [{ text: "Floods", italic: true }],
      defaultText: "Lee",
      workKey: "library:lee",
      ...values,
    });
  return id;
}

export { essayWithReferences, storedCitation };
