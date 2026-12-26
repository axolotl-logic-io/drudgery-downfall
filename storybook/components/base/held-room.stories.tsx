import preview from "#.storybook/preview.tsx";
import { Notice } from "@/client/base/form-message.tsx";
import { HeldRoom } from "@/client/base/held-room.tsx";

const meta = preview.meta({
  component: HeldRoom,
  args: {
    children: <Notice>Saved. Your grimoire is up to date.</Notice>,
  },
});

export const WithNotice = meta.story({});
