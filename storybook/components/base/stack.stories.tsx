import preview from "#.storybook/preview.tsx";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";

// Parts one under another, with the same space between each.
const meta = preview.meta({
  component: Stack,
  args: {
    gap: 4,
    children: (
      <>
        <Panel>Tasks</Panel>
        <Panel>Notes</Panel>
        <Panel>Members</Panel>
      </>
    ),
  },
});

export const Default = meta.story({});

export const Tight = meta.story({ args: { gap: 1 } });

export const Loose = meta.story({ args: { gap: 6 } });

export const Start = meta.story({ args: { align: "start" } });
