"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import type {
  PassageSummary,
  PinChanger,
} from "@/components/features/passages/passage-summary.ts";
import { PinTable } from "@/components/features/pins/pin-table.tsx";
import type { PassageId } from "@/domain/features/passages/passage.ts";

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
      <SectionHead
        id={headingId}
        title={t("grimoireOverview.allPassages.title")}
      />
      {passages.length === 0 && (
        <Notice>
          {t("grimoireOverview.allPassages.none", {
            button: t("grimoireOverview.allPassages.newPassage"),
          })}
        </Notice>
      )}
      {passages.length > 0 && (
        <PinTable
          labelledBy={headingId}
          place="all-passages"
          pinned={new Set(pins)}
          onPin={onPin}
          rows={passages.map((folio) => ({
            id: folio.passage.id,
            name: folio.passage.name,
            glyph: <Icon name={`list-${folio.passage.type}`} />,
            type: t(`passages.kinds.${folio.passage.type}`),
            href: folio.href,
          }))}
        />
      )}
      <div className="flex flex-wrap items-center justify-end gap-x-3">
        {newPassage}
      </div>
    </FolioSection>
  );
}

export { AllPassagesTable };
