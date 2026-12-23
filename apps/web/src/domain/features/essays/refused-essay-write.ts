// A change to an essay that was refused before it was tried, such as when the
// user is signed out or the database can't be reached, with the text to show.
interface RefusedEssayWrite {
  readonly kind: "refused";
  readonly text: string;
}

export type { RefusedEssayWrite };
