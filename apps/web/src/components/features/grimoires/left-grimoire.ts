// The grimoire the user has just left, kept in this page's memory until
// Grimoires opens and names it once. Leaving opens Grimoires, where the
// grimoire is no longer listed, so without this nothing would say that it
// worked.

let leftGrimoire: string | undefined;

// Records the name of the grimoire the user left.
function noteLeftGrimoire(name: string): void {
  leftGrimoire = name;
}

// The name of the grimoire the user left, if Grimoires hasn't named it yet; it
// is named once.
function takeLeftGrimoire(): string | undefined {
  const name = leftGrimoire;
  leftGrimoire = undefined;
  return name;
}

export { noteLeftGrimoire, takeLeftGrimoire };
