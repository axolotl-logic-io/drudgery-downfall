import { expect, test } from "vitest";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";

const AT_LIMIT = "m".repeat(USER_NAME_MAX);
// An emoji counts as two UTF-16 code units.
const EMOJI_AT_LIMIT = "🦊".repeat(USER_NAME_MAX / 2);

test.for([
  ["Mabel", "Mabel"],
  ["  Mabel  ", "Mabel"],
  [`  ${AT_LIMIT}  `, AT_LIMIT],
  [EMOJI_AT_LIMIT, EMOJI_AT_LIMIT],
] as const)("%j is the user name %j", ([value, name]) => {
  expect(checkUserName(value)).toStrictEqual({ kind: "valid", name });
});

test.for(["", "   "])("%j clears the user name", (value) => {
  expect(checkUserName(value)).toStrictEqual({ kind: "cleared" });
});

test.for(["\n", "\r", "\u2028", "\u2029"])(
  "a user name broken by %j is refused",
  (lineBreak) => {
    expect(checkUserName(`two${lineBreak}lines`)).toStrictEqual({
      kind: "refused",
      problem: "multi-line",
    });
  },
);

test.for([
  [`${AT_LIMIT}\nm`, "multi-line"],
  [`${AT_LIMIT}m`, "too-long"],
  [`${EMOJI_AT_LIMIT}m`, "too-long"],
] as const)("%j is refused as a user name: %s", ([value, problem]) => {
  expect(checkUserName(value)).toStrictEqual({ kind: "refused", problem });
});
