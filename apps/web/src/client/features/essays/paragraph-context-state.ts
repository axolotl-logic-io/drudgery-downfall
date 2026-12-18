import { useCallback, useState } from "react";
import { z } from "zod";
import { createBrowserPreferences } from "@/client/shared/browser-preferences.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import type {
  ParagraphEditorView,
  ParagraphView,
} from "@/shared/presentation/essays/paragraph.ts";

const CONTEXT_MODE = z.enum(["none", "before", "after", "both", "all"]);
type ContextMode = z.infer<typeof CONTEXT_MODE>;
const STORAGE_KEY = "essay-paragraph-context";

const preferences = createBrowserPreferences(
  (stored) => CONTEXT_MODE.safeParse(stored).data ?? "none",
  "silent",
);

function readContext(): ContextMode {
  return preferences.decode(preferences.snapshot(STORAGE_KEY));
}

function rememberContext(mode: ContextMode): void {
  preferences.write(STORAGE_KEY, mode);
}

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

function useParagraphContext(
  { current, paragraphs, index }: ParagraphEditorView,
  hydrated: boolean,
): ParagraphContext {
  const [context, setContext] = useState<ContextMode | undefined>(undefined);
  const [sheet, setSheet] = useState(false);
  let previous: ParagraphView | undefined;
  if (index > 0) {
    previous = paragraphs.at(index - 1);
  }
  let afterIndex = index;
  if (current !== undefined) {
    afterIndex += 1;
  }
  const next = paragraphs.at(afterIndex);
  let mode = context ?? "none";
  if (context === undefined && hydrated) {
    mode = readContext();
  }

  const selectContext = useCallback((choice: ContextMode): void => {
    setContext(choice);
    rememberContext(choice);
    setSheet(false);
  }, []);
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

export type { ContextMode };
export { CONTEXT_MODE, readContext, rememberContext, useParagraphContext };
