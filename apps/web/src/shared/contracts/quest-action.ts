interface SavedQuestAction {
  readonly kind: "saved";
  readonly message?: string;
}

type QuestActionResult<Saved extends SavedQuestAction = SavedQuestAction> =
  | Saved
  | { readonly kind: "problem"; readonly text: string };

export type { QuestActionResult, SavedQuestAction };
