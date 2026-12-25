import { vi } from "vitest";
import {
  checkOffEvent,
  daily,
  SINCE,
  sampleActivity,
  sampleFight,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type * as reads from "@/server/features/health/health-reads.ts";

const MABEL_ACTIVITY: Activity = sampleActivity({
  counts: {
    ...NO_EVENTS,
    adding: 60,
    "checking-off": 3,
  },
  events: [
    checkOffEvent("Brush teeth", "2026-11-27T07:30:00Z"),
    checkOffEvent("Brush teeth", "2026-11-28T07:42:00Z"),
    checkOffEvent("Journal", "2026-11-28T09:05:00Z", "2026-11-27T12:00:00Z"),
  ],
  tasks: [daily("Floss"), daily("Take vitamins"), daily("Stretch")],
  fights: [sampleFight(SINCE)],
});

const readActivityNow = vi.fn<typeof reads.readActivityNow>(() =>
  Promise.resolve(MABEL_ACTIVITY),
);

export { MABEL_ACTIVITY, readActivityNow };
