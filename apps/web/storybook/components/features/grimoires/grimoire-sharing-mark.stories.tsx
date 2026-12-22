import { GrimoireSharingMark } from "@/components/features/grimoires/grimoire-sharing-mark.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: GrimoireSharingMark,
  tags: ["autodocs"],
  args: { sharing: { kind: "shared" } },
});

export const Shared = meta.story({});

export const Joined = meta.story({
  args: { sharing: { kind: "joined", owner: "Robin" } },
});

// A private grimoire carries no mark, so this story shows nothing.
export const Private = meta.story({
  args: { sharing: { kind: "private" } },
});
