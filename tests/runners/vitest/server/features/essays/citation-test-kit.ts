// Essays that can cite Zotero references, for server tests.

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

// An essay in a grimoire whose Zotero List has a book by Austen and one by
// Morrison.
async function essayWithReferences(): Promise<{
  readonly owner: User;
  readonly address: EssayAddress;
  readonly austen: CitationReference;
  readonly morrison: CitationReference;
}> {
  const owner = await testUser();
  const { grimoireId } = await zoteroGrimoire(owner, {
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
  return { owner, address, austen, morrison };
}

export { essayWithReferences };
