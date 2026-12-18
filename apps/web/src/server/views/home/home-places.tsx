import { Swords } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { LIBRARY_PATH } from "@/shared/domain/routes.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function HomePlace({
  href,
  children,
}: {
  readonly href: Route;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <li className="flex items-center @max-sm:not-first:before:hidden not-first:before:h-5 not-first:before:border-line not-first:before:border-l">
      <Link
        className="flex min-h-(--target-size) items-center @max-sm:gap-1 gap-2 rounded-control @max-sm:px-0 px-3 font-heading @max-sm:text-base text-accent text-xl hover:underline hover:underline-offset-4"
        href={href}
      >
        {children}
      </Link>
    </li>
  );
}

function HomePlaces(): JSX.Element {
  return (
    <nav aria-label={SITE_PANEL_COPY.placesLabel} className="@container">
      <ul className="flex flex-wrap items-center justify-center gap-x-1.5">
        <HomePlace href={LIBRARY_PATH}>
          <Icon name="compass" />
          {LIBRARY_COPY.name}
        </HomePlace>
        <HomePlace href="/timer">
          <Icon name="hourglass" />
          {TIMER_COPY.panelLink}
        </HomePlace>
        <HomePlace href="/badlands">
          <span className="icon">
            <Swords aria-hidden="true" />
          </span>
          {FIGHTS_COPY.badlands}
        </HomePlace>
      </ul>
    </nav>
  );
}

export { HomePlaces };
