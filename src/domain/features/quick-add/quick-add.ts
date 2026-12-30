import { z } from "zod";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import {
  type ListPassage,
  PASSAGE_ID,
  PASSAGE_WORD,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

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
  cadence: z.enum(CADENCES).optional(),
  checkedOff: z.boolean().optional(),
});

const NEW_PASSAGE_QUICK_ADD = QUICK_ADD_REQUEST.omit({
  passageId: true,
}).extend({ newPassage: PASSAGE_WORD });
type NewPassageQuickAdd = z.infer<typeof NEW_PASSAGE_QUICK_ADD>;

const ANY_QUICK_ADD = z.union([NEW_PASSAGE_QUICK_ADD, QUICK_ADD_REQUEST]);
type QuickAddRequest = z.infer<typeof ANY_QUICK_ADD>;

interface SavedQuickAdd extends SavedPassageChange {
  /** The passage made for the task, when the request asked for a new one. */
  readonly newPassage?: ListPassage;
}

export type {
  NewPassageQuickAdd,
  QuickAddGrimoire,
  QuickAddGrimoires,
  QuickAddRequest,
  SavedQuickAdd,
};
export { ANY_QUICK_ADD, QUICK_ADD_REQUEST };
