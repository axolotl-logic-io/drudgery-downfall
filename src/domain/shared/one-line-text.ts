import { z } from "zod";

const LINE_BREAK = /[\r\n\u2028\u2029]/u;

function isWithinLength(text: string, max: number): boolean {
  return text.length <= max;
}

function oneLine(max: number): z.ZodString {
  return z
    .string()
    .trim()
    .min(1, { error: "missing" })
    .refine((text) => !LINE_BREAK.test(text), { error: "multiLine" })
    .refine((text) => isWithinLength(text, max), { error: "tooLong" });
}

export { isWithinLength, LINE_BREAK, oneLine };
