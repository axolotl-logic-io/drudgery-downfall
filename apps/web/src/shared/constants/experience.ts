import type { EventCounts } from "@/domain/features/experience/experience.ts";

const EVENTS = ["adding", "checking-off", "writing", "slaying"] as const;

const NO_EVENTS: EventCounts = {
  adding: 0,
  "checking-off": 0,
  writing: 0,
  slaying: 0,
};

export { EVENTS, NO_EVENTS };
