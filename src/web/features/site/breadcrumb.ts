import type { Route } from "next";
import type { ReactNode } from "react";

interface Breadcrumb {
  readonly label: string;
  readonly href?: Route;
  /** Whether the label as a heading needs the room of the links before it on a small phone. */
  readonly isWide?: boolean;
  readonly details?: ReactNode;
  readonly action?: ReactNode;
}

export type { Breadcrumb };
