"use client";

import type { JSX, ReactNode } from "react";
import { PanelLabel, PanelRule } from "@/components/base/panel-section.tsx";
import { HeaderPanelControl } from "@/components/features/site/header-panel-control.tsx";
import { PageChangeBand } from "@/components/features/site/page-change-band.tsx";
import {
  PanelLink,
  SitePanel,
} from "@/components/features/site/site-panel.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import {
  BADLANDS_PATH,
  GRIMOIRES_PATH,
  HOME_PATH,
  PROFILE_PATH,
  SETTINGS_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/constants/shared/routes.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

interface PanelPage {
  readonly href: string;
  readonly label: string;
  readonly opens: "anyone" | "signed-in" | "signed-out";
}

// The links in the site panel's two groups, in order, and who sees each.
const PLACES: readonly PanelPage[] = [
  { href: HOME_PATH, label: HOME_COPY.headerLink, opens: "signed-in" },
  { href: GRIMOIRES_PATH, label: GRIMOIRES_PAGE_COPY.name, opens: "signed-in" },
  { href: TIMER_PATH, label: TIMER_COPY.panelLink, opens: "anyone" },
  { href: BADLANDS_PATH, label: FIGHTS_COPY.badlands, opens: "signed-in" },
];
const YOU: readonly PanelPage[] = [
  { href: PROFILE_PATH, label: PROFILE_COPY.headerLink, opens: "signed-in" },
  { href: SETTINGS_PATH, label: SETTINGS_COPY.headerLink, opens: "signed-in" },
  { href: SIGN_UP_PATH, label: LOGIN_COPY.signUpLink, opens: "signed-out" },
  { href: SIGN_IN_PATH, label: SIGNUP_COPY.signInLink, opens: "signed-out" },
];

// The header is on every page once, so the ids of its groups' names are
// unique.
const GROUPS: readonly {
  readonly id: string;
  readonly label: string;
  readonly pages: readonly PanelPage[];
}[] = [
  {
    id: "site-panel-places",
    label: SITE_PANEL_COPY.placesLabel,
    pages: PLACES,
  },
  { id: "site-panel-you", label: SITE_PANEL_COPY.youLabel, pages: YOU },
];

// Quick Add, then the links that a signed-in user or a visitor sees.
function SiteLinks({
  signedIn,
  quickAdd,
}: {
  readonly signedIn: boolean;
  readonly quickAdd?: ReactNode;
}): JSX.Element {
  const reader: PanelPage["opens"] = signedIn ? "signed-in" : "signed-out";
  function isShown({ opens }: PanelPage): boolean {
    return opens === "anyone" || opens === reader;
  }
  return (
    <nav aria-label={SITE_PANEL_COPY.title} className="flex flex-col">
      {quickAdd}
      {GROUPS.map(({ id, label, pages }, index) => (
        <div className="flex flex-col" key={id}>
          {(index > 0 || quickAdd !== undefined) && <PanelRule />}
          <PanelLabel id={id}>{label}</PanelLabel>
          <ul aria-labelledby={id} className="flex flex-col">
            {pages.filter(isShown).map((page) => (
              <li key={page.href}>
                <PanelLink href={page.href}>{page.label}</PanelLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// Every page has a site panel, including public pages and the not-found
// page.
const VISITOR_PANEL: JSX.Element = (
  <SitePanel links={<SiteLinks signedIn={false} />} />
);

// The Focus Timer hides the header and trail, so its page shows only the Timer.
function PageHeader({
  panel = VISITOR_PANEL,
  trail,
  showTimerPanel = true,
  timerFocus = false,
  schedule,
}: {
  readonly panel?: ReactNode;
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
  readonly timerFocus?: boolean;
  readonly schedule?: { readonly name: string; readonly color: 0 | 1 | 2 };
}): JSX.Element {
  return (
    <header
      className="sticky top-0 z-(--z-header) shadow-raised"
      data-schedule-color={schedule?.color}
      hidden={timerFocus}
    >
      <PageChangeBand>
        {panel}
        {trail}
        {schedule !== undefined && (
          <span
            className="ms-auto me-(--trail-end) hidden max-w-1/3 shrink-0 truncate rounded-control border border-current/40 px-3 py-1 text-sm font-semibold sm:block"
            data-schedule-label=""
            title={schedule.name}
          >
            {schedule.name}
          </span>
        )}
        {showTimerPanel === true && <TimerSidePanel />}
        {/* The grimoire tab accepts clicks. Its host can outlive the active grimoire. */}
        <HeaderPanelControl className="pointer-events-none absolute inset-y-0 inset-e-0 empty:hidden has-[:is(button[data-side=right])]:w-panel-tab-width" />
      </PageChangeBand>
    </header>
  );
}

export { PageHeader, SiteLinks };
