import type { GrimoireSharing } from "@/shared/contracts/grimoires/membership.ts";
import type { GrimoireStatus } from "@/shared/domain/grimoires/grimoire-status.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";

// A quest as its stores and pages read it.
interface Grimoire {
  id: GrimoireId;
  name: string;
  createdAt: Date;
  status: GrimoireStatus;
  startingContext?: string | undefined;
  // Whether it is its owner's Life, which stays Active.
  life: boolean;
  // How it is shared, as the user reading it sees it.
  sharing: GrimoireSharing;
}

export type { Grimoire };
