import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: CheckableFields,
  args: { defaultChecked: false },
});

export const Off = meta.story({});

export const On = meta.story({ args: { defaultChecked: true } });
