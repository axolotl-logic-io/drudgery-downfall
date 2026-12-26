import type { Instrumentation } from "next";

// Next waits for this before it answers, so the save happens later. Next also
// builds this file for its edge runtime and warns about the Node modules in it,
// but no route here uses that runtime.
export async function onRequestError(
  ...args: Parameters<Instrumentation.onRequestError>
): Promise<void> {
  const { saveRequestError } = await import(
    "@/server/features/analytics/request-errors.ts"
  );
  saveRequestError(...args);
}
