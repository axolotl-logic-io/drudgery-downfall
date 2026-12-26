import type { Instrumentation } from "next";

// Next waits for this before it answers, so the save happens later. The import
// is dynamic because a server that has no errors never needs it.
export async function onRequestError(
  ...args: Parameters<Instrumentation.onRequestError>
): Promise<void> {
  const { saveRequestError } = await import(
    "@/server/features/analytics/request-errors.ts"
  );
  saveRequestError(...args);
}
