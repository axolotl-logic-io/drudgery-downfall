import { z } from "zod";
import {
  CITATION_CHANGE,
  type Citation,
  type CitationCollection,
} from "@/domain/features/essays/citation.ts";
import {
  NODE_ID,
  type NodeId,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import type { RefusedEssayWrite } from "@/domain/features/essays/refused-essay-write.ts";

// A new paragraph goes after a node, at the end of a section (inside), or at
// the end of the essay.
type ParagraphTarget =
  | { readonly id: NodeId }
  | {
      readonly after?: NodeId | undefined;
      readonly inside?: NodeId | undefined;
    };

const PARAGRAPH_WRITE = z.intersection(
  z.union([
    z.object({
      id: NODE_ID,
      version: z.number().int().nonnegative(),
      after: z.undefined().optional(),
    }),
    z.object({
      id: z.undefined().optional(),
      after: NODE_ID.optional(),
      inside: NODE_ID.optional(),
    }),
  ]),
  z.object({
    text: z.string(),
    join: z.boolean().optional(),
    citations: CITATION_CHANGE.array().optional(),
  }),
);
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
  | { readonly kind: "unavailable" | "invalid" | "reference-unavailable" };

// What the action for a paragraph save answers: the result, or the written
// reason that the save never reached the essay.
type ParagraphAnswer = ParagraphResult | RefusedEssayWrite;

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
