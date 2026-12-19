import { GrimoireSeal } from "@/client/features/library/grimoire-seal.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A grimoire's seal, which is a sun for Life and otherwise its initial.
const meta = preview.meta({
  title: "Features/Library/Grimoire Seal",
  component: GrimoireSeal,
  tags: ["autodocs"],
});

export const Seals = meta.story({
  render: () => (
    <div className="flex gap-3">
      <GrimoireSeal quest={{ life: true, name: "Life" }} />
      <GrimoireSeal quest={{ life: false, name: "Thesis" }} />
      <GrimoireSeal
        quest={{ life: false, name: "Autumn Seminar" }}
        resting={true}
      />
    </div>
  ),
});
