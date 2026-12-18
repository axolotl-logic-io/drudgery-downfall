import type { Route } from "next";
import Link from "next/link";
import type { JSX } from "react";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";

// A breadcrumb that leads somewhere: every one but the current page.
function isLink(item: Breadcrumb): item is Breadcrumb & { href: Route } {
  return item.href !== undefined;
}

// The links to the pages above the current page, small and muted, lead
// into the current page's name. Each parent is a full-size target with
// its whole name available to assistive technology.
// The last item is the current page; an empty trail draws no content.
function TrailBand({
  items,
  compactTitle = false,
}: {
  readonly items: readonly Breadcrumb[];
  readonly compactTitle?: boolean;
}): JSX.Element | null {
  const current = items.at(-1);
  if (current === undefined) {
    return null;
  }
  const parents = items.slice(0, -1).filter(isLink);
  const nearest = parents.at(-1);
  const compactOnPhone =
    compactTitle === true ||
    current.action !== undefined ||
    nearest?.href.startsWith("/grimoires/") === true;
  const hasDetails = current.details !== undefined && current.details !== null;
  let { action } = current;
  if (current.details !== undefined) {
    action = (
      <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 max-sm:group-data-[has-details=true]/trail:basis-full max-sm:group-data-[has-details=true]/trail:justify-between sm:max-w-1/2">
        {current.details}
        {current.action}
      </div>
    );
  }
  return (
    <div
      className="trail-content group/trail ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center gap-2 motion-safe:trail-shell-slide:transition-trail-panels max-sm:data-[has-details=true]:flex-wrap max-trail-compact:ms-trail-compact-inset max-trail-compact:gap-1 max-trail-compact:data-[compact-phone=true]:gap-0 lg:trail-site-docked:ms-trail-docked-start"
      data-compact-phone={compactOnPhone}
      data-compact-title={compactTitle}
      data-has-details={hasDetails}
    >
      {parents.length > 0 && (
        <nav
          aria-label={SITE_COPY.breadcrumbs}
          className="shrink-1000 text-muted text-sm"
          data-breadcrumbs=""
        >
          <ol className="grid auto-cols-breadcrumbs grid-flow-col items-baseline gap-1.5 max-trail-compact:auto-cols-breadcrumb-targets">
            {parents.map((parent) => (
              <li
                className="flex min-w-0 items-baseline gap-1.5 max-trail-compact:first:not-last:hidden"
                key={`${parent.href}/${parent.label}`}
              >
                <Link
                  className="-my-target-reach block min-w-(--target-size) truncate rounded-control py-target-reach underline underline-offset-4 hover:text-foreground"
                  href={parent.href}
                  title={parent.label}
                >
                  {parent.label}
                </Link>
                {parent.action}
                <span
                  aria-hidden="true"
                  className="shrink-0 max-trail-compact:hidden"
                >
                  {SITE_COPY.breadcrumbSeparator}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {/* page-error.tsx finds the band's heading by data-trail-heading. */}
      <h1
        className="wrap-anywhere font-(family-name:--display-font) line-clamp-2 min-w-0 font-(--display-weight) text-section-heading leading-(--trail-heading-leading) tracking-(--display-tracking) group-data-[compact-title=true]/trail:text-section-heading group-data-[compact-title=true]/trail:leading-trail-title-compact max-sm:group-data-[has-details=true]/trail:flex-1 max-trail-compact:group-data-[has-details=true]/trail:ms-2 max-trail-compact:group-data-[compact-phone=true]/trail:block max-trail-compact:group-data-[compact-phone=true]/trail:truncate max-trail-compact:group-data-[compact-phone=true]/trail:text-base sm:text-page-heading-phone"
        data-trail-heading=""
      >
        {current.displayLabel ?? current.label}
      </h1>
      {action}
    </div>
  );
}

export { TrailBand };
