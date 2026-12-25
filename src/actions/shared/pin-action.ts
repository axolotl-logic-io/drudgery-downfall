import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { PinResult } from "@/domain/shared/pins.ts";

function pinAction(
  write: () => Promise<PinResult>,
  queryFailed: string,
): Promise<ActionResult> {
  return refuseAppError(
    async (): Promise<ActionResult> => ({
      kind: (await write()) === "missing" ? "problem" : "saved",
    }),
    (text) => ({ kind: "problem", text }),
    queryFailed,
  );
}

export { pinAction };
