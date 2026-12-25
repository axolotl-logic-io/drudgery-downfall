"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { PageHeader } from "@/components/features/site/page-header.tsx";
import {
  PanelLink,
  SitePanel,
} from "@/components/features/site/site-panel.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

export default function HeaderError({
  retry,
}: {
  readonly retry: () => void;
}): JSX.Element {
  return (
    <PageHeader
      panel={
        <SitePanel
          links={
            <nav aria-label={SITE_PANEL_COPY.title} className="flex flex-col">
              <PanelLink href={HOME_PATH}>{HOME_COPY.headerLink}</PanelLink>
              <PanelLink href={TIMER_PATH}>{TIMER_COPY.heading}</PanelLink>
            </nav>
          }
        />
      }
      trail={
        <div className="ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center gap-3 max-trail-compact:ms-trail-compact-inset lg:trail-site-docked:ms-trail-docked-start">
          <p>{PROBLEMS_COPY.errorHeading}</p>
          <Button size="sm" variant="secondary" onClick={retry}>
            {PROBLEMS_COPY.retry}
          </Button>
        </div>
      }
    />
  );
}
