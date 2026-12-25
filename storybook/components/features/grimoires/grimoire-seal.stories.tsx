import preview from "#.storybook/preview.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";

const meta = preview.meta({
  component: GrimoireSeal,
});

export const Seals = meta.story({
  render: () => (
    <div className="flex gap-3">
      <GrimoireSeal grimoire={{ name: "Life" }} />
      <GrimoireSeal grimoire={{ name: "Thesis" }} />
      <GrimoireSeal grimoire={{ name: "🦊 Fox den" }} />
      <GrimoireSeal grimoire={{ name: "Autumn Seminar" }} resting={true} />
    </div>
  ),
});
