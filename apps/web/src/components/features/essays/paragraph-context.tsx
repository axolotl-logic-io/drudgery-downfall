"use client";

import { type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import {
  CONTEXT_MODE,
  type ContextMode,
} from "@/hooks/features/essays/use-paragraph-context.ts";
import { paragraphText } from "@/util/features/essays/paragraph.ts";

function ContextChoice({
  choice,
  selected,
  select,
}: {
  readonly choice: ContextMode;
  readonly selected: boolean;
  readonly select: (mode: ContextMode) => void;
}): JSX.Element {
  const choose = useCallback((): void => {
    select(choice);
  }, [choice, select]);
  return (
    <Button
      className="justify-start text-start"
      variant="secondary"
      pressed={selected}
      onClick={choose}
    >
      {selected === true && <Icon name="check" />}
      {COPY.contextModes[choice]}
    </Button>
  );
}

function ContextSheet({
  busy,
  open,
  onOpenChange,
  mode,
  select,
}: {
  readonly busy: boolean;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mode: ContextMode;
  readonly select: (mode: ContextMode) => void;
}): JSX.Element {
  return (
    <FormDialog
      sheet={true}
      title={COPY.contextTitle}
      closeLabel={COPY.close}
      trigger={
        <Button size="sm" variant="secondary" disabled={busy} icon="sidebar">
          {COPY.context}
        </Button>
      }
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="grid gap-1.5">
        {CONTEXT_MODE.options.map((choice) => (
          <ContextChoice
            key={choice}
            choice={choice}
            selected={mode === choice}
            select={select}
          />
        ))}
      </div>
    </FormDialog>
  );
}

function ContextParagraph({
  paragraph,
  position,
  busy,
  open,
}: {
  readonly paragraph: ParagraphView;
  readonly position: string | undefined;
  readonly busy: boolean;
  readonly open: (paragraph: ParagraphView) => void;
}): JSX.Element {
  const select = useCallback((): void => {
    open(paragraph);
  }, [open, paragraph]);
  const section = paragraph.section ?? COPY.root;
  let label = section;
  if (position !== undefined) {
    label = COPY.contextSection(position, section);
  }
  return (
    <Button
      variant="excerpt"
      className="block"
      disabled={busy}
      onClick={select}
    >
      <span className="font-heading text-sm italic">{label}</span>
      <span className="block text-sm leading-relaxed whitespace-pre-wrap">
        {paragraphText(paragraph)}
      </span>
    </Button>
  );
}

export { ContextParagraph, ContextSheet };
