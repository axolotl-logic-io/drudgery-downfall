"use client";

import { type JSX, type ReactNode, useId } from "react";
import { PinTable } from "@/client/shared/ui/pin-table.tsx";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import type {
  PassageSummary,
  PinChanger,
} from "@/shared/presentation/passages/passage-summary.ts";
import { FolioSection } from "@/shared/presentation/ui/folio-section.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";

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
          place="all-lists"
          pinned={new Set(pins)}
          onPin={onPin}
          rows={passages.map((folio) => ({
            id: folio.list.id,
            name: folio.list.name,
            glyph: <Icon name={`list-${folio.list.type}`} />,
            type: PASSAGES_COPY.kinds[folio.list.type],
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
