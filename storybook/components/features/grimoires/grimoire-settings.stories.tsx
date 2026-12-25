import Link from "next/link";
import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const MEMBERS_LINK: JSX.Element = (
  <Link
    href={grimoirePath(THESIS_ID, "members")}
    {...buttonAppearance({
      variant: "icon",
      label: GRIMOIRE_MEMBERS_COPY.heading,
    })}
  >
    <Icon name="people" size="choice" />
  </Link>
);

// The controls beside a grimoire's name in the header.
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
  play: playOpen("dialog", GRIMOIRE_COPY.settings),
});

export const Deleted = meta.story({
  args: {
    grimoire: { id: THESIS_ID, name: "Old Drafts", status: "deleted" },
  },
});
