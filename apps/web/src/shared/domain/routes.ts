// The app's addresses and the parameters carried with them.
import type { Route } from "next";
import type { GrimoireId } from "@/shared/domain/ids.ts";

const PAGE_ADDRESS_HEADER = "x-pb-page-address";

// Where a visitor without a session is sent.
const SIGN_IN_PATH = "/login";

// Home is the signed-in landing destination.
const HOME_PATH = "/";
const LIBRARY_PATH = "/library";
const GRIMOIRES_SEGMENT = "grimoires";

// The page a sign-in link opens, and its parameter naming where continuing
// leads, when not home.
const SIGN_IN_LINK_PATH = "/login/link";
const SIGN_IN_DESTINATION_PARAMETER = "next";

// A path on this site: segments of letters, digits, "_" and "-" only, so
// never another site's address ("//host", "/\host"), a scheme, a query or
// a dot segment.
const LOCAL_PATH = /^(?:\/[\w-]+)+$/u;

// The value as a local path to send a browser to, or undefined unless it is
// one (LOCAL_PATH).
function localPath(value: unknown): string | undefined {
  if (typeof value === "string" && LOCAL_PATH.test(value)) {
    return value;
  }
  return undefined;
}

function grimoirePath(id: GrimoireId, section?: string): Route {
  const path = `/${GRIMOIRES_SEGMENT}/${id}` as const;
  if (section === undefined) {
    return path;
  }
  return `${path}?section=${section}`;
}

export {
  GRIMOIRES_SEGMENT,
  grimoirePath,
  HOME_PATH,
  LIBRARY_PATH,
  localPath,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
};
