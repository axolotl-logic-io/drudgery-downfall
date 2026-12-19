import { and, eq, inArray, or } from "drizzle-orm";
import type { Transaction } from "@/server/infrastructure/db/client.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/infrastructure/db/tables/essays.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/infrastructure/db/tables/zotero.ts";
import { workKey } from "@/server/reads/essays/citation-reads.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { ZoteroReferenceId } from "@/shared/domain/zotero/zotero.ts";

type CitationSource = typeof zoteroReferences.$inferSelect & {
  readonly workKey: string;
};

// Zotero sync locks its list before updating references or detaching
// citations. Keep the same lock order for saves that carry or add citations.
async function lockCitationSources(
  tx: Transaction,
  {
    questId,
    essayId,
  }: { readonly questId: GrimoireId; readonly essayId: PassageId },
  {
    citationIds,
    referenceIds,
  }: {
    readonly citationIds: readonly string[];
    readonly referenceIds: readonly ZoteroReferenceId[];
  },
): Promise<Map<string, CitationSource>> {
  if (citationIds.length === 0) {
    return new Map();
  }
  const carried = tx
    .select({ id: essayCitations.referenceId })
    .from(essayCitations)
    .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
    .where(
      and(
        eq(outlineNodes.essayId, essayId),
        inArray(essayCitations.id, citationIds),
      ),
    );
  const sources = tx
    .select({ id: zoteroReferences.listId })
    .from(zoteroReferences)
    .where(
      or(
        inArray(zoteroReferences.id, referenceIds),
        inArray(zoteroReferences.id, carried),
      ),
    );
  await tx
    .select({ id: zoteroPassages.listId })
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.questId, questId),
        inArray(zoteroPassages.listId, sources),
      ),
    )
    .orderBy(zoteroPassages.listId)
    .for("share");
  if (referenceIds.length === 0) {
    return new Map();
  }
  const rows = await tx
    .select({
      reference: zoteroReferences,
      library: zoteroPassages.zoteroUserId,
    })
    .from(zoteroReferences)
    .innerJoin(
      zoteroPassages,
      eq(zoteroPassages.listId, zoteroReferences.listId),
    )
    .where(
      and(
        eq(zoteroReferences.questId, questId),
        inArray(zoteroReferences.id, referenceIds),
      ),
    );
  return new Map(
    rows.map(({ reference, library }) => [
      reference.id,
      { ...reference, workKey: workKey(library, reference.itemKey) },
    ]),
  );
}

export { lockCitationSources };
