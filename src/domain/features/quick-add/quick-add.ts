// What Quick Add is: a task the user adds to a passage in one of their
// grimoires without opening it. It imports nothing from the server, so forms
// and tests can use it.
import { z } from "zod";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import {
  type ListPassage,
  PASSAGE_ID,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";

// An active grimoire Quick Add can add to, how it is shared, and its passages
// that hold tasks, with their kinds.
interface QuickAddGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly sharing: GrimoireSharing;
  readonly passages: readonly ListPassage[];
}

// The grimoires Quick Add offers, as its Server Action answers them.
interface QuickAddGrimoires extends SavedAction {
  readonly grimoires: readonly QuickAddGrimoire[];
}

// The text to add to a passage. A task can be added checked off, as done
// already.
const QUICK_ADD_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  text: TASK_TEXT,
  checkedOff: z.boolean().optional(),
});
type QuickAddRequest = z.infer<typeof QUICK_ADD_REQUEST>;

export type { QuickAddGrimoire, QuickAddGrimoires, QuickAddRequest };
export { QUICK_ADD_REQUEST };
