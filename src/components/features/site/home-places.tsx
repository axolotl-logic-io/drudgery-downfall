import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { BADLANDS_PATH, GRIMOIRES_PATH } from "@/constants/shared/routes.ts";

const PLACES = [
  { href: GRIMOIRES_PATH, icon: "compass", label: "grimoiresPage.name" },
  { href: TIMER_PATH, icon: "hourglass", label: "timer.heading" },
  { href: BADLANDS_PATH, icon: "swords", label: "fights.badlands" },
] as const;

function HomePlaces(): JSX.Element {
  const t = useTranslations();
  return (
    <div className="ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center max-trail-compact:ms-trail-compact-inset motion-safe:trail-shell-slide:transition-trail-panels lg:trail-site-docked:ms-trail-docked-start">
      <h1 className="sr-only" data-trail-heading="">
        {t("home.heading")}
      </h1>
      <nav
        aria-label={t("sitePanel.placesLabel")}
        className="@container min-w-0 flex-1"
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
                {t(label)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export { HomePlaces };
