import { expect, test } from "vitest";
import { deriveKey } from "@/server/features/accounts/emailed-link.ts";
import { hexSha256 } from "@/server/shared/crypto/hexadecimal.ts";

// Sessions and stored links depend on these exact values: another result would
// sign everyone out and stop every emailed link from working. The expected
// ones are the published test vectors, printed in groups of eight digits.
function digits(groups: string): string {
  return groups.replaceAll(" ", "");
}

test("a derived key is the HMAC-SHA-256 of the message, in hexadecimal", async () => {
  // Test case 2 of RFC 4231.
  await expect(deriveKey("Jefe", "what do ya want for nothing?")).resolves.toBe(
    digits(
      "5bdcc146 bf60754e 6a042426 089575c7 5a003f08 9d273983 9dec58b9 64ec3843",
    ),
  );
});

test("a token's hash is its SHA-256, in hexadecimal", async () => {
  await expect(hexSha256("abc")).resolves.toBe(
    digits(
      "ba7816bf 8f01cfea 414140de 5dae2223 b00361a3 96177a9c b410ff61 f20015ad",
    ),
  );
});
