"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { PageHeader } from "@/components/features/site/page-header.tsx";
import {
  PanelLink,
  SitePanel,
} from "@/components/features/site/site-panel.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";

export default function HeaderError({
  retry,
}: {
  readonly retry: () => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <PageHeader
      panel={
        <SitePanel
          links={
            <nav aria-label={t("sitePanel.title")} className="flex flex-col">
              <PanelLink href={HOME_PATH}>{t("home.heading")}</PanelLink>
              <PanelLink href={TIMER_PATH}>{t("timer.heading")}</PanelLink>
            </nav>
          }
        />
      }
      trail={
        <div className="ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center gap-3 max-trail-compact:ms-trail-compact-inset lg:trail-site-docked:ms-trail-docked-start">
          <p>{t("problems.errorHeading")}</p>
          <Button size="sm" variant="secondary" onClick={retry}>
            {t("problems.retry")}
          </Button>
        </div>
      }
    />
  );
}
