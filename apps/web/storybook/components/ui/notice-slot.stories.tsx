import { Notice } from "@/components/ui/form-message.tsx";
import { NoticeSlot } from "@/components/ui/notice-slot.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: NoticeSlot,
  tags: ["autodocs"],
  args: {
    children: <Notice>Saved. Your grimoire is up to date.</Notice>,
  },
});

export const WithNotice = meta.story({});

export const Empty = meta.story({
  args: { children: null },
});
