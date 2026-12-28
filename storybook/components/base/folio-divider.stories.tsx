import preview from "#.storybook/preview.tsx";
import { FolioDivider } from "@/web/base/folio-divider.tsx";

const meta = preview.meta({
  component: FolioDivider,
});

export const Divider = meta.story({});
