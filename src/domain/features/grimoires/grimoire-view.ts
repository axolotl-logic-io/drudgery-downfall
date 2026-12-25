import type { PassageId } from "@/domain/features/passages/passage.ts";

interface GrimoireView {
  readonly section: "overview" | "members" | PassageId;
  readonly citing: boolean;
}

export type { GrimoireView };
