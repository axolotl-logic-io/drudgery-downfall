import { readGrimoirePassage } from "@/server/reads/passages/passage-reads.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";

type GrimoireSection =
  | { readonly kind: "overview" | "members" | "zotero" }
  | { readonly kind: "passage"; readonly passage: Passage };

// Resolve the section for both the page and its header. A section that
// doesn't resolve to a passage or a named view opens Overview.
async function readGrimoireSection(
  user: UserId,
  grimoireId: GrimoireId,
  section: unknown,
): Promise<GrimoireSection> {
  if (section === "members" || section === "zotero") {
    return { kind: section };
  }
  const passageId = PASSAGE_ID.safeParse(section).data;
  if (passageId !== undefined) {
    const passage = await readGrimoirePassage(user, grimoireId, passageId);
    if (passage !== undefined) {
      return { kind: "passage", passage };
    }
  }
  return { kind: "overview" };
}

export { readGrimoireSection };
