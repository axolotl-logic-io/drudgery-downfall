import { expect, test } from "vitest";
import { rewordMessages } from "#scripts/test-env/reworded-messages.ts";

const LEFT =
  "{count, plural, one {# day} other {# days}} for <link>my {name}</link>";
const ORIGINAL_WORDS = /day|for|my/u;

test("rewording changes the words, and keeps the keys, values, branches and tags", () => {
  const { tasks } = rewordMessages({ tasks: { left: LEFT } });

  expect(tasks).toStrictEqual({
    left: expect.not.stringMatching(ORIGINAL_WORDS),
  });
  expect(JSON.stringify(tasks).normalize("NFD").replaceAll("\u0301", "")).toBe(
    JSON.stringify({
      left: "{count,plural,one{# day} other{# days}} for <link>my {name}</link>",
    }),
  );
});
