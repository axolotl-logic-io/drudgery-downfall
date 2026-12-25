"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { PanelLabel, PanelRule } from "@/components/base/panel-section.tsx";
import { HeaderPanelControl } from "@/components/features/site/header-panel-control.tsx";
import { PageChangeBand } from "@/components/features/site/page-change-band.tsx";
import { PanelLink } from "@/components/features/site/site-panel.tsx";
import { TimerPanel } from "@/components/features/timer/timer-panel.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import {
  BADLANDS_PATH,
  GRIMOIRES_PATH,
  HOME_PATH,
  SETTINGS_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/constants/shared/routes.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface PanelPage {
  readonly href: string;
  readonly label:
    | "home.heading"
    | "grimoiresPage.name"
    | "timer.heading"
    | "fights.badlands"
    | "settings.heading"
    | "login.signUpLink"
    | "signup.signInLink";
  readonly opens: "anyone" | "signed-in" | "signed-out";
}

const PLACES: readonly PanelPage[] = [
  { href: HOME_PATH, label: "home.heading", opens: "signed-in" },
  { href: GRIMOIRES_PATH, label: "grimoiresPage.name", opens: "signed-in" },
  { href: TIMER_PATH, label: "timer.heading", opens: "anyone" },
  { href: BADLANDS_PATH, label: "fights.badlands", opens: "signed-in" },
];
const YOU: readonly PanelPage[] = [
  { href: SETTINGS_PATH, label: "settings.heading", opens: "signed-in" },
  { href: SIGN_UP_PATH, label: "login.signUpLink", opens: "signed-out" },
  { href: SIGN_IN_PATH, label: "signup.signInLink", opens: "signed-out" },
];

const GROUPS: readonly {
  readonly id: string;
  readonly label: "sitePanel.placesLabel" | "sitePanel.youLabel";
  readonly pages: readonly PanelPage[];
}[] = [
  {
    id: "site-panel-places",
    label: "sitePanel.placesLabel",
    pages: PLACES,
  },
  { id: "site-panel-you", label: "sitePanel.youLabel", pages: YOU },
];

function SiteLinks({
  signedIn,
  quickAdd,
}: {
  readonly signedIn: boolean;
  readonly quickAdd?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const reader: PanelPage["opens"] = signedIn ? "signed-in" : "signed-out";
  function isShown({ opens }: PanelPage): boolean {
    return opens === "anyone" || opens === reader;
  }
  return (
    <nav aria-label={t("sitePanel.title")} className="flex flex-col">
      {quickAdd}
      {GROUPS.map(({ id, label, pages }, index) => (
        <div className="flex flex-col" key={id}>
          {(index > 0 || quickAdd !== undefined) && <PanelRule />}
          <PanelLabel id={id}>{t(label)}</PanelLabel>
          <ul aria-labelledby={id} className="flex flex-col">
            {pages.filter(isShown).map((page) => (
              <li key={page.href}>
                <PanelLink href={page.href}>{t(page.label)}</PanelLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function PageHeader({
  panel,
  trail,
  showTimerPanel = true,
  grimoireId,
  timerFocus = false,
}: {
  readonly panel: ReactNode;
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
  readonly grimoireId?: GrimoireId | undefined;
  readonly timerFocus?: boolean;
}): JSX.Element {
  return (
    <header
      className="sticky top-0 z-(--z-header) shadow-raised"
      hidden={timerFocus}
    >
      <PageChangeBand>
        {panel}
        {trail}
        {showTimerPanel === true && <TimerPanel grimoireId={grimoireId} />}
        <HeaderPanelControl className="pointer-events-none absolute inset-y-0 inset-e-0 empty:hidden has-[:is(button[data-side=right])]:w-panel-tab-width" />
      </PageChangeBand>
    </header>
  );
}

export { PageHeader, SiteLinks };
