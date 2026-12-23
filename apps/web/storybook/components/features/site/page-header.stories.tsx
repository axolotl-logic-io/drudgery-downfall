import Link from "next/link";
import type { JSX } from "react";
import { HomePlaces } from "@/components/features/site/home-places.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { SITE_COPY } from "@/copy/shared/site.ts";
import preview from "../../../../.storybook/preview.tsx";

function renderTrail(
  items: readonly { readonly label: string; readonly href?: string }[],
): JSX.Element {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 items-center gap-1.5 text-sm"
    >
      {items.map((item, index) => (
        <span className="flex min-w-0 items-center gap-1.5" key={item.label}>
          {index > 0 && (
            <span aria-hidden="true" className="text-muted">
              {SITE_COPY.breadcrumbSeparator}
            </span>
          )}
          {item.href !== undefined && (
            <Link className="truncate hover:underline" href={item.href}>
              {item.label}
            </Link>
          )}
          {item.href === undefined && (
            <h1
              className="truncate font-heading font-semibold"
              data-trail-heading=""
            >
              {item.label}
            </h1>
          )}
        </span>
      ))}
    </nav>
  );
}

const meta = preview.meta({
  component: PageHeader,
  parameters: {
    layout: "fullscreen",
  },
});

export const SignedIn = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={true} />} />,
    trail: renderTrail([
      { label: "Grimoires", href: "/grimoires" },
      { label: "Thesis", href: "/grimoires/thesis" },
      { label: "Tasks" },
    ]),
    showTimerPanel: true,
  },
});

export const RunningSchedule = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={true} />} />,
    trail: <HomePlaces />,
    schedule: { name: "Thesis tasks", color: 1 },
    showTimerPanel: true,
  },
});

export const Visitor = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={false} />} />,
    trail: renderTrail([{ label: "Timer" }]),
    showTimerPanel: false,
  },
});
