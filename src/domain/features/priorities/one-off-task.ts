import type { ONE_OFF_FIELDS } from "@/server/features/priorities/one-off-fields.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

/** An open task with its goal, as Prioritize shows it. */
type OneOffTask = Row<typeof ONE_OFF_FIELDS>;

export type { OneOffTask };
