// What Quick Add is: a task the user adds to a passage in one of their quests
// without opening it. It imports nothing from the server, so forms and tests
// can use it.
import type { GrimoireSharing } from "@/shared/contracts/grimoires/membership.ts";
import { type ListPassageKind, TASK_LINE_MAX } from "./passage.ts";

// The longest Quick Add text, in characters, once trimmed: a task's limit.
const QUICK_ADD_MAX_LENGTH: number = TASK_LINE_MAX;

// Why typed Quick Add text can't be saved.
type QuickAddTextProblem = "empty" | "too-long";

// The typed text as it would be saved, trimmed, or why it can't be.
function checkQuickAddText(
  typed: string,
): { readonly text: string } | { readonly problem: QuickAddTextProblem } {
  const text = typed.trim();
  if (text.length === 0) {
    return { problem: "empty" };
  }
  if (text.length > QUICK_ADD_MAX_LENGTH) {
    return { problem: "too-long" };
  }
  return { text };
}

// An Active quest Quick Add can add to, how it is shared, and its list
// passages with their kinds.
interface QuickAddGrimoire {
  readonly id: string;
  readonly name: string;
  readonly sharing: GrimoireSharing;
  readonly passages: readonly {
    readonly id: string;
    readonly name: string;
    readonly type: ListPassageKind;
  }[];
}

// The text to add to a passage. A task can be added checked off, as done
// already.
interface QuickAddRequest {
  readonly questId: string;
  readonly listId: string;
  readonly text: string;
  readonly checkedOff?: boolean;
}

export type { QuickAddGrimoire, QuickAddRequest, QuickAddTextProblem };
export { checkQuickAddText, QUICK_ADD_MAX_LENGTH };
