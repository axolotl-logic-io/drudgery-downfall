// For browser tests of pages that show experience: a stand-in for
// src/server/features/experience/experience-reads.ts. A test file mounts it
// with
//   vi.mock("@/server/features/experience/experience-reads.ts", () =>
//     import("./experience-reads-test-kit.ts"));
// Every user stands at MABEL_EXPERIENCE: counts in each event, partway
// through a circle.

import { vi } from "vitest";
import type { Experience } from "@/domain/features/experience/experience.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import type * as reads from "@/server/features/experience/experience-reads.ts";

const MABEL_EXPERIENCE: Experience = experienceOf(
  {
    adding: 17,
    "checking-off": 7,
    writing: 2,
    slaying: 0,
  },
  0,
);

const readFeedbackTotals = vi.fn<typeof reads.readFeedbackTotals>(() =>
  Promise.resolve({
    experience: MABEL_EXPERIENCE.experience,
    checkOffs: MABEL_EXPERIENCE.counts["checking-off"],
    wordSaves: 0,
    healing: 0,
    damage: [],
    slain: [],
  }),
);

export { readFeedbackTotals };
