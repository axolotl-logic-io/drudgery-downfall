import type { ESSAY_NOTE_FIELDS } from "@/server/features/essays/essay-content-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// A note kept on an essay, as the essay's page shows it.
type EssayNote = Row<typeof ESSAY_NOTE_FIELDS>;

export type { EssayNote };
