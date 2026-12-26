import type { ComponentProps, JSX } from "react";
import { expect, fn, screen, waitFor, within } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { type PlayContext, playOpen } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { FeedbackDialog } from "@/client/features/feedback/feedback-dialog.tsx";
import { SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { FEEDBACK_MAX } from "@/shared/constants/feedback.ts";

const TEXT = "Let me sort my grimoires by the date I last opened them.";

const openDialog = playOpen("dialog", t("feedback.panelItem"));

async function send(context: PlayContext, text: string): Promise<void> {
  const { userEvent } = context;
  await openDialog(context);
  const dialog = within(
    await screen.findByRole("dialog", { name: t("feedback.heading") }),
  );
  if (text !== "") {
    await userEvent.type(
      dialog.getByRole("textbox", { name: t("feedback.field") }),
      text,
    );
  }
  await userEvent.click(
    dialog.getByRole("button", { name: t("feedback.send") }),
  );
}

const meta = preview.meta({
  component: FeedbackDialog,
  args: {
    sendAction: fn(
      (): Promise<ActionResult> => Promise.resolve({ kind: "saved" }),
    ),
  },
});

export const Open = meta.story({
  play: openDialog,
});

export const Written = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await openDialog(context);
    const field = await screen.findByRole("textbox", {
      name: t("feedback.field"),
    });
    await context.userEvent.type(field, TEXT);
    await expect(field).toHaveAccessibleDescription(
      t("forms.characterCount", { current: TEXT.length, max: FEEDBACK_MAX }),
    );
  },
});

export const FromSitePanel = meta.story({
  parameters: {
    layout: "fullscreen",
  },
  render: (args: ComponentProps<typeof FeedbackDialog>): JSX.Element => (
    <SitePanel
      links={<SiteLinks signedIn={true} />}
      feedback={<FeedbackDialog {...args} />}
    />
  ),
  play: async (context: PlayContext): Promise<void> => {
    const { canvas, userEvent } = context;
    await userEvent.click(
      canvas.getByRole("button", { name: t("sitePanel.title") }),
    );
    await canvas.findByRole("button", { name: t("feedback.panelItem") });
  },
});

export const Empty = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await send(context, "");
    await screen.findByText(t("feedback.missing"));
  },
});

export const Sending = meta.story({
  args: {
    sendAction: fn(
      (): Promise<ActionResult> =>
        Promise.withResolvers<ActionResult>().promise,
    ),
  },
  play: async (context: PlayContext): Promise<void> => {
    await send(context, TEXT);
    await screen.findByRole("button", { name: t("feedback.sending") });
  },
});

export const Sent = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await send(context, TEXT);
    await screen.findByText(t("feedback.sent"));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  },
});

export const Failed = meta.story({
  args: {
    sendAction: fn(
      (): Promise<ActionResult> => Promise.resolve({ kind: "problem" }),
    ),
  },
  play: async (context: PlayContext): Promise<void> => {
    await send(context, TEXT);
    await screen.findByText(t("feedback.failed"));
  },
});
