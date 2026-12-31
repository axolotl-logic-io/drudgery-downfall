import { z } from "zod";
import type { PassageId } from "@/domain/features/passages/passage.ts";

const PIN_EDGE = z.enum(["above", "below", "left", "right"]);

type PinEdge = z.infer<typeof PIN_EDGE>;

interface PassagePin<Id extends string = PassageId> {
  readonly id: Id;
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

function savedPin<Id extends string>(id: z.core.$ZodType<Id>): z.ZodType<PassagePin<Id>> {
  return z.object({ id, row: z.number().int().nullable() });
}

function pinChange<Id extends string>(id: z.core.$ZodType<Id>): z.ZodType<PinChange<Id>> {
  return z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("pin"), id, pinned: z.boolean() }),
    z
      .object({
        kind: z.literal("move"),
        id,
        target: z.optional(id),
        edge: PIN_EDGE.optional(),
      })
      .refine(({ target, edge }) => edge === undefined || target !== undefined),
  ]);
}

export type { PassagePin, PinChange, PinEdge };
export { pinChange, savedPin };
