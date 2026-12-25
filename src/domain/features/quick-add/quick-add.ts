import { z } from "zod";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import {
  type ListPassage,
  PASSAGE_ID,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";

interface QuickAddGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly sharing: GrimoireSharing;
  readonly passages: readonly ListPassage[];
}

interface QuickAddGrimoires extends SavedAction {
  readonly grimoires: readonly QuickAddGrimoire[];
}

const QUICK_ADD_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  text: TASK_TEXT,
  checkedOff: z.boolean().optional(),
});
type QuickAddRequest = z.infer<typeof QUICK_ADD_REQUEST>;

export type { QuickAddGrimoire, QuickAddGrimoires, QuickAddRequest };
export { QUICK_ADD_REQUEST };
