/**
 * Whether this is an error with the code, such as Node's `ENOENT` or an
 * SQLSTATE of PostgreSQL.
 */
function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

export { hasCode };
