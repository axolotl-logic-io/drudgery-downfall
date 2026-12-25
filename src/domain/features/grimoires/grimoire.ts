import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { GRIMOIRE_FIELDS } from "@/server/features/grimoires/grimoire-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

interface Grimoire extends Omit<Row<typeof GRIMOIRE_FIELDS>, "motivation"> {
  readonly motivation?: string | undefined;
  readonly sharing: GrimoireSharing;
}

export type { Grimoire };
