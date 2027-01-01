import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { savedParagraph, sharedEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations, outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { storedCitation } from "./citation-test-kit.ts";

describe("a paragraph's stored citations", () => {
  test("a save changes their text, copies repeated ones and moves split ones", async () => {
    const { owner, address, first } = await sharedEssay("Water rose.");
    const austen = await storedCitation(first.id, { defaultText: "Austen", workKey: "austen" });
    const morrison = await storedCitation(first.id, {
      defaultText: "Morrison",
      ownText: "12",
      workKey: "morrison",
    });
    const cited = savedParagraph(
      await saveParagraph(owner.id, address, {
        id: first.id,
        version: first.version,
        text: `Water rose. ${citationMarker(austen)} ${citationMarker(morrison)}`,
      }),
    );

    expect(cited.citations.map(({ text }) => text)).toStrictEqual(["Austen", "12"]);

    const split = await saveParagraph(owner.id, address, {
      id: cited.id,
      version: cited.version,
      text: `Water rose. ${citationMarker(morrison)}\n\nIt fell. ${citationMarker(austen)} ${citationMarker(austen)}`,
      citations: [{ id: austen, ownText: "Austen 4" }],
    });
    requireTestCondition(
      split.kind === "saved" && split.next !== undefined,
      "The paragraph was not split",
    );
    const moved = (await readParagraphEditor(owner.id, address, { id: split.next }))?.current;
    const copy = moved?.citations.find(({ id }) => id !== austen);
    requireTestCondition(moved !== undefined && copy !== undefined, "The citation was not copied");
    const stored = await getDb()
      .select({
        id: essayCitations.id,
        nodeId: essayCitations.nodeId,
        workKey: essayCitations.workKey,
        ownText: essayCitations.ownText,
      })
      .from(essayCitations)
      .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
      .where(eq(outlineNodes.essayId, address.essayId));

    expect(moved.text).toBe(`It fell. ${citationMarker(austen)} ${citationMarker(copy.id)}`);
    expect(new Map(stored.map((row) => [row.id, row]))).toStrictEqual(
      new Map([
        [morrison, { id: morrison, nodeId: first.id, workKey: "morrison", ownText: "12" }],
        [austen, { id: austen, nodeId: moved.id, workKey: "austen", ownText: "Austen 4" }],
        [copy.id, { id: copy.id, nodeId: moved.id, workKey: "austen", ownText: "Austen 4" }],
      ]),
    );
  });

  test("a save drops the markers that have no citation, and a paragraph that held nothing else", async () => {
    const { owner, address, first } = await sharedEssay("Water rose.");
    const lost = citationMarker(crypto.randomUUID());
    const result = await saveParagraph(owner.id, address, {
      id: first.id,
      version: first.version,
      text: `Water rose. ${lost}\n\n${lost}\n\nRoads flooded.`,
    });
    const { nodes } = await readEssayOutline(owner.id, address);

    expect(savedParagraph(result).text).toBe("Water rose.");
    expect(nodes).toMatchObject([{ content: "Water rose." }, { content: "Roads flooded." }]);
  });
});
