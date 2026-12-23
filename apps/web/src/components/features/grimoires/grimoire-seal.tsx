import type { JSX } from "react";
import { Seal } from "@/components/features/grimoires/seal.tsx";

// A grimoire's seal: its name's initial. A resting grimoire's seal
// fades, as its row does.
function GrimoireSeal({
  quest,
  resting = false,
}: {
  readonly quest: { readonly name: string };
  readonly resting?: boolean;
}): JSX.Element {
  return (
    <Seal compact={true} resting={resting} tone="outline">
      <span className="grid size-4.5 place-items-center rounded-full border border-line font-heading">
        {quest.name.charAt(0)}
      </span>
    </Seal>
  );
}

export { GrimoireSeal };
