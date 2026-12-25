// How a call to Zotero fails (src/server/features/zotero/api/zotero-request.ts).

// What a failed Zotero call means: the key no longer works or lacks a
// permission ("access-ended"), the object is gone ("missing"), Zotero asks for
// fewer requests ("busy"), or it didn't answer usefully ("unavailable").
type ZoteroProblemKind = "access-ended" | "busy" | "missing" | "unavailable";

class ZoteroError extends Error {
  readonly kind: ZoteroProblemKind;

  constructor(
    kind: ZoteroProblemKind,
    options: ErrorOptions & { readonly operation: string },
  ) {
    super(`Zotero ${kind} in ${options.operation}`, options);
    this.name = "ZoteroError";
    this.kind = kind;
  }
}

export { ZoteroError };
