import { useState } from "react";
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
const STORAGE_KEY = "essay-paragraph-context";

const preferences = createBrowserPreferences(
  (stored) => CONTEXT_MODE.safeParse(stored).data ?? "none",
  "latest",
);

function contextParagraphs(
  mode: ContextMode,
  paragraphs: readonly ParagraphView[],
  beforeIndex: number,
  afterIndex: number,
): {
  readonly before: readonly ParagraphView[];
  readonly after: readonly ParagraphView[];
  readonly beforeLabel?: string;
  readonly afterLabel?: string;
} {
  if (mode === "all") {
    return {
      before: paragraphs.slice(0, beforeIndex),
      after: paragraphs.slice(afterIndex),
    };
  }
  let before: readonly ParagraphView[] = [];
  let after: readonly ParagraphView[] = [];
  if (mode === "before" || mode === "both") {
    before = paragraphs.slice(Math.max(beforeIndex - 1, 0), beforeIndex);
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

interface ParagraphContext {
  readonly previous: ParagraphView | undefined;
  readonly next: ParagraphView | undefined;
  readonly before: readonly ParagraphView[];
  readonly after: readonly ParagraphView[];
  readonly beforeLabel?: string;
  readonly afterLabel?: string;
  readonly contextMode: ContextMode;
  readonly contextOpen: boolean;
  readonly setContextOpen: (open: boolean) => void;
  readonly selectContext: (choice: ContextMode) => void;
}

function useParagraphContext({
  current,
  paragraphs,
  index,
}: ParagraphEditorView): ParagraphContext {
  const mode = useBrowserPreference(preferences, STORAGE_KEY);
  const [sheet, setSheet] = useState(false);
  const previous: ParagraphView | undefined =
    index > 0 ? paragraphs.at(index - 1) : undefined;
  let afterIndex = index;
  if (current !== undefined) {
    afterIndex += 1;
  }
  const next = paragraphs.at(afterIndex);

  function selectContext(choice: ContextMode): void {
    preferences.write(STORAGE_KEY, choice);
    setSheet(false);
  }
  return {
    previous,
    next,
    ...contextParagraphs(mode, paragraphs, index, afterIndex),
    contextMode: mode,
    contextOpen: sheet,
    setContextOpen: setSheet,
    selectContext,
  };
}

export type { ContextMode, ParagraphContext };
export { CONTEXT_MODE, useParagraphContext };
