import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";
import type { RefusedEssayWrite } from "@/domain/features/essays/refused-essay-write.ts";

// An essay's visible outline, with the paragraphs' previews and word goal.
interface EssayOutline {
  readonly nodes: readonly OutlineNode[];
  readonly lastEdited: NodeId | undefined;
  readonly wordGoal: number | null;
  readonly previews?: Readonly<Record<string, string>>;
}

// What an outline change did: saved (with the undo to offer, if any), or not,
// because the essay is gone, the destination is invalid or the move would loop.
type OutlineResult =
  | {
      readonly kind: "saved";
      readonly undo?: { readonly id: NodeId; readonly removal: string };
    }
  | { readonly kind: "unavailable" | "destination" | "cycle" };

// What the action for an outline change answers: the result, or the written
// reason that the change never reached the outline.
type OutlineAnswer = OutlineResult | RefusedEssayWrite;

export type { EssayOutline, OutlineAnswer, OutlineResult };
