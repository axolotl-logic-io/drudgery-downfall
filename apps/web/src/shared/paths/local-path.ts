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

export { localPath };
