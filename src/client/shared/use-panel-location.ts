"use client";

import {
  type ReadonlyURLSearchParams,
  usePathname,
  useSearchParams,
} from "next/navigation";

function panelLocation(
  pathname: string | null,
  search: ReadonlyURLSearchParams | null,
): string {
  return `${pathname ?? ""}?${search?.toString() ?? ""}`;
}

function usePanelLocation(): string {
  return panelLocation(usePathname(), useSearchParams());
}

export { usePanelLocation };
