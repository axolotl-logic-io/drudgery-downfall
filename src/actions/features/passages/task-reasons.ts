import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import type { writePassageContents } from "@/server/features/passages/task-writes.ts";

type Refusal = Exclude<
  Awaited<ReturnType<typeof writePassageContents>>["kind"],
  "saved"
>;

const TASK_REASONS: Readonly<Record<Refusal, ActionReason>> = {
  missing: "missing",
  inactive: "inactive",
  invalid: "invalid-input",
  "equal-parts": "duplicate",
  unchanged: "unchanged",
  duplicate: "duplicate",
};

export { TASK_REASONS };
