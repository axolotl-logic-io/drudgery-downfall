import Link from "next/link";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";

const meta = preview.meta({
  component: GrimoireSettings,
  parameters: {
    layout: "centered",
  },
});

export const Active = meta.story({
  args: {
    grimoire: {
      id: THESIS_ID,
      name: "Thesis",
      status: "active",
    },
    membersLink: (
      <Link
        className="text-sm underline underline-offset-4"
        href={`/grimoires/${THESIS_ID}/members`}
      >
        Members (2)
      </Link>
    ),
  },
});

export const Deleted = meta.story({
  args: {
    grimoire: {
      id: THESIS_ID,
      name: "Old Drafts",
      status: "deleted",
    },
  },
});
