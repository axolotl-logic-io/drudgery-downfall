import type { Route } from "next";
import Link from "next/link";
import type { JSX } from "react";
import { GRIMOIRES_PATH } from "@/shared/domain/routes.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

// The places Home links to, in order.
const PLACES: readonly {
  readonly href: Route;
  readonly icon: "compass" | "hourglass" | "swords";
  readonly label: string;
}[] = [
  { href: GRIMOIRES_PATH, icon: "compass", label: GRIMOIRES_PAGE_COPY.name },
  { href: "/timer", icon: "hourglass", label: TIMER_COPY.panelLink },
  { href: "/badlands", icon: "swords", label: FIGHTS_COPY.badlands },
];

// Home's header band: links to Grimoires, Timer and Badlands, centered
// between the panel tabs, in place of a trail. Home's heading is for
// assistive technology only; page-error.tsx finds it by data-trail-heading.
// schedule-colors.css colors the links by data-home-places.
// In a narrow band the links shrink, then drop their icons.
function HomePlaces(): JSX.Element {
  return (
    <div className="trail-content ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center motion-safe:trail-shell-slide:transition-trail-panels max-trail-compact:ms-trail-compact-inset lg:trail-site-docked:ms-trail-docked-start">
      <h1 className="sr-only" data-trail-heading="">
        {HOME_COPY.heading}
      </h1>
      <nav
        aria-label={SITE_PANEL_COPY.placesLabel}
        className="@container min-w-0 flex-1"
        data-home-places=""
      >
        <ul className="flex flex-wrap items-center justify-center gap-x-1.5">
          {PLACES.map(({ href, icon, label }) => (
            <li
              className="flex items-center @max-sm:not-first:before:hidden not-first:before:h-5 not-first:before:border-line not-first:before:border-l"
              key={href}
            >
              <Link
                className="flex min-h-target items-center @max-sm:gap-1 gap-2 rounded-control @max-sm:px-1 px-3 font-heading @max-sm:text-base text-foreground text-lg hover:underline hover:underline-offset-4"
                href={href}
              >
                <Icon className="@max-xs:hidden" name={icon} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export { HomePlaces };
