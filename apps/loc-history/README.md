# Lines-of-code history

This app measures the lines of code in a Git repository at every commit on a branch. It writes the results as one self-contained HTML page, which T3 Code can show inline.

## Write the report

To measure this repository's current branch, run this command from anywhere in the checkout:

```sh
mise run //apps/loc-history:report
```

The task prints the path of the report, `apps/loc-history/out/loc-history.html`. Git ignores the `out/` folder.

To measure something else, pass any of these options:

```sh
mise run //apps/loc-history:report --ref REF --repository PATH --output FILE
```

- `REF` is the branch, tag or commit to measure. The default is `HEAD`.
- `PATH` is the Git repository to measure. The default is this checkout.
- `FILE` is where to write the report.

This repository's history of about 570 commits takes about 2 seconds to measure.

## View the report in T3 Code

To see the report in a T3 Code thread, ask the agent to render the file with its HTML render tool. The page loads no scripts, styles or fonts from elsewhere, so it renders the same inline as in a browser.

The page takes its colors and fonts from T3 Code's theme, and it has light and dark variants.

The agent must pass the whole page to the render tool, so the report stays small: about 40,000 characters and under 2,000 pixels tall. To stay that small, the report draws at most 120 points. A longer history is drawn with the last commit of each day, week, month, quarter or year, and the page says which period it uses.

## Report contents

The report has these parts:

- Tiles with the latest commit's lines of code, imports, comments and blank lines.
- A stacked area chart of those four kinds of line over time.
- A stacked area chart of lines by language over time. The seven languages with the most lines at any point get their own color, and the rest are grouped as Other.
- A table of the latest commit's lines by language.

To read a chart, hover over it or focus it and use the arrow keys. A tooltip shows the commit's date, hash, subject and counts.

## Counting rules

The report follows the first-parent history of the ref. It counts each merge commit as one point and skips the commits inside merged branches. Each point counts every file in the commit's tree, not only the files that the commit changed.

Each line counts as exactly one of these kinds:

- **Blank:** a line that has only whitespace.
- **Comment:** a line comment, a line inside a block comment that starts at the beginning of a line, or a shebang (`#!`) on the first line.
- **Import:** an import statement, including one that spans several lines. This covers ES `import`, `export … from` and `require`; CSS `@import`, `@use` and `@forward`; Python `import` and `from`; shell `source` and `.`; and Perl `use` and `require`.
- **Code:** any other line, including a code line that ends in a comment.

The report counts these languages, by file extension: TypeScript, JavaScript, CSS, SQL, HTML, XML, Shell, Python, Perl, YAML, TOML, JSON, GritQL and `.conf` files. It also counts files named `Dockerfile`. It identifies a file that has no extension by its shebang.

The report skips these files:

- Markdown and other prose.
- Binary files and files over 1 MiB.
- `package-lock.json`, `node_modules/`, Drizzle's `drizzle/meta/` snapshots and minified `*.min.js` files.
- Files in languages that the list above does not name.

## Development

```sh
mise run //apps/loc-history:test
mise run //apps/loc-history:lint
```

The code is in `src/`:

- `line-counts.ts` sorts each line of a file into a kind.
- `history.ts` reads the commits and their trees with Git. It reads each file version once, however many commits hold it.
- `report.ts` draws the HTML report.
- `main.ts` is the command that the `report` task runs.

The root `mise run lint` and `mise run test` tasks include this app.
