// The name a user is shown by: their name, or their email address when they
// have given none.
function displayName(name: string | null, email: string): string {
  return name ?? email;
}

export { displayName };
