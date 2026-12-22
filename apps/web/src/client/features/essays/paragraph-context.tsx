"use client";

import { type JSX, type ReactElement, useCallback } from "react";
import {
  CONTEXT_MODE,
  type ContextMode,
} from "@/client/hooks/use-paragraph-context.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import {
  type ParagraphView,
  paragraphText,
} from "@/shared/presentation/essays/paragraph.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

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
  trigger,
  open,
  onOpenChange,
  mode,
  select,
}: {
  readonly trigger: ReactElement;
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
      trigger={trigger}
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
      variant="item"
      className="block border-line/50 border-s-2"
      disabled={busy}
      onClick={select}
    >
      <span className="font-heading text-sm italic">{label}</span>
      <span className="block whitespace-pre-wrap text-sm leading-relaxed">
        {paragraphText(paragraph)}
      </span>
    </Button>
  );
}

export { ContextParagraph, ContextSheet };
