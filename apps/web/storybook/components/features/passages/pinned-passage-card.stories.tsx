import { fn } from "storybook/test";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: PinnedPassageCard,
  tags: ["autodocs"],
  args: {
    href: "/grimoires",
    list: {
      id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000901"),
      name: "Field Tasks",
      type: "task",
      position: 0,
      version: 1,
    },
    onPin: fn(),
    size: "8 tasks",
    children: (
      <p className="px-3 pb-2">The pressed ferns came from two collectors.</p>
    ),
  },
});

export const PassageCard = meta.story({});
