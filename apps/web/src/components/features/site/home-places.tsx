import type { Route } from "next";
import Link from "next/link";
import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { BADLANDS_PATH, GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

// The places Home links to, in order.
const PLACES: readonly {
  readonly href: Route;
  readonly icon: "compass" | "hourglass" | "swords";
  readonly label: string;
}[] = [
  { href: GRIMOIRES_PATH, icon: "compass", label: GRIMOIRES_PAGE_COPY.name },
  { href: TIMER_PATH, icon: "hourglass", label: TIMER_COPY.panelLink },
  { href: BADLANDS_PATH, icon: "swords", label: FIGHTS_COPY.badlands },
];

// Home's header band: links to Grimoires, Timer and Badlands, centered
// between the panel tabs, in place of a trail. Home's heading is for
// assistive technology only; page-error.tsx finds it by data-trail-heading.
// schedule-colors.css colors the links by data-home-places.
// In a narrow band the links shrink, then drop their icons.
function HomePlaces(): JSX.Element {
  return (
    <div className="ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center max-trail-compact:ms-trail-compact-inset motion-safe:trail-shell-slide:transition-trail-panels lg:trail-site-docked:ms-trail-docked-start">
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
              className="flex items-center not-first:before:h-5 not-first:before:border-s not-first:before:border-line @max-sm:not-first:before:hidden"
              key={href}
            >
              <Link
                className="flex min-h-target items-center gap-2 rounded-control px-3 font-heading text-lg text-foreground hover:underline hover:underline-offset-4 @max-sm:gap-1 @max-sm:px-1 @max-sm:text-base"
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
