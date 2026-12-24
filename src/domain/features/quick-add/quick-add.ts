// What Quick Add is: a task the user adds to a passage in one of their
// grimoires without opening it. It imports nothing from the server, so forms
// and tests can use it.
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";

// Why typed Quick Add text can't be saved.
type QuickAddTextProblem = "empty" | "too-long";

// An active grimoire Quick Add can add to, how it is shared, and its passages
// that hold tasks, with their kinds.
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

// The grimoires Quick Add offers, as its Server Action answers them.
interface QuickAddGrimoires extends SavedAction {
  readonly grimoires: readonly QuickAddGrimoire[];
}

// The text to add to a passage. A task can be added checked off, as done
// already.
interface QuickAddRequest {
  readonly grimoireId: string;
  readonly passageId: string;
  readonly text: string;
  readonly checkedOff?: boolean;
}

export type {
  QuickAddGrimoire,
  QuickAddGrimoires,
  QuickAddRequest,
  QuickAddTextProblem,
};
