import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

// A quest as the server and its pages read it.
interface Grimoire {
  id: GrimoireId;
  name: string;
  createdAt: Date;
  status: GrimoireStatus;
  startingContext?: string | undefined;
  // How it is shared, as the user reading it sees it.
  sharing: GrimoireSharing;
}

export type { Grimoire };
