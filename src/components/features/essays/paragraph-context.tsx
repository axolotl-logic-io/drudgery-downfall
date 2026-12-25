"use client";

import { type JSX, type ReactNode, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import {
  CONTEXT_MODE,
  type ContextMode,
  chooseContextMode,
  contextParagraphs,
  type ParagraphPlace,
  useContextMode,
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

// Chooses which paragraphs show around the one being edited.
function ContextSheet({ busy }: { readonly busy: boolean }): JSX.Element {
  const [open, setOpen] = useState(false);
  const mode = useContextMode();
  function choose(choice: ContextMode): void {
    chooseContextMode(choice);
    setOpen(false);
  }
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
      onOpenChange={setOpen}
    >
      <div className="grid gap-1.5">
        {CONTEXT_MODE.options.map((choice) => (
          <ContextChoice
            key={choice}
            choice={choice}
            selected={mode === choice}
            onChoose={choose}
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

// The paragraphs that the user chose to see, around the one being edited.
function SurroundingParagraphs({
  view,
  busy,
  onOpen,
  children,
}: {
  readonly view: ParagraphPlace;
  readonly busy: boolean;
  readonly onOpen: (paragraph: ParagraphView) => void;
  readonly children: ReactNode;
}): JSX.Element {
  const { before, after, beforeLabel, afterLabel } = contextParagraphs(
    useContextMode(),
    view,
  );
  return (
    <>
      {before.map((paragraph) => (
        <ContextParagraph
          key={paragraph.id}
          paragraph={paragraph}
          position={beforeLabel}
          busy={busy}
          onOpen={onOpen}
        />
      ))}
      {children}
      {after.map((paragraph) => (
        <ContextParagraph
          key={paragraph.id}
          paragraph={paragraph}
          position={afterLabel}
          busy={busy}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}

export { ContextParagraph, ContextSheet, SurroundingParagraphs };
