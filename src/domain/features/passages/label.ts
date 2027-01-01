import { z } from "zod";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";
import type { LABEL_FIELDS } from "@/server/features/passages/label-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const LABEL_ID = z.guid().toLowerCase().brand<"LabelId">();
type LabelId = z.infer<typeof LABEL_ID>;

type Label = Row<typeof LABEL_FIELDS>;

/** Null takes the label away. */
const LABEL_NAME: z.ZodNullable<z.ZodString> = PASSAGE_WORD.nullable();

export type { Label, LabelId };
export { LABEL_ID, LABEL_NAME };
