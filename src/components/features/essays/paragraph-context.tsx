"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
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
  const t = useTranslations();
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
      {t(`essay.contextModes.${choice}`)}
    </Button>
  );
}

function ContextSheet({ busy }: { readonly busy: boolean }): JSX.Element {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const mode = useContextMode();
  function choose(choice: ContextMode): void {
    chooseContextMode(choice);
    setOpen(false);
  }
  return (
    <FormDialog
      sheet={true}
      title={t("essay.contextTitle")}
      closeLabel={t("essay.close")}
      trigger={
        <Button
          size="sm"
          docked={true}
          variant="secondary"
          disabled={busy}
          icon="sidebar"
        >
          {t("essay.context")}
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
  const t = useTranslations();
  function select(): void {
    onOpen(paragraph);
  }
  const section = paragraph.section ?? t("essay.noSection");
  const label =
    position === undefined
      ? section
      : t("essay.contextSection", { position, section });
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
  const t = useTranslations();
  const { before, after, beforeLabel, afterLabel } = contextParagraphs(
    t,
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
