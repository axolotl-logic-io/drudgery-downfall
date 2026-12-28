"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect } from "react";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import { Button } from "@/web/base/button.tsx";
import { reportShownError } from "@/web/features/analytics/error-tracking.ts";
import { PageHeader } from "@/web/features/site/page-header.tsx";
import { TIMER_PLACE } from "@/web/features/site/places.ts";
import { PanelLink, SitePanel } from "@/web/features/site/site-panel.tsx";

export default function HeaderError({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  const t = useTranslations();
  useEffect(() => {
    reportShownError(error);
  }, [error]);
  return (
    <PageHeader
      panel={
        <SitePanel
          links={
            <nav aria-label={t("sitePanel.title")} className="flex flex-col">
              <PanelLink href={HOME_PATH}>{t("home.heading")}</PanelLink>
              <PanelLink href={TIMER_PLACE.href} icon={TIMER_PLACE.icon}>
                {t(TIMER_PLACE.label)}
              </PanelLink>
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
