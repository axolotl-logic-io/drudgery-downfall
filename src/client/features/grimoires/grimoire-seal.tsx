import type { JSX } from "react";
import { Seal } from "@/client/features/grimoires/seal.tsx";
import { nameInitial } from "@/client/shared/features/grimoires/name-initial.ts";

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
