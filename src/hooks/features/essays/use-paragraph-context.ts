import { z } from "zod";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type {
  ParagraphEditorView,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";
import { createBrowserPreferences } from "@/hooks/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";

const CONTEXT_MODE = z.enum(["none", "before", "after", "both", "all"]);
type ContextMode = z.infer<typeof CONTEXT_MODE>;
type ParagraphPlace = Pick<
  ParagraphEditorView,
  "current" | "paragraphs" | "index"
>;
const STORAGE_KEY = "essay-paragraph-context";

const preferences = createBrowserPreferences(
  (stored) => CONTEXT_MODE.safeParse(stored).data ?? "none",
);

// The paragraphs that a mode shows before and after the one being edited. Only
// the nearest ones are labelled as such.
function contextParagraphs(
  mode: ContextMode,
  { current, paragraphs, index }: ParagraphPlace,
): {
  readonly before: readonly ParagraphView[];
  readonly after: readonly ParagraphView[];
  readonly beforeLabel?: string;
  readonly afterLabel?: string;
} {
  const afterIndex = index + Number(current !== undefined);
  if (mode === "all") {
    return {
      before: paragraphs.slice(0, index),
      after: paragraphs.slice(afterIndex),
    };
  }
  let before: readonly ParagraphView[] = [];
  let after: readonly ParagraphView[] = [];
  if (mode === "before" || mode === "both") {
    before = paragraphs.slice(Math.max(index - 1, 0), index);
  }
  if (mode === "after" || mode === "both") {
    after = paragraphs.slice(afterIndex, afterIndex + 1);
  }
  return {
    before,
    after,
    beforeLabel: COPY.contextModes.before,
    afterLabel: COPY.contextModes.after,
  };
}

function useContextMode(): ContextMode {
  return useBrowserPreference(preferences, STORAGE_KEY);
}

function chooseContextMode(mode: ContextMode): void {
  preferences.write(STORAGE_KEY, mode);
}

export type { ContextMode, ParagraphPlace };
export { CONTEXT_MODE, chooseContextMode, contextParagraphs, useContextMode };
