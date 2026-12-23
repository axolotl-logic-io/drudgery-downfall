import Link from "next/link";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000571");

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
