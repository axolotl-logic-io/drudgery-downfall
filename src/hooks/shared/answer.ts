import type {
  ActionProblem,
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import { attempt } from "@/hooks/shared/attempt.ts";

// What a Server Action answers. failed is the problem's text when the answer
// gives no reason, or when none comes.
async function answer<Saved extends SavedAction>(
  send: () => Promise<ActionResult<Saved>>,
  failed: string,
  onThrow?: () => void,
): Promise<Saved | Required<ActionProblem>> {
  const result = await attempt(send, onThrow);
  if (result === "failed") {
    return { kind: "problem", text: failed };
  }
  return result.kind === "saved"
    ? result
    : { kind: "problem", text: result.text ?? failed };
}

export { answer };
