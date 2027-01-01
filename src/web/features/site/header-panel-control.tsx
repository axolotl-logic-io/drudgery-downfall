"use client";

import { type JSX, type ReactNode, use, useCallback, useState } from "react";
import {
  createHeaderPanelElements,
  HeaderPanelContext,
} from "@/web/features/site/header-panel-context.ts";

function HeaderPanelProvider({ children }: { readonly children: ReactNode }): JSX.Element {
  const [elements] = useState(createHeaderPanelElements);
  const registerShell = useCallback(
    (element: HTMLDivElement | null): void => {
      elements.shell.write(element);
    },
    [elements],
  );
  return (
    <HeaderPanelContext value={elements}>
      <div data-header-shell="" ref={registerShell}>
        {children}
      </div>
    </HeaderPanelContext>
  );
}

function HeaderPanelControl({ className }: { readonly className: string }): JSX.Element {
  const host = use(HeaderPanelContext)?.host;
  const register = useCallback(
    (element: HTMLDivElement | null): (() => void) | undefined => {
      if (element === null || host === undefined) {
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
