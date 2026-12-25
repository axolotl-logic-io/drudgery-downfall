import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";

// An essay's visible outline, with the paragraphs' previews and word goal.
interface EssayOutline {
  readonly nodes: readonly OutlineNode[];
  readonly lastEdited: NodeId | undefined;
  readonly wordGoal: number | null;
  readonly previews: Readonly<Record<string, string>>;
}

// What an outline change did: saved (with the undo to offer, if any), or not,
// because the essay is gone, the destination is invalid or the move would loop.
interface SavedOutline {
  readonly kind: "saved";
  readonly undo?: { readonly id: NodeId; readonly removal: string };
}

type OutlineResult =
  SavedOutline | { readonly kind: "missing" | "destination" | "cycle" };

export type { EssayOutline, OutlineResult, SavedOutline };
