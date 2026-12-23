import type { Route } from "next";
import Link from "next/link";
import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { INITIAL_LETTER_STYLE } from "@/components/features/site/initial-letter-classes.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

// A breadcrumb that leads somewhere: every one but the current page.
function isLink(item: Breadcrumb): item is Breadcrumb & { href: Route } {
  return item.href !== undefined;
}

// The links to the pages above the current page, small and muted, lead
// into the current page's name, one even gap apart. Each parent's padding
// reaches into the gaps beside it, so it stays a full-size target without
// widening the trail. A long parent name shrinks to a target's width and
// truncates, with its whole name available to assistive technology. Only
// the current page shows its details and action.
// The last item is the current page; an empty trail draws no content.
// The current page's name is the page's only title, at the same size on
// every page, with a rubricated first letter.
function TrailBand({
  items,
}: {
  readonly items: readonly Breadcrumb[];
}): JSX.Element | null {
  const current = items.at(-1);
  if (current === undefined) {
    return null;
  }
  const parents = items.slice(0, -1).filter(isLink);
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
      className="group/trail ms-trail-start me-(--trail-end) flex min-w-0 flex-1 items-center gap-1.5 max-sm:data-[has-details=true]:flex-wrap max-trail-compact:ms-trail-compact-inset motion-safe:trail-shell-slide:transition-trail-panels lg:trail-site-docked:ms-trail-docked-start"
      data-has-details={hasDetails}
    >
      {parents.length > 0 && (
        <nav
          aria-label={SITE_COPY.breadcrumbs}
          className="shrink-1000 text-sm text-muted"
          data-breadcrumbs=""
        >
          <ol className="grid auto-cols-breadcrumbs grid-flow-col items-baseline gap-1.5">
            {parents.map((parent) => (
              <li
                className="flex min-w-0 items-baseline gap-1.5 max-trail-compact:first:not-last:hidden"
                key={`${parent.href}/${parent.label}`}
              >
                <Link
                  className="-mx-1.5 -my-target-reach block min-w-target truncate rounded-control px-1.5 py-target-reach underline underline-offset-4 hover:text-foreground"
                  href={parent.href}
                  title={parent.label}
                >
                  {parent.label}
                </Link>
                <span aria-hidden="true" className="shrink-0">
                  {SITE_COPY.breadcrumbSeparator}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {/* page-error.tsx finds the band's heading by data-trail-heading. */}
      <h1
        className={mergeClasses(
          "min-w-0 trail-title-clamp font-(--display-weight) font-display text-section-heading leading-(--trail-heading-leading) tracking-(--display-tracking) wrap-anywhere max-sm:group-data-[has-details=true]/trail:flex-1 max-trail-compact:group-data-[has-details=true]/trail:ms-2 sm:text-page-heading-phone",
          INITIAL_LETTER_STYLE,
        )}
        data-trail-heading=""
      >
        {current.label}
      </h1>
      {action}
    </div>
  );
}

export { TrailBand };
