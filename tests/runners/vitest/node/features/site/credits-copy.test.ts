import { expect, test } from "vitest";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";

test.for([
  [["Ifrit"], "Lorc drew Ifrit."],
  [["Ifrit", "Smile"], "Lorc drew Ifrit and Smile."],
  [["Ifrit", "Smile", "Skull"], "Lorc drew Ifrit, Smile and Skull."],
] as const)("the credit for %j", ([drawings, text]) => {
  expect(CREDITS_COPY.artistDrawings("Lorc", drawings).join("")).toBe(text);
});
