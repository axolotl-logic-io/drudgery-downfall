import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import preview from "../../../../.storybook/preview.tsx";

// An ornamented rule between the parts of a page's folio.
const meta = preview.meta({
  title: "Shared UI/Folio Divider",
  component: FolioDivider,
  tags: ["autodocs"],
});

export const Divider = meta.story({});
