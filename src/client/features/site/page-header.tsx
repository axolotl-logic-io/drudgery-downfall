"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX, ReactNode } from "react";
import { PanelLabel, PanelRule } from "@/client/base/panel-section.tsx";
import { HeaderPanelControl } from "@/client/features/site/header-panel-control.tsx";
import { PageChangeBand } from "@/client/features/site/page-change-band.tsx";
import {
  BADLANDS_PLACE,
  GRIMOIRES_PLACE,
  TIMER_PLACE,
} from "@/client/features/site/places.ts";
import { PanelLink } from "@/client/features/site/site-panel.tsx";
import { TimerPanel } from "@/client/features/timer/timer-panel.tsx";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import {
  HOME_PATH,
  PRIORITIES_PATH,
  SETTINGS_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/shared/constants/routes.ts";

interface PanelPage {
  readonly href: string;
  readonly icon?: ComponentProps<typeof PanelLink>["icon"];
  readonly label:
    | "home.heading"
    | "grimoiresPage.name"
    | "priorities.heading"
    | "timer.heading"
    | "fights.badlands"
    | "settings.heading"
    | "login.signUpLink"
    | "signup.signInLink";
  readonly opens: "anyone" | "signed-in" | "signed-out" | "prioritize-on";
}

const PLACES: readonly PanelPage[] = [
  { href: HOME_PATH, label: "home.heading", opens: "signed-in" },
  { ...GRIMOIRES_PLACE, opens: "signed-in" },
  { ...TIMER_PLACE, opens: "anyone" },
  { ...BADLANDS_PLACE, opens: "signed-in" },
  {
    href: PRIORITIES_PATH,
    icon: "scale",
    label: "priorities.heading",
    opens: "prioritize-on",
  },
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
  isPrioritizeOn = false,
  quickAdd,
}: {
  readonly signedIn: boolean;
  readonly isPrioritizeOn?: boolean;
  readonly quickAdd?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const reader: PanelPage["opens"] = signedIn ? "signed-in" : "signed-out";
  function isShown({ opens }: PanelPage): boolean {
    if (opens === "prioritize-on") {
      return isPrioritizeOn;
    }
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
                <PanelLink href={page.href} icon={page.icon}>
                  {t(page.label)}
                </PanelLink>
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
