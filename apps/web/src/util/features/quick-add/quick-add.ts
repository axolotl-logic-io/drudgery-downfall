import { QUICK_ADD_MAX } from "@/constants/features/passages/passages.ts";
import type { QuickAddTextProblem } from "@/domain/features/quick-add/quick-add.ts";
import { isWithinLength } from "@/domain/shared/one-line-text.ts";

// The typed text as it would be saved, trimmed, or why it can't be.
function checkQuickAddText(
  typed: string,
): { readonly text: string } | { readonly problem: QuickAddTextProblem } {
  const text = typed.trim();
  if (text.length === 0) {
    return { problem: "empty" };
  }
  if (!isWithinLength(text, QUICK_ADD_MAX)) {
    return { problem: "too-long" };
  }
  return { text };
}

export { checkQuickAddText };
