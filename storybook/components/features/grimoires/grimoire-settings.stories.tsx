import Link from "next/link";
import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { buttonAppearance } from "@/client/base/button-appearance.ts";
import { Icon } from "@/client/base/icon.tsx";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const MEMBERS_LINK: JSX.Element = (
  <Link
    href={grimoirePath(THESIS_ID, "members")}
    {...buttonAppearance({
      variant: "icon",
      label: t("grimoireMembers.heading"),
    })}
  >
    <Icon name="people" size="choice" />
  </Link>
);

const meta = preview.meta({
  component: GrimoireSettings,
  parameters: {
    layout: "centered",
  },
  args: {
    grimoire: { id: THESIS_ID, name: "Thesis", status: "active" },
    membersLink: MEMBERS_LINK,
  },
});

export const Active = meta.story({});

export const Open = meta.story({
  play: playOpen("dialog", t("grimoire.settings")),
});

export const Deleted = meta.story({
  args: {
    grimoire: { id: THESIS_ID, name: "Old Drafts", status: "deleted" },
  },
});
