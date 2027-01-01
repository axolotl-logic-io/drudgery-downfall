import type { JSX, ReactNode } from "react";
import { ExperienceFeedback } from "@/web/features/experience/experience-feedback.tsx";
import { HeaderPanelProvider } from "@/web/features/site/header-panel-control.tsx";
import { PageFrame } from "@/web/features/site/page-frame.tsx";

/** A whole page of the site: its header, and what the page shows below it. */
function PageShell({
  header,
  children,
}: {
  readonly header: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <HeaderPanelProvider>
      <ExperienceFeedback>{header}</ExperienceFeedback>
      <main className="flex flex-1 flex-col" tabIndex={-1}>
        <PageFrame>{children}</PageFrame>
      </main>
    </HeaderPanelProvider>
  );
}

export { PageShell };
