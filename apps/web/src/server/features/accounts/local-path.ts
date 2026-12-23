import type { Route } from "next";
import {
  PAGE_ADDRESS_HEADER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_PATH,
} from "@/constants/shared/routes.ts";

// A page on this site: segments of letters, digits, "_" and "-" only, so
// never another site's address ("//host", "/\host"), a scheme, a query, an
// encoded character or a dot segment. Signing in, signing up and the API are
// left out, because none of them is a page to return to. Home needs no path:
// it is where signing in leads without one.
const LOCAL_PATH = /^(?!\/(?:api|login|signup)(?:\/|$))(?:\/[\w-]+)+$/u;

// The value as a local path to send a browser to, or undefined unless it is
// one (LOCAL_PATH).
function localPath(value: unknown): string | undefined {
  if (typeof value === "string" && LOCAL_PATH.test(value)) {
    return value;
  }
  return undefined;
}

// The destination a sign-in address's query carries, or undefined unless it
// carries exactly one that is a local path.
function carriedDestination(query: string): string | undefined {
  const [destination, duplicate] = new URLSearchParams(query).getAll(
    SIGN_IN_DESTINATION_PARAMETER,
  );
  if (duplicate !== undefined) {
    return undefined;
  }
  return localPath(destination);
}

// Where signing in should lead from address, a path and query of this site:
// the page itself, or, on the sign-in page, the destination it already
// carries. The path is checked as it was written, because parsing it as a
// URL would turn an address such as "/\host" into another one. Everything
// else in a query is dropped, so a token in one never goes further.
function destinationFrom(address: string): string | undefined {
  const [path, ...query] = address.split("?");
  if (path === SIGN_IN_PATH) {
    return carriedDestination(query.join("?"));
  }
  return localPath(path);
}

// Where signing in should lead from the page a request came for, whose
// address the proxy (src/proxy.ts) gives in the request's headers.
function requestedDestination(
  requestHeaders: Pick<Headers, "get">,
): string | undefined {
  return destinationFrom(requestHeaders.get(PAGE_ADDRESS_HEADER) ?? "");
}

// The sign-in page, carrying destination, if there is one, for signing in to
// lead to.
function signInPath(destination: string | undefined): Route {
  if (destination === undefined) {
    return SIGN_IN_PATH;
  }
  const query = new URLSearchParams({
    [SIGN_IN_DESTINATION_PARAMETER]: destination,
  });
  return `${SIGN_IN_PATH}?${query.toString()}`;
}

export { localPath, requestedDestination, signInPath };
