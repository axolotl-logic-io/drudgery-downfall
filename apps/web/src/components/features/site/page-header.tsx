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
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

// The ids of the site panel's two groups' names. The header is on every
// page once, so they are unique.
const PLACES_LABEL_ID = "site-panel-places";
const YOU_LABEL_ID = "site-panel-you";

// The places in the site panel, in order, and who may open each: anyone or
// a signed-in user.
const PLACES: readonly {
  readonly href: string;
  readonly label: string;
  readonly opens: "anyone" | "signed-in";
}[] = [
  { href: "/", label: HOME_COPY.headerLink, opens: "signed-in" },
  { href: GRIMOIRES_PATH, label: GRIMOIRES_PAGE_COPY.name, opens: "signed-in" },
  { href: "/timer", label: TIMER_COPY.panelLink, opens: "anyone" },
  { href: "/badlands", label: FIGHTS_COPY.badlands, opens: "signed-in" },
];

// Visitors see public places. Signed-in users see all places.
function Places({ signedIn }: { readonly signedIn: boolean }): JSX.Element {
  const shown = PLACES.filter(({ opens }) => signedIn || opens === "anyone");
  return (
    <>
      <PanelLabel id={PLACES_LABEL_ID}>
        {SITE_PANEL_COPY.placesLabel}
      </PanelLabel>
      <ul aria-labelledby={PLACES_LABEL_ID} className="flex flex-col">
        {shown.map(({ href, label }) => (
          <li key={href}>
            <PanelLink href={href}>{label}</PanelLink>
          </li>
        ))}
      </ul>
    </>
  );
}

// Quick Add, then signed-in destinations, grouped into Places and You.
function AccountLinks({
  quickAdd,
}: {
  readonly quickAdd?: ReactNode;
}): JSX.Element {
  return (
    <nav aria-label={SITE_PANEL_COPY.title} className="flex flex-col">
      {quickAdd}
      {quickAdd !== undefined && <PanelRule />}
      <Places signedIn={true} />
      <PanelRule />
      <PanelLabel id={YOU_LABEL_ID}>{SITE_PANEL_COPY.youLabel}</PanelLabel>
      <ul aria-labelledby={YOU_LABEL_ID} className="flex flex-col">
        <li>
          <PanelLink href="/profile">{PROFILE_COPY.headerLink}</PanelLink>
        </li>
        <li>
          <PanelLink href="/settings">{SETTINGS_COPY.headerLink}</PanelLink>
        </li>
      </ul>
    </nav>
  );
}

// Public destinations and account links for visitors.
function VisitorLinks(): JSX.Element {
  return (
    <nav aria-label={SITE_PANEL_COPY.title} className="flex flex-col">
      <Places signedIn={false} />
      <PanelRule />
      <PanelLabel id={YOU_LABEL_ID}>{SITE_PANEL_COPY.youLabel}</PanelLabel>
      <ul aria-labelledby={YOU_LABEL_ID} className="flex flex-col">
        <li>
          <PanelLink href="/signup">{LOGIN_COPY.signUpLink}</PanelLink>
        </li>
        <li>
          <PanelLink href="/login">{SIGNUP_COPY.signInLink}</PanelLink>
        </li>
      </ul>
    </nav>
  );
}

// Every page has a site panel, including public pages and the not-found
// page.
const VISITOR_PANEL: JSX.Element = <SitePanel links={<VisitorLinks />} />;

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
        <HeaderPanelControl className="pointer-events-none absolute inset-y-0 end-0 empty:hidden has-[:is(button[data-side=right])]:w-panel-tab-width" />
      </PageChangeBand>
    </header>
  );
}

export { AccountLinks, PageHeader, VisitorLinks };
