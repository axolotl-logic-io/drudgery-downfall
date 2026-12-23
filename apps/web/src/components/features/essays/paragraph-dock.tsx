"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphCitations } from "@/hooks/features/essays/use-paragraph-citations.ts";
import type { ParagraphContext } from "@/hooks/features/essays/use-paragraph-context.ts";
import { EssayDock } from "./essay-dock.tsx";
import { ContextSheet } from "./paragraph-context.tsx";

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
  movePrevious,
  moveNext,
  openPicker,
}: {
  readonly busy: boolean;
  readonly context: ParagraphContext;
  readonly movePrevious: () => void;
  readonly moveNext: () => void;
  readonly openPicker: ParagraphCitations["openPicker"];
}): JSX.Element {
  return (
    <EssayDock label={COPY.paragraphDock} paragraph={true}>
      <Button
        size="sm"
        variant="secondary"
        disabled={busy || previous === undefined}
        onClick={movePrevious}
        icon="chevron-left"
      >
        {COPY.previous}
      </Button>
      <ContextSheet
        busy={busy}
        mode={contextMode}
        open={contextOpen}
        onOpenChange={setContextOpen}
        select={selectContext}
      />
      <Button size="sm" disabled={busy} onClick={openPicker} icon="sparkle">
        {COPY.cite}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={busy || next === undefined}
        onClick={moveNext}
        icon="chevron-right"
      >
        {COPY.next}
      </Button>
    </EssayDock>
  );
}

export { ParagraphDock };
