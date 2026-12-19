import type { UserId } from "@/shared/domain/ids.ts";

// Whether the account's user has completed sign-up.
type AccountState = "invited" | "signed_up";

interface User {
  readonly id: UserId;
  // Normalized: trimmed and lower-cased.
  readonly email: string;
  readonly role: "user" | "admin";
  // Only sessions signed at this epoch are signed in.
  readonly sessionEpoch: number;
  // The name shown in Members, if the user has given one.
  readonly name: string | undefined;
  readonly accountState: AccountState;
  // Their IANA time zone, where their quests' days start
  // (src/shared/domain/accounts/time-zone.ts).
  readonly timeZone: string;
}

export type { AccountState, User };
