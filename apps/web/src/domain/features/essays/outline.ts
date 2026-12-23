import { z } from "zod";
import { PARAGRAPH_MAX } from "@/constants/features/essays/essays.ts";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";
import type { NODE_FIELDS } from "@/server/features/essays/essay-nodes.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const NODE_ID = z.guid().toLowerCase().brand<"OutlineNodeId">();
type NodeId = z.infer<typeof NODE_ID>;
const PARAGRAPH_TEXT = z
  .string()
  .trim()
  .min(1)
  .refine(
    (text) =>
      text.length <= PARAGRAPH_MAX || Array.from(text).length <= PARAGRAPH_MAX,
  );
const SECTION = z.object({ kind: z.literal("section"), name: PASSAGE_WORD });
const CONTENT = z.discriminatedUnion("kind", [
  SECTION,
  z.object({ kind: z.literal("paragraph"), content: PARAGRAPH_TEXT }),
]);
type NodeContent = z.infer<typeof CONTENT>;

type OutlineNode = NodeContent &
  Pick<Row<typeof NODE_FIELDS>, "id" | "parentId">;

const DESTINATION = z.object({
  parentId: NODE_ID.nullable(),
  before: NODE_ID.optional(),
});
type Destination = z.infer<typeof DESTINATION>;

const OUTLINE_CHANGE = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("add"),
    node: SECTION,
    // A new section goes after a node, at the end of a section, or at the end
    // of the essay when neither is given.
    after: NODE_ID.optional(),
    inside: NODE_ID.optional(),
  }),
  z.object({ kind: z.literal("rename"), id: NODE_ID, name: PASSAGE_WORD }),
  z.object({ kind: z.literal("move"), id: NODE_ID, to: DESTINATION }),
  z.object({ kind: z.literal("remove"), id: NODE_ID }),
  z.object({ kind: z.literal("undo"), id: NODE_ID, removal: z.guid() }),
]);
type OutlineChange = z.infer<typeof OUTLINE_CHANGE>;

export type { Destination, NodeContent, NodeId, OutlineChange, OutlineNode };
export { CONTENT, NODE_ID, OUTLINE_CHANGE, PARAGRAPH_TEXT };
