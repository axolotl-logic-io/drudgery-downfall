"use client";

import type { JSX } from "react";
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
  onChoose,
}: {
  readonly choice: ContextMode;
  readonly selected: boolean;
  readonly onChoose: (mode: ContextMode) => void;
}): JSX.Element {
  function choose(): void {
    onChoose(choice);
  }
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
  onChoose,
}: {
  readonly busy: boolean;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mode: ContextMode;
  readonly onChoose: (mode: ContextMode) => void;
}): JSX.Element {
  return (
    <FormDialog
      sheet={true}
      title={COPY.contextTitle}
      closeLabel={COPY.close}
      trigger={
        <Button
          size="sm"
          docked={true}
          variant="secondary"
          disabled={busy}
          icon="sidebar"
        >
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
            onChoose={onChoose}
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
  onOpen,
}: {
  readonly paragraph: ParagraphView;
  readonly position: string | undefined;
  readonly busy: boolean;
  readonly onOpen: (paragraph: ParagraphView) => void;
}): JSX.Element {
  function select(): void {
    onOpen(paragraph);
  }
  const section = paragraph.section ?? COPY.noSection;
  const label =
    position === undefined ? section : COPY.contextSection(position, section);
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
