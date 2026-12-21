import type { JSX } from "react";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { Seal } from "@/shared/presentation/ui/seal.tsx";

// A grimoire's seal: a sun for Life, otherwise its name's initial. A
// resting grimoire's seal fades, as its row does.
function GrimoireSeal({
  quest,
  resting = false,
}: {
  readonly quest: { readonly life: boolean; readonly name: string };
  readonly resting?: boolean;
}): JSX.Element {
  let mark: JSX.Element | string = quest.name.charAt(0);
  if (quest.life) {
    mark = <Icon className="size-3.5" line="glyph" name="sun" />;
  }
  let fade = "";
  if (resting === true) {
    fade = "opacity-60";
  }
  return (
    <Seal
      compact={true}
      className={`border border-primary bg-transparent text-primary ${fade}`}
    >
      <span className="grid size-4.5 place-items-center rounded-full border border-line font-heading">
        {mark}
      </span>
    </Seal>
  );
}

export { GrimoireSeal };
