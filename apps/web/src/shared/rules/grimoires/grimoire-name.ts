import {
  GRIMOIRE_NAME,
  type GrimoireNameCheck,
} from "@/domain/features/grimoires/grimoire-name.ts";

function checkGrimoireName(text: string): GrimoireNameCheck {
  const parsed = GRIMOIRE_NAME.safeParse(text);
  if (parsed.success) {
    return { kind: "named", name: parsed.data };
  }
  if (parsed.error.issues.some(({ code }) => code === "custom")) {
    return { kind: "multiLine" };
  }
  if (parsed.error.issues.some(({ code }) => code === "too_big")) {
    return { kind: "tooLong" };
  }
  return { kind: "missing" };
}

export { checkGrimoireName };
