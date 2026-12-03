# Third-party notices

## KosmoCHE/paseo-source-control

- Source: https://github.com/KosmoCHE/paseo-source-control
- Reference commit: `1886aa079a11334229647c1ebab4e85d6e4d51c4`
- Licence: MIT, Copyright (c) 2026 Kosmo CHE; see [LICENSE](../LICENSE).

This checkout is a derivative of that implementation. The multi-repository panel, Git/RPC layer, commit graph, split/inline diff layout, font measurement, unchanged-region folding, wrapping and overview-ruler utilities are retained and upgraded for Paseo SDK 0.18.2.

The upstream code also adapts portions of Microsoft VS Code 1.142.0, under the MIT License, and retains attribution in the relevant files. Codicons in `client/codicons.ts` are © Microsoft Corporation, from https://github.com/microsoft/vscode-codicons, under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). They are not covered by this repository's MIT License.

## MinLeeV5/paseo-gitlens

- Source: https://github.com/MinLeeV5/paseo-gitlens
- Reference commit: `9bc3b7cb5c7b4a3e6c6a57665ab1dc305b24fc39`
- Referenced files: `client/syntax.ts` and `client/syntax-text.tsx`.

The bounded line lexer in `client/syntax.ts` is independently implemented for this plugin, with its lightweight highlighting design informed by MinLeeV5/paseo-gitlens. The complete-file per-side state arrays, offset-preserving intersections with VS Code intra-line marks, memoized render integration, wrapping support and regression tests are implemented here. No lexer source is copied from the reference repository.

## material-extensions/vscode-material-icon-theme

- Source: https://github.com/material-extensions/vscode-material-icon-theme
- Version: 5.32.0, as installed by Paseo's own app for its Changes view and file explorer.
- Licence: MIT, Copyright (c) 2025 Material Extensions.

The 54 file icons and the two folder icons in `client/fileIconTable.ts` are that theme's SVG documents copied verbatim, the same set Paseo's own Changes panel uses. `client/fileIcons.ts` then tones every colour toward grey at constant perceived lightness, as Paseo's app does, and gives each document a size. The icon table is a faithful copy so that re-copying an icon is a mechanical edit; the licence notice above covers it.

## Runtime dependencies

- `vscode-diff` 3.x: VS Code's line/intra-line diff algorithm.
- `strip-json-comments` 5.x: reads `.vscode/settings.json` repository-discovery preferences.

All remaining packages are development-only. The plugin does not add a language server, editor engine or remote syntax-highlighting service.
