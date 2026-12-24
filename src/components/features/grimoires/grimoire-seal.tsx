import type { JSX } from "react";
import { Seal } from "@/components/features/grimoires/seal.tsx";
import { nameInitial } from "@/util/features/grimoires/name-initial.ts";

// A grimoire's seal: its name's initial. A resting grimoire's seal
// fades, as its row does.
function GrimoireSeal({
  grimoire,
  resting = false,
}: {
  readonly grimoire: { readonly name: string };
  readonly resting?: boolean;
}): JSX.Element {
  return (
    <Seal compact={true} resting={resting} tone="outline">
      <span className="grid size-4.5 place-items-center rounded-full border border-line font-heading">
        {nameInitial(grimoire.name)}
      </span>
    </Seal>
  );
}

export { GrimoireSeal };
