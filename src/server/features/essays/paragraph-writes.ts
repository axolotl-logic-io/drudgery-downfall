import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  ParagraphResult,
  ParagraphView,
  ParagraphWrite,
} from "@/domain/features/essays/paragraph.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type ArrangedCitations,
  arrangeCitations,
  citationWrites,
  withoutLostMarkers,
} from "@/server/features/essays/citation-writes.ts";
import type { LockedEssay } from "@/server/features/essays/essay-lock-reads.ts";
import {
  type EssayOutcome,
  newNodeId,
  nodeWrites,
  writeOutline,
} from "@/server/features/essays/essay-node-writes.ts";
import {
  activeOutline,
  type Insertion,
  insertion,
  paragraphView,
  type StoredNode,
  type StoredParagraph,
  sectionName,
} from "@/server/features/essays/essay-nodes.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import { wordWrites } from "@/server/features/essays/essay-word-writes.ts";
import {
  editChanges,
  paragraphEdit,
} from "@/server/features/essays/paragraph-edit.ts";
import { splitParagraphs } from "@/server/features/essays/split-paragraphs.ts";
import { citationIds } from "@/util/features/essays/citation-marker.ts";
import { systemNow } from "@/util/shared/clock.ts";

function paragraphConflict(
  { citations, savedBy }: LockedEssay,
  node: StoredParagraph,
  section: string | null,
): ParagraphResult {
  const latest: ParagraphView | undefined =
    node.removal === null
      ? paragraphView(
          node,
          section,
          [...citations.values()].filter(({ nodeId }) => nodeId === node.id),
        )
      : undefined;
  return {
    kind: "conflict",
    latest,
    version: node.version,
    savedBy,
    savedAt: node.updatedAt,
  };
}

interface ParagraphPlace extends Insertion {
  readonly existing?: StoredParagraph;
  // Whether the paragraph changed after the version that the save knows.
  readonly isStale?: boolean;
}

// undefined when the paragraph, its section or its neighbor is gone.
function paragraphPlace(
  rows: readonly StoredNode[],
  visible: readonly StoredNode[],
  change: ParagraphWrite,
): ParagraphPlace | undefined {
  if ("place" in change) {
    return insertion(visible, change.place);
  }
  const existing = rows.find(({ id }) => id === change.id);
  if (existing?.kind !== "paragraph") {
    return undefined;
  }
  const { parentId } = existing;
  if (parentId !== null && !visible.some(({ id }) => id === parentId)) {
    return undefined;
  }
  let index = visible.indexOf(existing);
  if (index < 0) {
    index = visible.length;
  }
  const isStale = existing.version !== change.version;
  return { parentId, after: undefined, index, existing, isStale };
}

// The answer for the saved rows: the paragraph that the first draft became, or
// the place of the one that the save removed, and the paragraphs beside it.
function savedAnswer(
  rows: readonly StoredNode[],
  {
    index,
    section,
  }: { readonly index: number; readonly section: string | null },
  { drafts: [primary], citations }: ArrangedCitations,
): ParagraphResult {
  const visible = activeOutline(rows);
  let before = index;
  let after = index;
  let current: ParagraphView | undefined;
  if (primary !== undefined) {
    const node = visible.find(({ id }) => id === primary.id);
    if (node?.kind !== "paragraph") {
      throw new Error("The saved paragraph was not found");
    }
    current = paragraphView(node, section, citations);
    before = visible.indexOf(node);
    after = before + 1;
  }
  const previous = visible
    .slice(0, before)
    .findLast(({ kind }) => kind === "paragraph");
  const next = visible.slice(after).find(({ kind }) => kind === "paragraph");
  return { kind: "saved", current, previous: previous?.id, next: next?.id };
}

function saveWithin(
  write: EssayWrite,
  essay: LockedEssay,
  change: ParagraphWrite,
  parts: readonly string[],
): EssayOutcome<ParagraphResult> {
  const { rows } = essay;
  const visible = activeOutline(rows);
  const place = paragraphPlace(rows, visible, change);
  if (place === undefined) {
    return { result: { kind: "missing" } };
  }
  const { parentId, index, existing } = place;
  const byId = new Map(visible.map((node) => [node.id, node]));
  const section = sectionName(byId, parentId);
  if (existing !== undefined && place.isStale === true) {
    return { result: paragraphConflict(essay, existing, section) };
  }
  const edit = paragraphEdit(
    visible,
    existing,
    withoutLostMarkers(essay, parts, change.citations),
    "join" in change && change.join === true,
  );
  if (typeof edit === "string") {
    return { result: { kind: edit } };
  }
  const { first, removed, texts } = edit;
  const arranged = arrangeCitations(
    essay,
    texts.map((content, part) => {
      let id = first?.id;
      if (id === undefined || part > 0) {
        id = newNodeId();
      }
      return { id, content };
    }),
    new Set([first?.id, removed?.id]),
    change.citations,
  );
  if (arranged === undefined) {
    return { result: { kind: "reference-unavailable" } };
  }

  const { nodes, words } = editChanges(write, edit, arranged.drafts);
  const saved = nodeWrites(write, rows, {
    added: {
      parentId,
      after: first?.id ?? place.after,
      nodes: arranged.drafts
        .filter(({ id }) => id !== first?.id)
        .map((draft) => ({ kind: "paragraph", ...draft })),
    },
    changed: nodes,
  });
  return {
    result: savedAnswer(saved.rows, { index, section }, arranged),
    save: {
      updates: saved.updates,
      queries: [
        ...saved.queries,
        ...citationWrites(write.tx, arranged.changed),
        ...wordWrites(write, "save", words),
      ],
    },
  };
}

async function saveParagraph(
  user: UserId,
  address: EssayAddress,
  change: ParagraphWrite,
  at = systemNow(),
): Promise<ParagraphResult> {
  const parts = splitParagraphs(change.text);
  if (parts === undefined) {
    return { kind: "invalid" };
  }
  return await writeOutline(
    "saveParagraph",
    { user, address, at },
    (write, essay) => saveWithin(write, essay, change, parts),
    {
      paragraph: "id" in change ? change.id : undefined,
      citations: citationIds(change.text),
      references: (change.citations ?? []).flatMap(
        ({ referenceId }) => referenceId ?? [],
      ),
      join: "join" in change && change.join === true,
    },
  );
}

export { saveParagraph };
