import { NoticeSlot } from "@/client/shared/ui/notice-slot.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Notice Slot",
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
