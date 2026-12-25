import preview from "#.storybook/preview.tsx";
import { Ornament } from "@/components/base/ornament.tsx";

const meta = preview.meta({
  component: Ornament,
});

export const Emblem = meta.story({
  render: () => <Ornament kind="emblem" />,
});
