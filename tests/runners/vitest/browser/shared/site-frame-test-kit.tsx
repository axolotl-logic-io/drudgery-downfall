import type { JSX } from "react";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import { SiteHeader } from "@/components/features/site/site-header.tsx";

import { inPageFrame } from "./page-frame-test-kit.tsx";

async function inSiteFrame(
  content: JSX.Element,
  header?: JSX.Element,
): Promise<JSX.Element> {
  return (
    <HeaderPanelProvider>
      {header ?? (await SiteHeader())}
      {inPageFrame(content)}
    </HeaderPanelProvider>
  );
}

export { inSiteFrame };
