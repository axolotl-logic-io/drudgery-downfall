// The site's hashes and signatures. Sessions, stored links, rate limits and
// connected Zotero accounts depend on these exact values: another result would
// sign everyone out and stop every emailed link from working.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { authSecret } from "@/server/features/accounts/better-auth.ts";
import { addressHmac } from "@/server/features/accounts/rate-limit-keys.ts";
import { signRemovedNote } from "@/server/features/essays/removed-note.ts";
import { hexHmacSha256, hexSha256, hmac } from "@/server/shared/crypto.ts";

// The expected values are written in groups of eight digits.
function digits(groups: string): string {
  return groups.replaceAll(" ", "");
}

describe("hashes and signatures", () => {
  test("a hash is the text's SHA-256, in hexadecimal", () => {
    expect(hexSha256("abc")).toBe(
      digits(
        "ba7816bf 8f01cfea 414140de 5dae2223 b00361a3 96177a9c b410ff61 f20015ad",
      ),
    );
    expect(hexSha256("Zürich 🦊")).toBe(
      digits(
        "3c782c5b 2c1b8150 5b02e678 c149aae0 d0b3d26e 30cd086f 9bf4928b 23f3a552",
      ),
    );
  });

  test("a derived key is the message's HMAC-SHA-256, in hexadecimal", () => {
    // Test case 2 of RFC 4231.
    expect(hexHmacSha256("Jefe", "what do ya want for nothing?")).toBe(
      digits(
        "5bdcc146 bf60754e 6a042426 089575c7 5a003f08 9d273983 9dec58b9 64ec3843",
      ),
    );
  });

  test("a Zotero signature is the message's HMAC-SHA-1", () => {
    // Test case 2 of RFC 2202.
    expect(
      hmac("sha1", "Jefe", "what do ya want for nothing?").toString("hex"),
    ).toBe(digits("effcdf6a e5eb2fa2 d27416d5 f184df9c 259a7c79"));
  });

  test("half of a surrogate pair counts as the replacement character", () => {
    expect(hexSha256("a\ud800b")).toBe(
      digits(
        "05087813 392efc16 fe8ff448 920c6328 e53af865 df394194 36659d9f fda90f7b",
      ),
    );
    expect(hexHmacSha256("é", "a\ud800b")).toBe(
      digits(
        "994d0ad2 770e61cf e65c0b88 fb5e4431 ebf1d953 a909a3f3 bd193122 32a9bbff",
      ),
    );
  });
});

describe("values derived from the session secret", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "a fixed session secret for é tests");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("the secret that signs session cookies stays the same", () => {
    expect(authSecret()).toBe(
      digits(
        "86dadccf 4d46be99 e5743548 1385541b 18635023 5d057f3e a41802c0 a028685e",
      ),
    );
  });

  test("the name of an address in the rate limits stays the same", () => {
    expect(addressHmac(" Mabel@Example.com ")).toBe(
      digits(
        "a10e4ff0 374b90ae 42d3768b 73019a66 17fe476f 578ebecd ef0756be 8d2eccbc",
      ),
    );
  });

  test("a removed note's signature stays the same", () => {
    const { signature } = signRemovedNote(
      USER_ID.parse("018f0000-0000-7000-8000-000000000001"),
      {
        grimoireId: GRIMOIRE_ID.parse("018f0000-0000-7000-8000-000000000002"),
        essayId: PASSAGE_ID.parse("018f0000-0000-7000-8000-000000000003"),
      },
      {
        id: "018f0000-0000-7000-8000-000000000004",
        createdAt: "2026-12-24 10:00:00.123456+00",
        text: "Zürich “note” 🦊",
      },
    );

    expect(signature).toBe(
      digits(
        "262da953 5ca31234 66bf7c28 1f5b7248 a4afb9d3 1f3d309a b970b26e 3371cc2a",
      ),
    );
  });
});
