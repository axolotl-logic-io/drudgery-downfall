import { and, desc, eq, isNull } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { EssayExport } from "@/domain/essays/essay-export.ts";
import type { EssayOutline } from "@/domain/essays/essay-outline.ts";
import { NODE_ID, type OutlineNode } from "@/domain/essays/outline.ts";
import type {
  ParagraphEditorView,
  ParagraphTarget,
} from "@/domain/essays/paragraph.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  citationCollections,
  type StoredCitation,
  toCitation,
} from "@/server/db/features/essays/citation-reads.ts";
import {
  activeOutline,
  insertion,
  paragraphView,
  previousInSection,
  type StoredNode,
  sectionName,
  toNode,
} from "@/server/db/features/essays/essay-nodes.ts";
import { essayScope } from "@/server/db/features/essays/essay-scope.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepGrimoireRead } from "@/server/db/shared/grimoire-read-cache.ts";
import {
  essayCitations,
  essayWordChanges,
  outlineNodes,
} from "@/server/db/tables/essays.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { CITATION_MARKER } from "@/shared/text/essays/citation-marker.ts";
import { flattenEssay } from "@/shared/text/essays/essay-export.ts";
import { paragraphText } from "@/shared/text/essays/paragraph.ts";
import { prosePreview } from "@/shared/text/essays/prose.ts";

async function readEssayOutline(
  user: UserId,
  address: EssayAddress,
): Promise<EssayOutline> {
  "use cache";
  keepGrimoireRead(user, address.questId);
  return await withAppErrors("readEssayOutline", async () => {
    const [snapshot, edits] = await Promise.all([
      readEssaySnapshot(user, address),
      getDb()
        .selectDistinctOn([essayWordChanges.nodeId], {
          nodeId: essayWordChanges.nodeId,
          order: essayWordChanges.id,
        })
        .from(essayWordChanges)
        .innerJoin(passages, eq(passages.id, essayWordChanges.essayId))
        .where(
          and(
            essayScope(user, address),
            eq(essayWordChanges.userId, user),
            eq(essayWordChanges.kind, "save"),
          ),
        )
        .orderBy(essayWordChanges.nodeId, desc(essayWordChanges.id)),
    ]);
    const nodes = activeOutline([...(snapshot?.nodes.values() ?? [])]);
    const byNode = Map.groupBy(
      snapshot?.citations ?? [],
      ({ nodeId }) => nodeId,
    );
    const previews = Object.fromEntries(
      nodes.flatMap((node) => {
        if (node.kind !== "paragraph" || !node.content.match(CITATION_MARKER)) {
          return [];
        }
        const citations = (byNode.get(node.id) ?? []).map(
          ({ id, ownText, defaultText }) => ({
            id,
            text: ownText ?? defaultText,
          }),
        );
        return [
          [
            node.id,
            paragraphText({ text: prosePreview(node.content), citations }),
          ],
        ];
      }),
    );
    const active = new Set<string>(nodes.map(({ id }) => id));
    const last = edits
      .sort((left, right) => right.order - left.order)
      .find(({ nodeId }) => nodeId !== null && active.has(nodeId));
    return {
      nodes: nodes.map(
        ({ position, removal, version, savedBy, updatedAt, ...node }) => node,
      ),
      lastEdited: NODE_ID.safeParse(last?.nodeId).data,
      wordGoal: snapshot?.wordGoal ?? null,
      previews,
    };
  });
}

async function readEssaySnapshot(
  user: UserId,
  address: EssayAddress,
): Promise<
  | {
      readonly title: string;
      readonly wordGoal: number | null;
      readonly nodes: ReadonlyMap<string, StoredNode>;
      readonly citations: readonly StoredCitation[];
    }
  | undefined
> {
  const rows = await getDb()
    .select({
      title: passages.name,
      wordGoal: passages.essayWordGoal,
      node: outlineNodes,
      citation: essayCitations,
    })
    .from(passages)
    .leftJoin(
      outlineNodes,
      and(eq(outlineNodes.essayId, passages.id), isNull(outlineNodes.removal)),
    )
    .leftJoin(essayCitations, eq(essayCitations.nodeId, outlineNodes.id))
    .where(essayScope(user, address))
    .orderBy(outlineNodes.position);
  const [first] = rows;
  if (first === undefined) {
    return undefined;
  }
  const byId = new Map<string, StoredNode>();
  const citations: StoredCitation[] = [];
  for (const { node, citation } of rows) {
    if (node !== null && !byId.has(node.id)) {
      byId.set(node.id, toNode(node));
    }
    if (citation !== null) {
      citations.push(citation);
    }
  }
  return {
    title: first.title,
    wordGoal: first.wordGoal,
    nodes: byId,
    citations,
  };
}

async function readEssayExport(
  user: UserId,
  address: EssayAddress,
): Promise<EssayExport | undefined> {
  "use cache";
  keepGrimoireRead(user, address.questId);
  return await withAppErrors(
    "readEssayExport",
    async (): Promise<EssayExport | undefined> => {
      const snapshot = await readEssaySnapshot(user, address);
      if (snapshot === undefined) {
        return undefined;
      }
      const citations = Map.groupBy(
        snapshot.citations.map((row) => ({
          ...toCitation(row),
          workKey: row.workKey,
          nodeId: row.nodeId,
        })),
        ({ nodeId }) => nodeId,
      );
      return flattenEssay(
        snapshot.title,
        [...snapshot.nodes.values()],
        citations,
      );
    },
  );
}

async function readParagraphEditor(
  user: UserId,
  address: EssayAddress,
  target: ParagraphTarget,
): Promise<ParagraphEditorView | undefined> {
  "use cache";
  keepGrimoireRead(user, address.questId);
  return await withAppErrors(
    "readParagraphEditor",
    async (): Promise<ParagraphEditorView | undefined> => {
      const snapshot = await readEssaySnapshot(user, address);
      if (snapshot === undefined) {
        return undefined;
      }
      const { nodes: byId, citations } = snapshot;
      const visible = activeOutline([...byId.values()]);
      const byParagraph = Map.groupBy(citations, ({ nodeId }) => nodeId);
      const paragraphs = visible.flatMap((node) => {
        if (node.kind !== "paragraph") {
          return [];
        }
        return [
          paragraphView(
            node,
            sectionName(byId, node.parentId),
            byParagraph.get(node.id) ?? [],
          ),
        ];
      });
      const sections = visible.flatMap((node): OutlineNode[] => {
        if (node.kind !== "section") {
          return [];
        }
        const { id, kind, parentId, name } = node;
        return [{ id, kind, parentId, name }];
      });
      const collections = await citationCollections(user, address.questId);
      const common = { paragraphs, collections, sections };
      if ("id" in target) {
        const node = byId.get(target.id);
        const index = paragraphs.findIndex(({ id }) => id === target.id);
        const current = paragraphs[index];
        if (node?.kind !== "paragraph" || current === undefined) {
          return undefined;
        }
        return {
          ...common,
          index,
          current,
          section: current.section,
          sectionId: node.parentId,
          canJoin: previousInSection(visible, node) !== undefined,
        };
      }
      const place = insertion(visible, target);
      if (place === undefined) {
        return undefined;
      }
      return {
        ...common,
        current: undefined,
        canJoin: false,
        index: visible
          .slice(0, place.index)
          .filter(({ kind }) => kind === "paragraph").length,
        section: sectionName(byId, place.parentId),
        sectionId: place.parentId,
      };
    },
  );
}

export { readEssayExport, readEssayOutline, readParagraphEditor };
