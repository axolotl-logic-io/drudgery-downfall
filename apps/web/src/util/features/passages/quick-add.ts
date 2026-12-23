import { QUICK_ADD_MAX_LENGTH } from "@/constants/features/passages/passages.ts";
import type { QuickAddTextProblem } from "@/domain/features/passages/quick-add.ts";

// The typed text as it would be saved, trimmed, or why it can't be.
function checkQuickAddText(
  typed: string,
): { readonly text: string } | { readonly problem: QuickAddTextProblem } {
  const text = typed.trim();
  if (text.length === 0) {
    return { problem: "empty" };
  }
  if (text.length > QUICK_ADD_MAX_LENGTH) {
    return { problem: "too-long" };
  }
  return { text };
}

export { checkQuickAddText };
