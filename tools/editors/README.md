# `tools/editors/`

TextMate grammar for Nether C (`*.nc`, scope `source.nether`), matching
[`spec/03-lexical.md`](../../spec/03-lexical.md) and
[`spec/09-prelude.md`](../../spec/09-prelude.md).

## Usage

- **VS Code:** register `nether.tmLanguage.json` under `contributes.grammars`
  with `"language": "nether"` and `"scopeName": "source.nether"` in a local
  extension, pairing it with `"extensions": [".nc"]`.
- **Shiki:** pass the parsed `nether.tmLanguage.json` object into
  `createHighlighter({ langs: [netherGrammar] })`.
- **Sublime Text / TextMate / bat / delta:** place `nether.tmLanguage.json` in
  your syntaxes directory and rebuild the syntax cache (`bat cache --build`).
- **Vim and Neovim:** see [`tools/vim/`](../vim/README.md) for the native
  Vimscript syntax file, filetype detection, and `nether lamp --at` adapter.
