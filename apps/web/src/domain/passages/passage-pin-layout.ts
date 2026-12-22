import { z } from "zod";
import type { PassageId } from "@/domain/passages/passage.ts";

const PIN_EDGE = z.enum(["above", "below", "left", "right"]);

type PinEdge = z.infer<typeof PIN_EDGE>;

interface PassagePin<Id extends string = PassageId> {
  readonly id: Id;
  // Explicit rows share a number. Unarranged pins use consecutive pairs.
  readonly row: number | null;
}

type PinChange<Id extends string> =
  | { readonly kind: "pin"; readonly id: Id; readonly pinned: boolean }
  | {
      readonly kind: "move";
      readonly id: Id;
      readonly target?: Id | undefined;
      readonly edge?: PinEdge | undefined;
    };

export type { PassagePin, PinChange, PinEdge };
export { PIN_EDGE };
