# `tools/vim/`

Vim and Neovim support for Nether C:

- `nether.vim` — thin adapter for [`nether lamp <cairn> --at <byte>`](../../spec/08-rites.md#841-inspecting-a-byte-offset-in-an-editor).
  There is no language server, no background daemon, and nothing running behind
  your cursor — Vim shells out to `nether lamp` and shows what the ledger already
  knows.
- `ftdetect/nether.vim` — sets `filetype=nether` for `*.nc` files.
- `syntax/nether.vim` — syntax highlighting for [§03 lexical tokens](../../spec/03-lexical.md)
  (keywords, prelude types, stratum annotations, cairn literals, strings, byte
  strings, numbers, and comments).

## Installation

For a single session, source the plugin directly:

```vim
:source tools/vim/nether.vim
```

For permanent use with syntax highlighting and filetype detection, install the
files into a Vim package directory (for example `~/.vim/pack/nether/start/nether/`):

```sh
pack="$HOME/.vim/pack/nether/start/nether"
mkdir -p "$pack/plugin" "$pack/ftdetect" "$pack/syntax"
ln -sf "$PWD/tools/vim/nether.vim"          "$pack/plugin/nether.vim"
ln -sf "$PWD/tools/vim/ftdetect/nether.vim" "$pack/ftdetect/nether.vim"
ln -sf "$PWD/tools/vim/syntax/nether.vim"   "$pack/syntax/nether.vim"
```

For Neovim, use `~/.config/nvim/` in place of `"$pack"` (`plugin/`, `ftdetect/`,
and `syntax/`).

## Configuration

- `g:nether_bin` — path or command name for the `nether` executable (defaults
  to `'nether'`).
- `NETHER_STORE` — environment variable honoured by `nether lamp` when the
  ledger is not at `./.nether`.
- `g:nether_scratch_buf` — buffer number of the unnamed `nofile` scratch window
  created to display hover and provenance reports.

## Usage

1. Bury (and optionally exhume) a `.nc` file:

   ```sh
   nether bury build.nc
   ```

2. Bind the trace cairn to the open buffer:

   ```vim
   :NetherTrace 76c4b655
   ```

3. Commands and buffer-local normal-mode mappings:

   - `K` / `:NetherHover` — show the expression's derived depth `0..8`, type,
     enclosing or responsible `descend κ` span, deepest call span, and the
     provenance walk of any recorded `Deposit`, `Hole` or `Witness` node at the
     cursor in the unnamed scratch buffer (`g:nether_scratch_buf`).
   - `gd` / `:NetherOrigin` — jump to the `descend κ` responsible for the
     expression's depth; pressing `gd` on that `descend` jumps to the call
     inside it.
   - `gp` / `:NetherProvenance` — open the provenance walk in the unnamed
     scratch buffer (`g:nether_scratch_buf`) and jump to the recorded
     world-reaching call.

If the buffer has been edited since the trace was buried, `nether lamp` refuses
with exit code 1, naming both short cairns rather than guessing where the lines
moved. A stale trace does not get a polite approximation; bury the buffer again.
