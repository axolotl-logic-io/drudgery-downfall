// The plan of a paragraph save: which stored paragraphs it changes, the texts
// it leaves, and the nodes and words that change with them.
import { PARAGRAPH_TEXT } from "@/domain/features/essays/outline.ts";
import type { ParagraphDraft } from "@/server/features/essays/citation-writes.ts";
import { revised } from "@/server/features/essays/essay-node-writes.ts";
import {
  previousInSection,
  type StoredNode,
  type StoredParagraph,
} from "@/server/features/essays/essay-nodes.ts";
import type { EssayWrite } from "@/server/features/essays/essay-scope.ts";
import type { WordChange } from "@/server/features/essays/essay-word-writes.ts";
import { wordCount } from "@/util/features/essays/prose.ts";

// The first text goes in first, when there is one, and each other gets a new
// paragraph.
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
): ParagraphEdit | "missing" | "invalid" {
  if (existing === undefined || !shouldJoin) {
    if (parts.length === 0) {
      return { first: undefined, removed: existing, texts: [] };
    }
    return { first: existing, removed: undefined, texts: parts };
  }
  const first = previousInSection(visible, existing);
  if (first === undefined || existing.removal !== null) {
    return "missing";
  }
  const joined = PARAGRAPH_TEXT.safeParse(
    [first.content, ...parts.slice(0, 1)].join(" "),
  ).data;
  if (joined === undefined) {
    return "invalid";
  }
  return { first, removed: existing, texts: [joined, ...parts.slice(1)] };
}

// The stored nodes and the words that the edit changes, once its texts are
// drafts.
function editChanges(
  write: EssayWrite,
  { first, removed }: ParagraphEdit,
  drafts: readonly ParagraphDraft[],
): {
  readonly nodes: readonly StoredNode[];
  readonly words: readonly WordChange[];
} {
  const nodes: StoredNode[] = [];
  const words: WordChange[] = [];
  if (removed?.removal === null) {
    nodes.push(revised(write, removed, { removal: crypto.randomUUID() }));
    words.push({
      nodeId: removed.id,
      wordsBefore: wordCount(removed.content),
      wordsAfter: 0,
    });
  }
  // A split or join is one save. Its rows share the receipt time, and the
  // edited paragraph comes last so Write can resume there.
  for (const { id, content } of [...drafts.slice(1), ...drafts.slice(0, 1)]) {
    let wordsBefore = 0;
    if (id === first?.id) {
      nodes.push(revised(write, first, { removal: null, content }));
      if (first.removal === null) {
        wordsBefore = wordCount(first.content);
      }
    }
    words.push({ nodeId: id, wordsBefore, wordsAfter: wordCount(content) });
  }
  return { nodes, words };
}

export { editChanges, paragraphEdit };
