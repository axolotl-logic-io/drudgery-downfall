import type { ActionResult, SavedAction, ShownProblem } from "@/domain/shared/action-result.ts";
import { attempt } from "@/web/shared/attempt.ts";

async function answer<Saved extends SavedAction>(
  send: () => Promise<ActionResult<Saved>>,
  failed: string,
  onThrow?: () => void,
): Promise<Saved | ShownProblem> {
  const result = await attempt(send, onThrow);
  if (result === "failed") {
    return { kind: "problem", text: failed };
  }
  return result.kind === "saved" ? result : { ...result, text: result.text ?? failed };
}

export { answer };
