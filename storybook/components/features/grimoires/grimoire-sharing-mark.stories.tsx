import preview from "#.storybook/preview.tsx";
import { GrimoireSharingMark } from "@/components/features/grimoires/grimoire-sharing-mark.tsx";

const meta = preview.meta({
  component: GrimoireSharingMark,
  args: { sharing: { kind: "shared" } },
});

export const Shared = meta.story({});

export const Joined = meta.story({
  args: { sharing: { kind: "joined", owner: "Robin" } },
});
