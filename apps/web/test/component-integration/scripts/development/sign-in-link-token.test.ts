// The development commands make sign-in links without the site's code, so
// these check the tokens, hashes and URLs against the site's own.
import { describe, expect, test } from "vitest";
import { signInLinkIdentifier as siteIdentifier } from "@/server/auth/better-auth.ts";
import { TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import { SIGN_IN_LINK_PATH } from "@/shared/domain/routes.ts";
import { DEVELOPER_EMAIL } from "../../../../scripts/development/environment.ts";
import {
  linkEmail,
  newLinkToken,
  signInLinkIdentifier,
  signInLinkUrl,
} from "../../../../scripts/development/sign-in-link-token.ts";

describe("sign in link token", () => {
  test("a development link token has the site's format, identifier and path", async () => {
    const token = newLinkToken();

    expect(token).toMatch(TOKEN_FORMAT);
    expect(signInLinkIdentifier(token)).toBe(await siteIdentifier(token));

    const url = signInLinkUrl("http://localhost:3000", token);

    expect(url.pathname).toBe(SIGN_IN_LINK_PATH);
    expect(url.searchParams.get("token")).toBe(token);
  });

  test("a link's address is normalized, defaults to the developer's, and must be an address", () => {
    expect(linkEmail(" Dev@Example.TEST ")).toBe("dev@example.test");
    expect(linkEmail()).toBe(DEVELOPER_EMAIL);
    expect(() => linkEmail("someone")).toThrow("isn't an email address");
  });
});
