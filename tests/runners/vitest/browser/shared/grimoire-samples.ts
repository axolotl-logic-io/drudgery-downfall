// Stored grimoires for the page tests, shaped as the grimoire reads return
// them, with fixed canonical UUID ids from the id test kit.

import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

const FOX_GRIMOIRE: Grimoire = {
  id: sampleGrimoireId("6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  name: "Low-poly fox",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  sharing: { kind: "private" },
};

export { FOX_GRIMOIRE };
