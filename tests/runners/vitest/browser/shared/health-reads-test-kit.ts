import { vi } from "vitest";
import { sampleActivity } from "#tests/runners/vitest/shared/health-test-kit.ts";
import type * as reads from "@/server/features/health/health-reads.ts";

const readActivityNow = vi.fn<typeof reads.readActivityNow>(() =>
  Promise.resolve(sampleActivity()),
);

export { readActivityNow };
