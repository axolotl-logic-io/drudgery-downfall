import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import type { CitationReference } from "@/domain/essays/citation.ts";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/zotero/zotero.ts";
import { readParagraphEditor } from "@/server/db/features/essays/essay-reads.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { essayCitations, outlineNodes } from "@/server/db/tables/essays.ts";
import { citationMarker } from "@/shared/text/essays/citation-marker.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

// An essay in a quest whose Zotero List has a book by Austen and one by
// Morrison.
async function essayWithReferences(): Promise<{
  readonly owner: User;
  readonly address: EssayAddress;
  readonly austen: CitationReference;
  readonly morrison: CitationReference;
}> {
  const owner = await testUser();
  const { questId } = await zoteroGrimoire(owner, {
    items: [
      { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
      { bib: bookBib("Morrison, Toni", "Beloved"), citation: "(Morrison)" },
    ],
  });
  const address = await testEssay(owner.id, questId, "River records");
  const editor = await readParagraphEditor(owner.id, address, {});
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

// The citation as a row that cites reference from paragraph nodeId.
function citationRow(
  reference: CitationReference,
  nodeId: string,
  ownText: string | null,
): Omit<typeof essayCitations.$inferSelect, "id"> {
  return {
    nodeId,
    referenceId: reference.id,
    referenceHref: reference.href,
    workKey: reference.work,
    worksCited: reference.entry,
    defaultText: reference.defaultText ?? "",
    ownText,
  };
}

describe("a saved paragraph's citations", () => {
  test("a save adds picked references, copies repeated citations and moves split ones", async () => {
    const { owner, address, austen, morrison } = await essayWithReferences();
    const [pickedAusten, pickedMorrison] = [
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];
    const first = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: `Water rose. ${citationMarker(pickedAusten)} ${citationMarker(pickedMorrison)}`,
        citations: [
          { id: pickedAusten, referenceId: austen.id, ownText: null },
          { id: pickedMorrison, referenceId: morrison.id, ownText: "12" },
        ],
      }),
    );
    async function stored(): Promise<
      ReadonlyMap<string, typeof essayCitations.$inferSelect>
    > {
      const rows = await getDb()
        .select({ citation: essayCitations })
        .from(essayCitations)
        .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
        .where(eq(outlineNodes.essayId, address.essayId));
      return new Map(rows.map(({ citation }) => [citation.id, citation]));
    }
    const rows = await stored();
    const citedAusten = first.citations.find(({ text }) => text === "Austen");
    const citedMorrison = first.citations.find(({ text }) => text === "12");
    requireTestCondition(
      citedAusten !== undefined && citedMorrison !== undefined,
      "The picked references were not cited",
    );

    expect(first.text).toBe(
      `Water rose. ${citationMarker(citedAusten.id)} ${citationMarker(citedMorrison.id)}`,
    );
    expect(rows).toStrictEqual(
      new Map([
        [
          citedAusten.id,
          { id: citedAusten.id, ...citationRow(austen, first.id, null) },
        ],
        [
          citedMorrison.id,
          { id: citedMorrison.id, ...citationRow(morrison, first.id, "12") },
        ],
      ]),
    );

    // Morrison's citation stays, Austen's moves with a new text of its own
    // and is repeated, and Morrison is picked again.
    const pickedAgain = crypto.randomUUID();
    const split = await saveParagraph(owner.id, address, {
      id: first.id,
      version: first.version,
      text: `Water rose. ${citationMarker(citedMorrison.id)}\n\nIt fell. ${citationMarker(citedAusten.id)} ${citationMarker(citedAusten.id)} ${citationMarker(pickedAgain)}`,
      citations: [
        { id: citedAusten.id, ownText: "Austen 4" },
        { id: pickedAgain, referenceId: morrison.id, ownText: null },
      ],
    });
    requireTestCondition(
      split.kind === "saved" && split.next !== undefined,
      "The paragraph was not split",
    );

    expect(split.current?.citations).toStrictEqual([citedMorrison]);

    const moved = (
      await readParagraphEditor(owner.id, address, { id: split.next })
    )?.current;
    requireTestCondition(moved !== undefined, "The new part was not found");
    const added = moved.citations.filter(({ id }) => id !== citedAusten.id);
    const copy = added.find(({ text }) => text === "Austen 4");
    const again = added.find(({ text }) => text === "Morrison");
    requireTestCondition(
      copy !== undefined && again !== undefined,
      "The copied or picked citation was not saved",
    );

    expect(moved.text).toBe(
      `It fell. ${citationMarker(citedAusten.id)} ${citationMarker(copy.id)} ${citationMarker(again.id)}`,
    );
    await expect(stored()).resolves.toStrictEqual(
      new Map([
        [
          citedMorrison.id,
          { id: citedMorrison.id, ...citationRow(morrison, first.id, "12") },
        ],
        [
          citedAusten.id,
          { id: citedAusten.id, ...citationRow(austen, moved.id, "Austen 4") },
        ],
        [
          copy.id,
          { id: copy.id, ...citationRow(austen, moved.id, "Austen 4") },
        ],
        [again.id, { id: again.id, ...citationRow(morrison, moved.id, null) }],
      ]),
    );
  });

  test("a save that picks a reference the quest doesn't have changes nothing", async () => {
    const { owner, address } = await essayWithReferences();
    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, { text: "Water rose." }),
    );
    const picked = crypto.randomUUID();

    await expect(
      saveParagraph(owner.id, address, {
        id,
        version,
        text: `It fell. ${citationMarker(picked)}\n\nIt rose again.`,
        citations: [
          {
            id: picked,
            referenceId: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
            ownText: null,
          },
        ],
      }),
    ).resolves.toStrictEqual({ kind: "reference-unavailable" });

    const editor = await readParagraphEditor(owner.id, address, { id });

    expect(editor?.paragraphs).toMatchObject([
      { id, version, text: "Water rose.", citations: [] },
    ]);
  });
});
