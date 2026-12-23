import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { GRIMOIRE_FIELDS } from "@/server/features/grimoires/grimoire-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// A grimoire as the server and its pages read it.
interface Grimoire
  extends Omit<Row<typeof GRIMOIRE_FIELDS>, "startingContext"> {
  readonly startingContext?: string | undefined;
  // How it is shared, as the user reading it sees it.
  readonly sharing: GrimoireSharing;
}

export type { Grimoire };
