import type { Route } from "next";
import type { ReactNode } from "react";

interface NewPassageZotero {
  readonly href: Route;
  readonly back: Route;
  readonly setup: ReactNode | undefined;
}

export type { NewPassageZotero };
