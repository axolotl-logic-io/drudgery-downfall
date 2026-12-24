import type { ReactNode } from "react";

// One Home widget's rendered body and the detail beside its name, both
// shown in its pinned card.
interface HomeWidgetView {
  readonly body: ReactNode;
  readonly detail: string;
}

export type { HomeWidgetView };
