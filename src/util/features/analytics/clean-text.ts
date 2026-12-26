import { ERROR_MESSAGE_MAX } from "@/constants/features/analytics/analytics.ts";

// A quoted part can hold quotes of its own, so a match runs to the last closing
// quote, or to the end when nothing closes it. The order matters: quoted text
// goes first, because it can hold anything.
const REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/["“”«][\s\S]*["“”»]/gu, "[text]"],
  [/["“”«][\s\S]*$/gu, "[text]"],
  [/`[\s\S]*`|`[\s\S]*$/gu, "[text]"],
  [/(?<![\p{L}\p{N}])['‘’][\s\S]*['‘’](?![\p{L}\p{N}])/gu, "[text]"],
  [/(?<![\p{L}\p{N}])['‘][\s\S]*$/gu, "[text]"],
  [/\b[a-z][a-z\d+.-]*:\/\/\S*/giu, "[url]"],
  [/(?<!\S)[^\s?]*\?[^\s=]*=\S*/gu, "[url]"],
  [/[^\s@()<>]+@[^\s@()<>]+/gu, "[email]"],
  [/\b[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\b/giu, "[id]"],
  [/\b(?:code|key|password|secret|session|token)\s*[:=]\s*\S+/giu, "[code]"],
  [/(?=[\w+/=.-]*\d)[\w+/=.-]{16,}/gu, "[code]"],
  [/[\w+/=-]{40,}/gu, "[code]"],
  [/\d{5,}/gu, "[number]"],
];

const READ_AT_MOST = 4000;

function cleanText(text: string, max: number = ERROR_MESSAGE_MAX): string {
  let cleaned = text.slice(0, READ_AT_MOST);
  for (const [pattern, replacement] of REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned.replaceAll(/\s+/gu, " ").trim().slice(0, max);
}

export { cleanText };
