import { unstable_rethrow } from "next/navigation";
import type {
  ActionProblem,
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";

// What a Server Action answers. failed is the problem's text when the answer
// gives no reason, or when none comes, such as when the connection drops.
// onThrow runs before an error that Next handles, such as a redirect to sign
// in, passes through.
async function answer<Saved extends SavedAction>(
  send: () => Promise<ActionResult<Saved>>,
  failed: string,
  onThrow?: () => void,
): Promise<Saved | Required<ActionProblem>> {
  try {
    const result = await send();
    return result.kind === "saved"
      ? result
      : { kind: "problem", text: result.text ?? failed };
  } catch (error) {
    onThrow?.();
    unstable_rethrow(error);
    return { kind: "problem", text: failed };
  }
}

export { answer };
