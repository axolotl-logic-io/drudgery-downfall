import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { sampleZoteroReferenceId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { CitationReference } from "@/domain/features/essays/citation.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { essayWithReferences } from "./citation-test-kit.ts";

// The citation as a row that cites reference from paragraph nodeId.
function citationRow(
  reference: CitationReference,
  nodeId: NodeId,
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
        place: { kind: "end" },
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

  test("a save that picks a reference the grimoire doesn't have changes nothing", async () => {
    const { owner, address } = await essayWithReferences();
    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, {
        place: { kind: "end" },
        text: "Water rose.",
      }),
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
            referenceId: sampleZoteroReferenceId(),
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

  test("a save drops the markers that have no citation, and a paragraph that held nothing else", async () => {
    const { owner, address } = await essayWithReferences();
    const lost = citationMarker(crypto.randomUUID());
    const result = await saveParagraph(owner.id, address, {
      place: { kind: "end" },
      text: `Water rose. ${lost}\n\n${lost}\n\nRoads flooded.`,
    });
    const { nodes } = await readEssayOutline(owner.id, address);

    expect(savedParagraph(result).text).toBe("Water rose.");
    expect(nodes).toMatchObject([
      { content: "Water rose." },
      { content: "Roads flooded." },
    ]);
  });
});
