type LibraryPinResult = "saved" | "unchanged" | "missing";

interface LibraryPinActionResult {
  readonly ok: boolean;
  readonly message?: string;
}

export type { LibraryPinActionResult, LibraryPinResult };
