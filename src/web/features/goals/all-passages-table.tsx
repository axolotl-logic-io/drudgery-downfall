"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { type PinChanger, passageTotal } from "@/web/features/passages/passage-summary.ts";
import { PinTable } from "@/web/features/pins/pin-table.tsx";

function AllPassagesTable({
  passages,
  pins,
  onPin,
  newPassage,
}: {
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassageId[];
  readonly onPin: PinChanger;
  readonly newPassage: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId}>
      <SectionHead id={headingId} title={t("goalOverview.allPassages.title")} />
      <PinTable
        labelledBy={headingId}
        place="all-passages"
        pinned={new Set(pins)}
        onPin={onPin}
        rows={passages.map((folio) => ({
          id: folio.passage.id,
          name: passageName(t, folio.passage),
          glyph: <Icon name={`list-${folio.passage.type}`} />,
          // The name of a collection already says what it holds.
          type: folio.passage.name === null ? undefined : t(`passages.kinds.${folio.passage.type}`),
          href: folio.href,
          shows: passageTotal(t, folio),
        }))}
      />
      <div className="flex flex-wrap items-center justify-end gap-x-3">{newPassage}</div>
    </FolioSection>
  );
}

export { AllPassagesTable };
