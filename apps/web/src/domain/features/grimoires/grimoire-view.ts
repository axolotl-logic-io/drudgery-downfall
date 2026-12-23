import type { PassageId } from "@/domain/features/passages/passage.ts";

// What a grimoire's page and its header read together
// (src/server/db/features/grimoires/grimoire-page-reads.ts).
interface GrimoireView {
  readonly section: "overview" | "members" | PassageId;
  // Whether to read the references that a paragraph can cite, which only an
  // essay's paragraph editor shows.
  readonly citing: boolean;
}

export type { GrimoireView };
