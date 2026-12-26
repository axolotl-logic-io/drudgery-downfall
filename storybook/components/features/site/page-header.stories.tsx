import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { PageHeader, SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { TrailBand } from "@/client/features/site/trail-band.tsx";
import { HOME_PATH } from "@/shared/constants/routes.ts";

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
          { label: t("home.heading"), href: HOME_PATH },
          { label: t("fights.badlands") },
        ]}
      />
    ),
  },
});

export const Visitor = meta.story({
  args: {
    panel: <SitePanel links={<SiteLinks signedIn={false} />} />,
    trail: <TrailBand items={[{ label: t("timer.heading") }]} />,
  },
});
