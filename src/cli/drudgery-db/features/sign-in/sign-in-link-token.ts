import { createHash, randomBytes } from "node:crypto";
import { CommandInputError } from "@/cli/base/command-input-error.ts";

const DEVELOPER_EMAIL = "developer@drudgery-downfall.test";
const TOKEN_BYTES = 32;
const SIGN_IN_LINK_PATH = "/login/link";
const EMAIL = /^[^\s@]+@[^\s@]+$/u;

function linkEmail(address: string = DEVELOPER_EMAIL): string {
  const email = address.trim().toLowerCase();
  if (!EMAIL.test(email)) {
    throw new CommandInputError(`"${address}" isn't an email address.`);
  }
  return email;
}

function newLinkToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

function hashLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function signInLinkIdentifier(token: string): string {
  return `magic-link:${hashLinkToken(token)}`;
}

function signInLinkUrl(origin: string, token: string): URL {
  const url = new URL(SIGN_IN_LINK_PATH, origin);
  url.searchParams.set("token", token);
  return url;
}

export { DEVELOPER_EMAIL, linkEmail, newLinkToken, signInLinkIdentifier, signInLinkUrl };
