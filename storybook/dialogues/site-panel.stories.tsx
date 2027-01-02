import { expect, fn, screen, waitFor } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { headerAbove } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { FeedbackDialog } from "@/web/features/feedback/feedback-dialog.tsx";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import { CreditsPage } from "@/web/features/site/credits-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

const PANEL = click("button", t("sitePanel.title"));

const LONG_TITLE =
  "How botanical correspondence networks linked provincial collectors with the herbariums of Britain's cities, and what the letters between them leave out";

const FEEDBACK = <FeedbackDialog sendAction={fn()} />;

const meta = preview.meta({
  component: PageHeader,
  parameters: { layout: "fullscreen" },
  args: {
    gold: 185,
    panel: (
      <SitePanel
        links={
          <SiteLinks signedIn={true} quickAdd={<QuickAdd loadAction={fn()} saveAction={fn()} />} />
        }
        feedback={FEEDBACK}
      />
    ),
    trail: <HomePlaces />,
  },
});

const ABOVE_HOME = headerAbove(<HomePage activity={ACTIVITY} fight={undefined} home={HOME} />);

const SCROLL_DISTANCE = 400;

const LONG_PAGE = headerAbove(
  <div style={{ minHeight: "200vh" }}>
    <HomePage activity={ACTIVITY} fight={undefined} home={HOME} />
  </div>,
);

/** The header has left the window, and only the button of the open panel is still there. */
export const ScrolledWithTimerOpen = meta.story({
  decorators: [LONG_PAGE],
  globals: { viewport: { value: "desktop" } },
  args: { trail: <TrailBand items={[{ label: LONG_TITLE }]} /> },
  play: async ({ userEvent }) => {
    await userEvent.click(screen.getByRole("button", { name: t("timer.openPanel") }));
    window.scrollTo(0, SCROLL_DISTANCE);
    const menu = screen.getByRole("button", { name: t("sitePanel.title") });
    await waitFor(() => expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(0));
    const close = screen.getByRole("button", { name: t("timer.closePanel") });
    await expect(close.getBoundingClientRect().top).toBe(0);
  },
});

export const SignedIn = meta.story({
  decorators: [ABOVE_HOME],
  play: opensDialog(t("sitePanel.title"), PANEL),
});

export const SignedOut = meta.story({
  decorators: [headerAbove(<CreditsPage />)],
  args: {
    gold: undefined,
    panel: <SitePanel links={<SiteLinks signedIn={false} />} feedback={FEEDBACK} />,
    trail: <TrailBand items={[{ label: t("credits.heading") }]} />,
  },
  play: opensDialog(t("sitePanel.title"), PANEL),
});

export const SendFeedback = meta.story({
  decorators: [ABOVE_HOME],
  play: opensDialog(t("feedback.heading"), PANEL, click("button", t("feedback.panelItem"))),
});
