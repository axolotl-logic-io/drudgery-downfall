"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { EssayDock } from "@/components/features/essays/essay-dock.tsx";
import { ContextSheet } from "@/components/features/essays/paragraph-context.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphCitations } from "@/hooks/features/essays/use-paragraph-citations.ts";
import type { ParagraphContext } from "@/hooks/features/essays/use-paragraph-context.ts";

function ParagraphDock({
  busy,
  context: {
    previous,
    next,
    contextMode,
    contextOpen,
    setContextOpen,
    selectContext,
  },
  onMovePrevious,
  onMoveNext,
  onOpenPicker,
}: {
  readonly busy: boolean;
  readonly context: ParagraphContext;
  readonly onMovePrevious: () => void;
  readonly onMoveNext: () => void;
  readonly onOpenPicker: ParagraphCitations["openPicker"];
}): JSX.Element {
  return (
    <EssayDock label={COPY.paragraphDock} placement="fixed">
      <Button
        size="sm"
        docked={true}
        variant="secondary"
        disabled={busy || previous === undefined}
        onClick={onMovePrevious}
        icon="chevron-left"
      >
        {COPY.previous}
      </Button>
      <ContextSheet
        busy={busy}
        mode={contextMode}
        open={contextOpen}
        onOpenChange={setContextOpen}
        onChoose={selectContext}
      />
      <Button
        size="sm"
        docked={true}
        disabled={busy}
        onClick={onOpenPicker}
        icon="sparkle"
      >
        {COPY.cite}
      </Button>
      <Button
        size="sm"
        docked={true}
        variant="secondary"
        disabled={busy || next === undefined}
        onClick={onMoveNext}
        icon="chevron-right"
      >
        {COPY.next}
      </Button>
    </EssayDock>
  );
}

export { ParagraphDock };
