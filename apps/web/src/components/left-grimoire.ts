// The quest the user has just left, kept in this page's memory until
// Quests opens and names it once. Leaving opens Quests, where the quest is
// no longer listed, so without this nothing would say that it worked.

let leftGrimoire: string | undefined;

// Records the name of the quest the user left.
function noteLeftGrimoire(name: string): void {
  leftGrimoire = name;
}

// The name of the quest the user left, if Quests hasn't named it yet; it
// is named once.
function takeLeftGrimoire(): string | undefined {
  const name = leftGrimoire;
  leftGrimoire = undefined;
  return name;
}

export { noteLeftGrimoire, takeLeftGrimoire };
