import Link from "next/link";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000571");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000572");

const meta = preview.meta({
  title: "Features/Grimoires/Grimoire Settings",
  component: GrimoireSettings,
  parameters: {
    layout: "centered",
  },
});

export const Active = meta.story({
  args: {
    quest: {
      id: THESIS_ID,
      name: "Thesis",
      life: false,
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
    quest: {
      id: THESIS_ID,
      name: "Old Drafts",
      life: false,
      status: "deleted",
    },
  },
});

export const Life = meta.story({
  args: {
    quest: {
      id: LIFE_ID,
      name: "Life",
      life: true,
      status: "active",
    },
  },
});
