import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A grimoire's seal, which is its name's initial.
const meta = preview.meta({
  component: GrimoireSeal,
  tags: ["autodocs"],
});

export const Seals = meta.story({
  render: () => (
    <div className="flex gap-3">
      <GrimoireSeal quest={{ name: "Life" }} />
      <GrimoireSeal quest={{ name: "Thesis" }} />
      <GrimoireSeal quest={{ name: "Autumn Seminar" }} resting={true} />
    </div>
  ),
});
