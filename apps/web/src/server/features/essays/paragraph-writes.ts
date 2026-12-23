import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import {
  type NodeId,
  PARAGRAPH_TEXT,
} from "@/domain/features/essays/outline.ts";
import type {
  ParagraphResult,
  ParagraphView,
  ParagraphWrite,
} from "@/domain/features/essays/paragraph.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  arrangeCitations,
  citationIds,
  citationWrites,
} from "@/server/features/essays/citation-writes.ts";
import type { LockedEssay } from "@/server/features/essays/essay-lock-reads.ts";
import {
  type EssayOutcome,
  newNodeId,
  nodeWrites,
  revised,
  writeOutline,
} from "@/server/features/essays/essay-node-writes.ts";
import {
  activeOutline,
  insertion,
  paragraphView,
  previousInSection,
  type StoredNode,
  type StoredParagraph,
  sectionName,
} from "@/server/features/essays/essay-nodes.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import {
  type WordChange,
  wordWrites,
} from "@/server/features/essays/essay-word-writes.ts";
import { splitParagraphs } from "@/server/features/essays/split-paragraphs.ts";
import { wordCount } from "@/util/features/essays/prose.ts";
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

function editorPosition(
  visible: readonly StoredNode[],
  index: number,
  current: ParagraphView | undefined,
): ParagraphResult {
  const previous = visible
    .slice(0, index)
    .findLast(({ kind }) => kind === "paragraph");
  let nextIndex = index;
  if (current !== undefined) {
    nextIndex += 1;
  }
  const next = visible
    .slice(nextIndex)
    .find(({ kind }) => kind === "paragraph");
  return { kind: "saved", current, previous: previous?.id, next: next?.id };
}

interface ParagraphPlace {
  readonly parentId: NodeId | null;
  // Where the paragraph is, or goes, in the visible outline.
  readonly index: number;
  readonly existing?: StoredParagraph;
}

// undefined when the paragraph, its section or its neighbor is gone.
function paragraphPlace(
  rows: readonly StoredNode[],
  visible: readonly StoredNode[],
  change: ParagraphWrite,
): ParagraphPlace | undefined {
  if (change.id === undefined) {
    return insertion(visible, change);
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
  return { parentId, index, existing };
}

// Which stored paragraphs a save changes, and the texts it leaves: the first
// goes in first, when there is one, and each other gets a new paragraph.
interface ParagraphEdit {
  readonly first: StoredParagraph | undefined;
  readonly removed: StoredParagraph | undefined;
  readonly texts: readonly string[];
}

function paragraphEdit(
  visible: readonly StoredNode[],
  existing: StoredParagraph | undefined,
  parts: readonly string[],
  shouldJoin: boolean,
): ParagraphEdit | "unavailable" | "invalid" {
  if (existing === undefined || !shouldJoin) {
    if (parts.length === 0) {
      return { first: undefined, removed: existing, texts: [] };
    }
    return { first: existing, removed: undefined, texts: parts };
  }
  const first = previousInSection(visible, existing);
  if (first === undefined || existing.removal !== null) {
    return "unavailable";
  }
  const joined = PARAGRAPH_TEXT.safeParse(
    [first.content, ...parts.slice(0, 1)].join(" "),
  ).data;
  if (joined === undefined) {
    return "invalid";
  }
  return { first, removed: existing, texts: [joined, ...parts.slice(1)] };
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
    return { result: { kind: "unavailable" } };
  }
  const { parentId, index, existing } = place;
  const byId = new Map(visible.map((node) => [node.id, node]));
  const section = sectionName(byId, parentId);
  if (
    existing !== undefined &&
    change.id !== undefined &&
    existing.version !== change.version
  ) {
    return { result: paragraphConflict(essay, existing, section) };
  }
  const edit = paragraphEdit(visible, existing, parts, change.join === true);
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

  const words: WordChange[] = [];
  const changed: StoredNode[] = [];
  if (removed?.removal === null) {
    changed.push(revised(write, removed, { removal: crypto.randomUUID() }));
    words.push({
      nodeId: removed.id,
      wordsBefore: wordCount(removed.content),
      wordsAfter: 0,
    });
  }
  const [primary, ...others] = arranged.drafts;
  const added = first === undefined ? [...arranged.drafts] : others;
  // A split or join is one save. Its rows share the receipt time, and the
  // edited paragraph comes last so Write can resume there.
  words.push(
    ...others.map(({ id, content }) => ({
      nodeId: id,
      wordsBefore: 0,
      wordsAfter: wordCount(content),
    })),
  );
  if (primary !== undefined) {
    const { id, content } = primary;
    let wordsBefore = 0;
    if (first !== undefined) {
      changed.push(revised(write, first, { removal: null, content }));
      if (first.removal === null) {
        wordsBefore = wordCount(first.content);
      }
    }
    words.push({ nodeId: id, wordsBefore, wordsAfter: wordCount(content) });
  }
  const saved = nodeWrites(write, rows, {
    added: {
      parentId,
      after: first?.id ?? change.after,
      nodes: added.map((draft) => ({ kind: "paragraph", ...draft })),
    },
    changed,
  });
  const save = {
    updates: saved.updates,
    queries: [
      ...saved.queries,
      ...citationWrites(write.tx, arranged.changed),
      ...wordWrites(write, "save", words),
    ],
  };

  const active = activeOutline(saved.rows);
  if (primary === undefined) {
    return { result: editorPosition(active, index, undefined), save };
  }
  const current = active.find(({ id }) => id === primary.id);
  if (current?.kind !== "paragraph") {
    throw new Error("The saved paragraph was not found");
  }
  return {
    result: editorPosition(
      active,
      active.indexOf(current),
      paragraphView(current, section, arranged.citations),
    ),
    save,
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
      paragraph: change.id,
      citations: citationIds(change.text),
      references: (change.citations ?? []).flatMap(
        ({ referenceId }) => referenceId ?? [],
      ),
      join: change.join === true,
    },
  );
}

export { saveParagraph };
