"use client";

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
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.allPassages =
  GRIMOIRE_OVERVIEW_COPY.allPassages;

// Every passage of the grimoire, under its pinned passages, as a pin table,
// each name linked to its Passage page. newPassage is New passage, under
// the table.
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
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId}>
      <SectionHead id={headingId} title={COPY.title} />
      {passages.length === 0 && <Notice>{COPY.none}</Notice>}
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
            type: PASSAGES_COPY.kinds[folio.passage.type],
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
