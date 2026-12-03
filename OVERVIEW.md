# Source Control

A complete VS Code-style source control panel for Paseo workspaces, with syntax-highlighted, side-by-side diffs.

## Source Control at a glance

The panel has independently scrolling and collapsible **Repositories**, **Changes** and **Graph** sections. The Changes/Graph divider is draggable. Repositories show their branch and ahead/behind state; changed, staged and conflicted files are grouped in folder trees. Files, folders or whole groups can be staged, unstaged and discarded. Destructive actions require confirmation.

Commit, amend, publish, fetch, pull, push and sync use Git on the daemon host, with its configured identity, credentials and hooks. Commit messages support drafts, recent-message history and ⌘/Ctrl+Enter. Merge and rebase continuations are handled.

The graph shows commit/merge lanes, local and remote branches, tags and incoming/outgoing changes. **Auto**, **All** or selected references can be chosen without checking out a branch. A commit expands to its changed files and details.

## Diff editor

Selecting a file opens a **Git Diff** workspace tab. VS Code's diff algorithm (`vscode-diff`) computes changed lines and words. Removed lines are red, added lines green, and intra-line changes have stronger backgrounds.

- **Split and inline views:** automatic at 900 px, with toolbar overrides and a host preference.
- **Syntax highlighting:** keywords, strings, comments, numbers, types, functions, properties, operators and tags for JavaScript, TypeScript, Python, Rust, Go, Java, C/C++, Ruby, shell, JSON, YAML, HTML, CSS, SQL and Markdown.
- **Full-file context:** old and new versions maintain separate lexer states, including multiline comments and strings. Folding, virtualization and one-sided files preserve highlighting.
- **Wrapping:** measured monospace layout, CJK-aware breaks and accurate row heights. With wrapping disabled, lines scroll horizontally at their measured width.
- **Unchanged-region folding:** hidden-line bars, click/drag reveal, and refolding.
- **Overview ruler:** added/removed markers, viewport slider, click/drag navigation and wheel scrolling.
- **Selection:** code stays selectable and copyable; syntax spans and diff marks meet without changing source offsets or tabs.

Working-tree/index diffs refresh every three seconds. Immutable historical diffs are cached. Long lists are virtualized.

## Settings

Under **Settings → Plugins → Source Control**, configure the graph's default scope, code font and size, syntax highlighting, split/inline layout, line wrapping and the overview ruler. Defaults are the platform monospace font at 14 px, syntax highlighting on, automatic split layout, wrapping on and the ruler on.

## Repository discovery

The plugin reads the repository at the workspace folder and nested repositories according to `.vscode/settings.json`, including `git.autoRepositoryDetection`, `git.repositoryScanMaxDepth`, `git.repositoryScanIgnoredFolders`, `git.scanRepositories`, `git.ignoredRepositories` and `git.openRepositoryInParentFolders`. A parent repository is offered rather than silently opened.

## Setup

Requires **Paseo 0.18.2 or later** and Git on the daemon host. Install a checkout with:

```bash
paseo plugin install /path/to/paseo-source-control
```

Open **Source Control** from the explorer/workspace panel or the Command Center, then select a changed file.

## Data and limitations

The daemon reads Git metadata and file versions needed for diffs. Nothing leaves the host except Git remote operations initiated by the user or the panel's three-minute autofetch. Preferences remain in host-scoped plugin settings.

This is a bounded line lexer, not a language server: it does not provide semantic token types, diagnostics, code editing, arbitrary-ref comparison, or branch creation/switching. Unsupported extensions use plain text. Large Git status lists are capped at 10,000 files to keep the host responsive.
