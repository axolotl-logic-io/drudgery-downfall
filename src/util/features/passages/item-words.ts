import type { PassageKind } from "@/domain/features/passages/passage.ts";

/** Names the messages that call a passage's items tasks or tallies. */
function itemWords(kind: PassageKind): "taskWords" | "tallyWords" {
  return kind === "tally" ? "tallyWords" : "taskWords";
}

export { itemWords };
