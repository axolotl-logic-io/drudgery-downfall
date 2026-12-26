"use client";

import { type ComponentProps, type JSX, useId } from "react";
import { FolioSection } from "@/client/base/folio-section.tsx";
import { Notice } from "@/client/base/form-message.tsx";
import { SectionHead } from "@/client/base/section-head.tsx";
import { PinnedTiles } from "@/client/features/pins/pinned-tiles.tsx";

function PinnedSection({
  title,
  empty,
  tiles,
  onMove,
}: Omit<ComponentProps<typeof PinnedTiles>, "label"> & {
  readonly title: string;
  readonly empty: string | undefined;
}): JSX.Element {
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId}>
      <SectionHead id={headingId} title={title} />
      {tiles.length === 0 && empty !== undefined && <Notice>{empty}</Notice>}
      {tiles.length > 0 && (
        <PinnedTiles label={title} onMove={onMove} tiles={tiles} />
      )}
    </FolioSection>
  );
}

export { PinnedSection };
