let current: string | undefined;

// One full load of the site in a tab. Moving between pages keeps it.
function pageLoadId(): string {
  current ??= crypto.randomUUID();
  return current;
}

export { pageLoadId };
