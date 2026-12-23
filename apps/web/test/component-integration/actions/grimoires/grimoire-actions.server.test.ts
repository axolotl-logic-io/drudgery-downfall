// Starting grimoires, in the test database: what New grimoire makes from a name
// and an optional Why, as the reads give it to the pages.

import { describe, expect, test } from "vitest";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { listGrimoires } from "../../../support/grimoires/grimoire-list-test-kit.ts";
import { requireTestCondition } from "../../../support/test-condition.ts";
import { testData } from "../../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../support/test-database/user-test-kit.ts";
import { expectRedirect } from "../../test-database/navigation-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";

const WHY_FIELD_LIMIT = 2000;

interface StartRequest {
  readonly submissionId: string;
  readonly name: string;
  readonly motivation?: string;
}

function startRequest(
  name: string,
  others: Partial<Record<"motivation", string>> = {},
): StartRequest {
  return {
    submissionId: crypto.randomUUID(),
    name,
    ...others,
  };
}

async function signedInUser(): Promise<User> {
  const user = await testUser();
  await signIn(user);
  return user;
}

async function startGrimoire(
  user: User,
  request: StartRequest,
): Promise<Grimoire> {
  const starting = startGrimoireAction(request);
  const [outcome] = await Promise.allSettled([starting]);
  const [grimoire] = await listGrimoires(user.id);
  if (grimoire === undefined) {
    throw new Error("No grimoire was created", { cause: outcome });
  }
  await expectRedirect(() => starting, `/grimoires/${grimoire.id}`);
  return grimoire;
}

describe("a user's grimoires", () => {
  test("their grimoires are listed newest first", async () => {
    const user = await testUser();
    const data = testData(user);
    const older = await data.grimoire();
    const newer = await data.grimoire();

    expect((await listGrimoires(user.id)).map(({ id }) => id)).toStrictEqual([
      newer.id,
      older.id,
    ]);
  });
});

describe("starting a grimoire", () => {
  test("opens its grimoire without passages", async () => {
    const user = await signedInUser();

    const started = await startGrimoire(user, startRequest("Learn Spanish"));

    expect(started).toMatchObject({
      name: "Learn Spanish",
      status: "active",
    });
    await expect(readPassages(user.id, started.id)).resolves.toStrictEqual([]);
  });

  test("keeps the optional Why, trimmed, as its starting context", async () => {
    const user = await signedInUser();

    const started = await startGrimoire(
      user,
      startRequest("Knit", { motivation: "  Make time for myself.  " }),
    );

    expect(started.startingContext).toBe("Make time for myself.");
  });

  test("without a Why, its starting context is empty", async () => {
    const user = await signedInUser();

    const started = await startGrimoire(user, startRequest("Knit"));

    expect(started.startingContext).toBe("");
  });

  test("the Why can fill the 2000-character field", async () => {
    const user = await signedInUser();
    const motivation = "🦊".repeat(WHY_FIELD_LIMIT / 2);

    const started = await startGrimoire(
      user,
      startRequest("Knit", { motivation }),
    );

    expect(started.startingContext).toBe(motivation);
  });

  test("each start is a grimoire of its own", async () => {
    const user = await signedInUser();

    const first = await startGrimoire(user, startRequest("Learn Spanish"));
    const second = await startGrimoire(user, startRequest("Learn Spanish"));

    expect(second.id).not.toBe(first.id);
    await expect(listGrimoires(user.id)).resolves.toHaveLength(2);
  });

  test("a concurrent duplicate submission creates one grimoire", async () => {
    const user = await signedInUser();
    const request = startRequest("Learn Spanish");

    const outcomes = await Promise.allSettled([
      startGrimoireAction(request),
      startGrimoireAction(request),
    ]);
    const saved = await listGrimoires(user.id);

    expect(saved).toHaveLength(1);

    const [grimoire] = saved;
    requireTestCondition(grimoire !== undefined, "No grimoire was created");

    expect(
      outcomes.filter(({ status }) => status === "fulfilled"),
    ).toStrictEqual([
      {
        status: "fulfilled",
        value: { kind: "problem", text: NEW_GRIMOIRE_COPY.failed },
      },
    ]);

    const redirect = outcomes.find(({ status }) => status === "rejected");
    requireTestCondition(redirect?.status === "rejected", "No redirect");
    const reason: unknown = redirect.reason;
    requireTestCondition(reason instanceof Error, "No redirect error");
    await expectRedirect(
      () => Promise.reject(reason),
      `/grimoires/${grimoire.id}`,
    );

    const other = await signedInUser();
    const otherGrimoire = await startGrimoire(other, request);

    expect(otherGrimoire.id).not.toBe(grimoire.id);
  });
});

// Each request is the whole form with one field that is refused.
test.each([
  {
    name: "a Why beyond the field limit",
    request: startRequest("Knit", {
      motivation: `${"🦊".repeat(WHY_FIELD_LIMIT / 2)}a`,
    }),
    answer: {
      field: "motivation",
      text: "Use a shorter Why, of at most 2,000 characters.",
    },
  },
  {
    name: "a name on two lines",
    request: startRequest("Fox\nden"),
    answer: { field: "name", text: "Keep the grimoire name on one line." },
  },
  {
    name: "a submission ID that is not well formed",
    request: { ...startRequest("Knit"), submissionId: "grimoire-1" },
    answer: { text: NEW_GRIMOIRE_COPY.invalid },
  },
  {
    name: "a name of only spaces",
    request: startRequest("   "),
    answer: { field: "name", text: GRIMOIRES_COPY.needsName },
  },
  {
    name: "a name longer than the limit",
    request: startRequest("Fox ".repeat(GRIMOIRE_NAME_MAX)),
    answer: {
      field: "name",
      text: GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX),
    },
  },
  {
    name: "a name one fox emoji beyond the limit",
    request: startRequest("🦊".repeat(GRIMOIRE_NAME_MAX / 2 + 1)),
    answer: {
      field: "name",
      text: GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX),
    },
  },
])(
  "starting a grimoire with $name is refused and makes nothing",
  async ({ request, answer }) => {
    const user = await signedInUser();

    await expect(startGrimoireAction(request)).resolves.toStrictEqual({
      kind: "problem",
      ...answer,
    });
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([]);
  },
);

describe("the longest name for a new grimoire", () => {
  test("a name of exactly the limit, once trimmed, is made", async () => {
    const user = await signedInUser();
    const name = "f".repeat(GRIMOIRE_NAME_MAX);

    const started = await startGrimoire(user, startRequest(`  ${name}  `));

    expect(started.name).toBe(name);
  });

  test("the limit counts UTF-16 code units, as the name field does, so a fox emoji counts as 2", async () => {
    const user = await signedInUser();
    const atLimit = "🦊".repeat(GRIMOIRE_NAME_MAX / 2);

    const started = await startGrimoire(user, startRequest(atLimit));

    expect(started.name).toBe(atLimit);
  });
});
