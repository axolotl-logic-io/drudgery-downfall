import { eq } from "drizzle-orm";
import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import { type NodeId, PARAGRAPH_TEXT } from "@/domain/essays/outline.ts";
import type {
  ParagraphResult,
  ParagraphView,
  ParagraphWrite,
} from "@/domain/essays/paragraph.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  arrangeCitations,
  citationWrites,
} from "@/server/db/features/essays/citation-writes.ts";
import {
  newNodeId,
  nodeWrites,
  revised,
  saveTogether,
  writeOutline,
} from "@/server/db/features/essays/essay-node-writes.ts";
import {
  activeOutline,
  insertion,
  paragraphView,
  previousInSection,
  type StoredNode,
  type StoredParagraph,
  sectionName,
} from "@/server/db/features/essays/essay-nodes.ts";
import type { EssayWrite } from "@/server/db/features/essays/essay-scope.ts";
import {
  type WordChange,
  wordWrites,
} from "@/server/db/features/essays/essay-word-writes.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { essayCitations } from "@/server/db/tables/essays.ts";
import { users } from "@/server/db/tables/users.ts";
import { splitParagraphs } from "@/shared/text/essays/paragraph.ts";
import { wordCount } from "@/shared/text/essays/prose.ts";

async function paragraphConflict(
  tx: Transaction,
  node: StoredParagraph,
  section: string | null,
): Promise<ParagraphResult> {
  let savedBy: string | null = null;
  if (node.savedBy !== null) {
    const [author] = await tx
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, node.savedBy));
    savedBy = author?.name ?? null;
  }
  let latest: ParagraphView | undefined;
  if (node.removal === null) {
    const citations = await tx
      .select()
      .from(essayCitations)
      .where(eq(essayCitations.nodeId, node.id));
    latest = paragraphView(node, section, citations);
  }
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

async function saveWithin(
  write: EssayWrite,
  rows: readonly StoredNode[],
  change: ParagraphWrite,
  parts: readonly string[],
): Promise<ParagraphResult> {
  const visible = activeOutline(rows);
  const place = paragraphPlace(rows, visible, change);
  if (place === undefined) {
    return { kind: "unavailable" };
  }
  const { parentId, index, existing } = place;
  const byId = new Map(visible.map((node) => [node.id, node]));
  const section = sectionName(byId, parentId);
  if (
    existing !== undefined &&
    change.id !== undefined &&
    existing.version !== change.version
  ) {
    return paragraphConflict(write.tx, existing, section);
  }
  const edit = paragraphEdit(visible, existing, parts, change.join === true);
  if (typeof edit === "string") {
    return { kind: edit };
  }
  const { first, removed, texts } = edit;
  const arranged = await arrangeCitations(
    write,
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
    return { kind: "reference-unavailable" };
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
  let added = others;
  if (first === undefined) {
    added = [...arranged.drafts];
  }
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
  await saveTogether(write.tx, [
    ...saved.queries,
    ...citationWrites(write.tx, arranged.changed),
    ...wordWrites(write, "save", words),
  ]);

  const active = activeOutline(saved.rows);
  if (primary === undefined) {
    return editorPosition(active, index, undefined);
  }
  const current = active.find(({ id }) => id === primary.id);
  if (current?.kind !== "paragraph") {
    throw new Error("The saved paragraph was not found");
  }
  return editorPosition(
    active,
    active.indexOf(current),
    paragraphView(current, section, arranged.citations),
  );
}

async function saveParagraph(
  user: UserId,
  address: EssayAddress,
  change: ParagraphWrite,
  at = new Date(),
): Promise<ParagraphResult> {
  const parts = splitParagraphs(change.text);
  if (parts === undefined) {
    return { kind: "invalid" };
  }
  return await writeOutline(
    "saveParagraph",
    { user, address, at },
    (write, rows) => saveWithin(write, rows, change, parts),
  );
}

export { saveParagraph };
