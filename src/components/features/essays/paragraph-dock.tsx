"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { EssayDock } from "@/components/features/essays/essay-dock.tsx";
import { ContextSheet } from "@/components/features/essays/paragraph-context.tsx";
import type { ParagraphCitations } from "@/hooks/features/essays/use-paragraph-citations.ts";
import {
  contextParagraphs,
  type ParagraphPlace,
} from "@/hooks/features/essays/use-paragraph-context.ts";
import type { Destination } from "@/hooks/features/essays/use-paragraph-draft.ts";

function ParagraphDock({
  view,
  busy,
  onMove,
  onOpenPicker,
}: {
  readonly view: ParagraphPlace;
  readonly busy: boolean;
  readonly onMove: (destination: Destination) => void;
  readonly onOpenPicker: ParagraphCitations["openPicker"];
}): JSX.Element {
  const t = useTranslations();
  const {
    before: [previous],
    after: [next],
  } = contextParagraphs(t, "both", view);
  function movePrevious(): void {
    if (previous !== undefined) {
      onMove({ kind: "previous", id: previous.id });
    }
  }
  function moveNext(): void {
    if (next !== undefined) {
      onMove({ kind: "next", id: next.id });
    }
  }
  return (
    <EssayDock label={t("essay.paragraphDock")} placement="fixed">
      <Button
        size="sm"
        docked={true}
        variant="secondary"
        disabled={busy || previous === undefined}
        onClick={movePrevious}
        icon="chevron-left"
      >
        {t("essay.previous")}
      </Button>
      <ContextSheet busy={busy} />
      <Button
        size="sm"
        docked={true}
        disabled={busy}
        onClick={onOpenPicker}
        icon="sparkle"
      >
        {t("essay.cite")}
      </Button>
      <Button
        size="sm"
        docked={true}
        variant="secondary"
        disabled={busy || next === undefined}
        onClick={moveNext}
        icon="chevron-right"
      >
        {t("essay.next")}
      </Button>
    </EssayDock>
  );
}

export { ParagraphDock };
