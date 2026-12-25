import preview from "#.storybook/preview.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

const meta = preview.meta({
  component: PageHeader,
  parameters: {
    layout: "fullscreen",
  },
});

export const SignedIn = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={true} />} />,
    trail: (
      <TrailBand
        items={[
          { label: HOME_COPY.heading, href: HOME_PATH },
          { label: FIGHTS_COPY.badlands },
        ]}
      />
    ),
  },
});

export const Visitor = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={false} />} />,
    trail: <TrailBand items={[{ label: TIMER_COPY.heading }]} />,
  },
});
