import type { Route } from "next";
import type { ReactNode } from "react";

interface Breadcrumb {
  readonly label: string;
  readonly displayLabel?: ReactNode;
  readonly href?: Route;
  readonly details?: ReactNode;
  readonly action?: ReactNode;
}

export type { Breadcrumb };
