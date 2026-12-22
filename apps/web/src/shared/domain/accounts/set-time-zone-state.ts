// The time zone form's state: as first shown, saved, or refused because
// the browser or Postgres doesn't know the time zone.
type SetTimeZoneState =
  | { readonly kind: "idle" }
  | { readonly kind: "saved" }
  | { readonly kind: "invalid"; readonly message: string };

export type { SetTimeZoneState };
