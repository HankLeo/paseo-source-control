# paseo-source-control

VS Code-style Source Control for [Paseo](https://paseo.sh), with syntax-highlighted diffs.

Built on [KosmoCHE/paseo-source-control](https://github.com/KosmoCHE/paseo-source-control). Its diff editor now has independently implemented, lightweight lexical highlighting, informed by the visual approach of [MinLeeV5/paseo-gitlens](https://github.com/MinLeeV5/paseo-gitlens).

![The Source Control panel beside a syntax-highlighted diff](docs/media/panel-and-diff.png)

## What is included

- Multiple repositories, branch/upstream state, and resizable Repositories, Changes and Graph sections.
- Staged, unstaged and conflicting changes in a folder tree, each file with a coloured icon for its type as Paseo's own Changes view shows them, with safe stage, unstage and discard actions.
- Commit, amend, publish, fetch, pull, push and sync using the daemon host's Git configuration.
- Commit graph with branch/tag filters, merge lanes, incoming/outgoing changes and historical file diffs.
- VS Code's diff algorithm, split/inline layouts, intra-line marks, unchanged-region folding and a clickable overview ruler.
- Syntax colours for JavaScript, TypeScript, Python, Rust, Go, Java, C/C++, Ruby, shell, JSON, YAML, HTML, CSS, SQL and Markdown. Other files remain readable plain text.
- Font size/family, wrapping, highlighting, overview-ruler and layout preferences.

See [the complete feature guide](docs/features.md) and [development notes](docs/development.md).

## Install

Requires **Paseo 0.18.2+**, with `git` available on the daemon host.

```bash
paseo plugin install /path/to/paseo-source-control
```

Open a workspace containing a Git repository, then open **Source Control** in the explorer or workspace panel. `⌘K` / `Ctrl+K` also offers **Source Control: open panel**. Click a changed file to open its diff.

For Git-based installs, the manifest installs the two runtime dependencies (`vscode-diff` and `strip-json-comments`) automatically.

## Develop and verify

```bash
npm ci
npm run typecheck
npm test
npm run preview
```

Open `http://127.0.0.1:4173/?cwd=/absolute/path/to/repository`. Add `&theme=light`, `&width=380`, or `&press=src%2Ffile.ts%2C%20M` to inspect a state. The preview uses the real Git RPC handlers and real diff renderer, not a static mock.

After editing the installed checkout:

```bash
paseo plugin reload paseo-source-control
paseo plugin ls paseo-source-control --json
```

## Credits and licence

The upstream SCM panel and supporting utilities are from KosmoCHE/paseo-source-control, under the MIT License in [LICENSE](LICENSE). Its VS Code adaptations retain their original file comments. Codicons in `client/codicons.ts` are © Microsoft Corporation and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), not this repository's MIT License. The file icons in `client/fileIconTable.ts` are from [material-icon-theme](https://github.com/material-extensions/vscode-material-icon-theme), MIT License.

The lexer in `client/syntax.ts` is independently implemented for this plugin; its design is informed by the lightweight highlighting approach of MinLeeV5/paseo-gitlens. That reference is credited here and in source. See [third-party notices](docs/third-party-notices.md) for precise provenance and licence scope.
