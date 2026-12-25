import { z } from "zod";
import {
  CITATION_CHANGE,
  type Citation,
  type CitationCollection,
} from "@/domain/features/essays/citation.ts";
import {
  NODE_ID,
  NODE_PLACE,
  type NodeId,
  type NodePlace,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";

// The paragraph to edit, or where a new one goes.
type ParagraphTarget = { readonly id: NodeId } | { readonly place: NodePlace };

const PARAGRAPH_PROSE = z.object({
  text: z.string(),
  citations: CITATION_CHANGE.array().optional(),
});
const PARAGRAPH_WRITE = z.union([
  PARAGRAPH_PROSE.extend({
    id: NODE_ID,
    version: z.number().int().nonnegative(),
    // Joins the paragraph to the one before it.
    join: z.boolean().optional(),
  }),
  PARAGRAPH_PROSE.extend({ place: NODE_PLACE }),
]);
type ParagraphWrite = z.infer<typeof PARAGRAPH_WRITE>;

interface ParagraphView {
  readonly id: NodeId;
  readonly section: string | null;
  readonly text: string;
  readonly version: number;
  readonly citations: readonly Citation[];
}

interface ParagraphEditorView {
  readonly paragraphs: readonly ParagraphView[];
  readonly index: number;
  readonly current: ParagraphView | undefined;
  readonly section: string | null;
  // The paragraph's section, or the root, and every section it can move to.
  readonly sectionId: NodeId | null;
  readonly sections: readonly OutlineNode[];
  readonly canJoin: boolean;
  readonly collections: readonly CitationCollection[];
}

interface ParagraphConflict {
  readonly kind: "conflict";
  readonly latest: ParagraphView | undefined;
  readonly version: number;
  readonly savedBy: string | null;
  readonly savedAt: Date;
}

type ParagraphResult =
  | {
      readonly kind: "saved";
      readonly current: ParagraphView | undefined;
      readonly previous: NodeId | undefined;
      readonly next: NodeId | undefined;
    }
  | ParagraphConflict
  | { readonly kind: "missing" | "invalid" | "reference-unavailable" };

// What the action for a paragraph save answers: the result, or the written
// reason that the save never reached the essay.
type ParagraphAnswer = ParagraphResult | ActionProblem;

export type {
  ParagraphAnswer,
  ParagraphConflict,
  ParagraphEditorView,
  ParagraphResult,
  ParagraphTarget,
  ParagraphView,
  ParagraphWrite,
};
export { PARAGRAPH_WRITE };
