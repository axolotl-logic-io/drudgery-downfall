// For browser tests of pages that show experience: a stand-in for
// src/server/db/features/experience/experience-reads.ts. A test file mounts it
// with
//   vi.mock("@/server/db/features/experience/experience-reads.ts", () => import("../experience/experience-reads-test-kit.ts"));
// Every user stands at MABEL_EXPERIENCE: counts in each event, partway
// through a circle.

import { vi } from "vitest";
import type { Experience } from "@/domain/features/experience/experience.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import type * as reads from "@/server/db/features/experience/experience-reads.ts";

const MABEL_EXPERIENCE: Experience = experienceOf({
  adding: 17,
  "checking-off": 7,
  writing: 2,
  slaying: 0,
});

const readExperience = vi.fn<(user: UserId) => Promise<Experience>>(() =>
  Promise.resolve(MABEL_EXPERIENCE),
);

const readFeedbackTotals = vi.fn<typeof reads.readFeedbackTotals>(
  async (user) => {
    const experience = await readExperience(user);
    return {
      experience: experience.experience,
      checkOffs: experience.counts["checking-off"],
      wordSaves: 0,
      healing: 0,
      damage: [],
      slain: [],
    };
  },
);

export { MABEL_EXPERIENCE, readExperience, readFeedbackTotals };
