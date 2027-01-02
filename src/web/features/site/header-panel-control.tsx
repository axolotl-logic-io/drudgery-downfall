"use client";

import { type JSX, type ReactNode, use, useCallback, useState } from "react";
import {
  createElementStore,
  HeaderPanelContext,
} from "@/web/features/site/header-panel-context.ts";

function HeaderPanelProvider({ children }: { readonly children: ReactNode }): JSX.Element {
  const [host] = useState(createElementStore);
  return (
    <HeaderPanelContext value={host}>
      <div data-header-shell="">{children}</div>
    </HeaderPanelContext>
  );
}

function HeaderPanelControl({ className }: { readonly className: string }): JSX.Element {
  const host = use(HeaderPanelContext);
  const register = useCallback(
    (element: HTMLDivElement | null): (() => void) | undefined => {
      if (element === null || host === null) {
        return undefined;
      }
      host.write(element);
      return (): void => {
        if (host.read() === element) {
          host.write(null);
        }
      };
    },
    [host],
  );
  return <div className={className} ref={register} />;
}

export { HeaderPanelControl, HeaderPanelProvider };
