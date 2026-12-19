import type { ReactNode } from "react";

// One Home section's rendered body and size label, shown inside its pinned card
// or listed in All sections.
interface HomeSectionView {
  readonly body: ReactNode;
  readonly size: string;
}

export type { HomeSectionView };
