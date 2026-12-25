import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";

interface EssayOutline {
  readonly nodes: readonly OutlineNode[];
  readonly lastEdited: NodeId | undefined;
  readonly wordGoal: number | null;
  readonly previews: Readonly<Record<string, string>>;
}

interface SavedOutline {
  readonly kind: "saved";
  readonly undo?: { readonly id: NodeId; readonly removal: string };
}

type OutlineResult =
  SavedOutline | { readonly kind: "missing" | "destination" | "cycle" };

export type { EssayOutline, OutlineResult, SavedOutline };
