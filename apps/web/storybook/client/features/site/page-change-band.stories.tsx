import type { StoryContext } from "@storybook/nextjs-vite";
import type { JSX } from "react";
import { PageChangeBand } from "@/client/features/site/page-change-band.tsx";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import preview from "../../../../.storybook/preview.tsx";

const TRAIL: JSX.Element = (
  <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
    <span className="text-muted">Library</span>
    <span aria-hidden="true" className="text-muted">
      /
    </span>
    <h1 className="truncate font-heading font-semibold">Thesis</h1>
  </nav>
);

const OTHER_BUSY_LABEL = "Saving draft";

// The breadcrumb band that animates while a page changes or another control
// on the page is busy (aria-busy="true").
const meta = preview.meta({
  title: "Features/Site/Page Change Band",
  component: PageChangeBand,
  tags: ["autodocs"],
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
  play: async ({ canvas }: Pick<StoryContext, "canvas">): Promise<void> => {
    await canvas.findByText(OTHER_BUSY_LABEL);
    const band = canvas.getByRole("region", { name: SITE_COPY.breadcrumbs });
    if (!band.hasAttribute("data-loading")) {
      throw new Error("The band should animate while another control is busy.");
    }
  },
});
