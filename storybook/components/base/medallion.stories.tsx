import preview from "#.storybook/preview.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Medallion } from "@/web/base/medallion.tsx";

const meta = preview.meta({
  component: Medallion,
  args: {
    children: (
      <Icon className="size-full justify-center" line="glyph" name="hourglass" size="panel" />
    ),
  },
});

export const WithHourglass = meta.story({});
