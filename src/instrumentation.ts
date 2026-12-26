import type { Instrumentation } from "next";

// Next waits for this before it answers, so the save happens later. Next also
// builds this file for its edge runtime, which has no Node modules. It leaves
// the import out of that build only if this check names the variable in full.
export async function onRequestError(
  ...args: Parameters<Instrumentation.onRequestError>
): Promise<void> {
  if (process.env["NEXT_RUNTIME"] !== "edge") {
    const { saveRequestError } = await import(
      "@/server/features/analytics/request-errors.ts"
    );
    saveRequestError(...args);
  }
}
