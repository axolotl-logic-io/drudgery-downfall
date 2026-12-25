type LinkRequestState =
  | { readonly kind: "idle" }
  | { readonly kind: "sent"; readonly message: string; readonly email: string }
  | {
      readonly kind: "invalid";
      readonly field: "email";
      readonly message: string;
      readonly email: string;
    }
  | {
      readonly kind: "error";
      readonly message: string;
      readonly email: string;
    };

export type { LinkRequestState };
