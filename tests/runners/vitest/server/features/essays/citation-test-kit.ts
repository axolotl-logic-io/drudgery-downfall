import type { NodeId } from "@/domain/features/essays/outline.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";

async function storedCitation(
  nodeId: NodeId,
  values: Partial<typeof essayCitations.$inferInsert> = {},
): Promise<string> {
  const id = crypto.randomUUID();
  await getDb()
    .insert(essayCitations)
    .values({
      id,
      nodeId,
      worksCited: [{ text: "Floods", italic: true }],
      defaultText: "Lee",
      workKey: "library:lee",
      ...values,
    });
  return id;
}

export { storedCitation };
