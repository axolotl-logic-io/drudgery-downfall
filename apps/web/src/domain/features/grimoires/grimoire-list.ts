import type { GrimoireEntry } from "@/domain/features/grimoires/grimoire-entry.ts";

interface GrimoireListEntry extends GrimoireEntry {
  readonly activity: string;
  readonly resting: boolean;
}

export type { GrimoireListEntry };
