import type { JSX } from "react";
import { Icon } from "@/components/ui/icon.tsx";
import { Seal } from "@/components/ui/seal.tsx";

function QuestSeal({
  quest,
}: {
  readonly quest: { readonly life: boolean; readonly name: string };
}): JSX.Element {
  let mark: JSX.Element | string = quest.name.charAt(0);
  if (quest.life) {
    mark = <Icon className="size-3.5" line="glyph" name="sun" />;
  }
  return (
    <Seal
      compact={true}
      className="border border-primary bg-transparent text-primary"
    >
      <span className="grid size-4.5 place-items-center rounded-full border border-line font-heading">
        {mark}
      </span>
    </Seal>
  );
}

export { QuestSeal };
