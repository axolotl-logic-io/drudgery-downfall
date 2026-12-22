"use client";

import { type ComponentProps, type JSX, useId } from "react";
import { PinnedTiles } from "@/client/shared/ui/pinned-tiles.tsx";
import { FolioSection } from "@/shared/presentation/ui/folio-section.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";

// A page's pinned cards under their heading, or the empty notice when
// there are none.
function PinnedSection({
  id,
  title,
  empty,
  tiles,
  onMove,
}: Omit<ComponentProps<typeof PinnedTiles>, "label"> & {
  readonly id?: string;
  readonly title: string;
  readonly empty: string | undefined;
}): JSX.Element {
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId} id={id}>
      <SectionHead id={headingId} title={title} />
      {tiles.length === 0 && empty !== undefined && <Notice>{empty}</Notice>}
      {tiles.length > 0 && (
        <PinnedTiles label={title} onMove={onMove} tiles={tiles} />
      )}
    </FolioSection>
  );
}

export { PinnedSection };
