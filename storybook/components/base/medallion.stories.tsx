import preview from "#.storybook/preview.tsx";
import { Icon } from "@/client/base/icon.tsx";
import { Medallion } from "@/client/base/medallion.tsx";

const meta = preview.meta({
  component: Medallion,
  args: {
    children: (
      <Icon
        className="size-full justify-center"
        line="glyph"
        name="hourglass"
        size="panel"
      />
    ),
  },
});

export const WithHourglass = meta.story({});

export const Dark = meta.story({ args: { tone: "dark" } });

export const Light = meta.story({ args: { tone: "light" } });
