import type { Route } from "next";
import {
  PAGE_ADDRESS_HEADER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_PATH,
} from "@/shared/constants/routes.ts";

// Must never match another site's address, such as "//host" or "/\host".
const LOCAL_PATH = /^(?!\/(?:api|login|signup)(?:\/|$))(?:\/[\w-]+)+$/u;

function localPath(value: unknown): string | undefined {
  if (typeof value === "string" && LOCAL_PATH.test(value)) {
    return value;
  }
  return undefined;
}

function carriedDestination(query: string): string | undefined {
  const [destination, duplicate] = new URLSearchParams(query).getAll(
    SIGN_IN_DESTINATION_PARAMETER,
  );
  if (duplicate !== undefined) {
    return undefined;
  }
  return localPath(destination);
}

// Checked as written, because parsing "/\host" as a URL gives another site's
// address.
function destinationFrom(address: string): string | undefined {
  const [path, ...query] = address.split("?");
  if (path === SIGN_IN_PATH) {
    return carriedDestination(query.join("?"));
  }
  return localPath(path);
}

function requestedDestination(
  requestHeaders: Pick<Headers, "get">,
): string | undefined {
  return destinationFrom(requestHeaders.get(PAGE_ADDRESS_HEADER) ?? "");
}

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
