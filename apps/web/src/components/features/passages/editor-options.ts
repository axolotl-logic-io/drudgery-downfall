interface EditorOptions {
  readonly label: string;
  readonly save: string;
  readonly validate: (text: string) => { text: string } | { problem: string };
}

export type { EditorOptions };
