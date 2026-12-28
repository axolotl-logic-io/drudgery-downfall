"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import type { PinChanger } from "@/web/features/passages/passage-summary.ts";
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
