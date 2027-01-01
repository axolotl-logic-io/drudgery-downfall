import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { SavedPin } from "@/domain/features/pins/pin-layout.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface GoalPin extends SavedPin<GoalId> {
  readonly shownPassageIds: readonly PassageId[] | null;
}

export type { GoalPin };
