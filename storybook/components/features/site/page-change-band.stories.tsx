import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { TASKS } from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { THESIS_TRAIL } from "#storybook/shared/trails.ts";
import { PageChangeBand } from "@/components/features/site/page-change-band.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { SITE_COPY } from "@/copy/shared/site.ts";

const TRAIL: JSX.Element = (
  <TrailBand items={[...THESIS_TRAIL, { label: TASKS.name }]} />
);

const OTHER_BUSY_LABEL = "Saving draft";

// The breadcrumb band that animates while a page changes or another control
// on the page is busy (aria-busy="true").
const meta = preview.meta({
  component: PageChangeBand,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    children: null,
  },
});

export const Idle = meta.story({
  render: (): JSX.Element => <PageChangeBand>{TRAIL}</PageChangeBand>,
});

export const BusyElsewhere = meta.story({
  render: (): JSX.Element => (
    <>
      <PageChangeBand>{TRAIL}</PageChangeBand>
      <span aria-busy="true" className="block text-sm">
        {OTHER_BUSY_LABEL}
      </span>
    </>
  ),
  play: async ({ canvas }: PlayContext): Promise<void> => {
    await canvas.findByText(OTHER_BUSY_LABEL);
    const band = canvas.getByRole("region", { name: SITE_COPY.breadcrumbs });
    if (!band.hasAttribute("data-loading")) {
      throw new Error("The band should animate while another control is busy.");
    }
  },
});
