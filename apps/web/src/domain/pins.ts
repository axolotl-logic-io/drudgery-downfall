type PinResult = "saved" | "unchanged" | "missing";

interface PinActionResult {
  readonly ok: boolean;
  readonly message?: string;
}

export type { PinActionResult, PinResult };
