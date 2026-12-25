function displayName(name: string | null, email: string): string {
  return name ?? email;
}

export { displayName };
