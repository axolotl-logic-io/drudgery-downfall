"use client";

import { type ComponentProps, type JSX, useId } from "react";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import { PinnedTiles } from "@/components/features/pins/pinned-tiles.tsx";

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
