interface SavedGrimoireAction {
  readonly kind: "saved";
  readonly message?: string;
}

type GrimoireActionResult<
  Saved extends SavedGrimoireAction = SavedGrimoireAction,
> = Saved | { readonly kind: "problem"; readonly text: string };

export type { GrimoireActionResult, SavedGrimoireAction };
