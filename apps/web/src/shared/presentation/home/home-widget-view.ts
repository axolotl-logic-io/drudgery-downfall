import type { ReactNode } from "react";

// One Home widget's rendered body and size label, shown inside its pinned card
// or listed in All widgets.
interface HomeWidgetView {
  readonly body: ReactNode;
  readonly size: string;
}

export type { HomeWidgetView };
