// One of a list's items as the pages, views and stores share it. The browser
// imports this module, so it imports nothing server-only.

import type { ActivityPlan } from "@/shared/domain/activities/activity-plan.ts";
import type { SpellId } from "@/shared/domain/passages/spell.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";

// A list item, with checkedOff as it counts when it was read.
interface Spell {
  id: SpellId;
  text: string;
  taskNumber: number | null;
  checkedOff: boolean;
  recurring: boolean;
  cadence: Cadence;
  day: string | null;
  // A Schedule passage's activity's plan, on its spells alone.
  activity?: ActivityPlan | undefined;
  createdAt: Date;
}

export type { Spell };
