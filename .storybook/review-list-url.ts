interface ReviewEntry {
  /** What to look at. */
  readonly note: string;
  readonly reviewed: boolean;
}

/** The stories to review, by story ID. */
type ReviewList = Record<string, ReviewEntry>;

const REVIEW_LIST_URL = "/review-list";

export { REVIEW_LIST_URL, type ReviewEntry, type ReviewList };
